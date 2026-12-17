(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  document.querySelectorAll("[data-pdc-preview]").forEach((link) => {
    const video = link.querySelector("video");
    if (!video) return;
    const control = link.parentElement.querySelector("[data-home-play-toggle]");
    video.muted = true;
    video.defaultMuted = true;
    let hovered = false;
    let inView = true;
    let requested = false;
    let generation = 0;
    let manual = false;
    const wanted = () =>
      inView &&
      !document.hidden &&
      (fine.matches
        ? !reduced.matches && (hovered || link.matches(":focus-visible"))
        : manual);
    const showPlaying = (playing) => {
      control?.classList.toggle("is-playing", playing);
      control?.setAttribute(
        "aria-label",
        `${playing ? "Pause" : "Play"} PDC Career Mode preview`,
      );
    };
    const reset = () => {
      generation += 1;
      requested = false;
      manual = false;
      link.classList.remove("is-pdc-active", "is-pdc-ready");
      showPlaying(false);
      video.pause();
      if (video.readyState > 0 && video.currentTime !== 0) {
        try {
          video.currentTime = 0;
        } catch {
          /* The poster remains visible during loading. */
        }
      }
    };
    const sync = () => {
      if (!wanted()) {
        reset();
        return;
      }
      if (requested) return;
      requested = true;
      const ticket = ++generation;
      if (fine.matches) link.classList.add("is-pdc-active");
      const play = video.play();
      if (play && typeof play.then === "function") {
        play
          .then(() => {
            if (!wanted()) reset();
          })
          .catch(() => {
            if (ticket === generation) reset();
          });
      }
    };
    control?.addEventListener("click", () => {
      if (control.classList.contains("is-playing")) {
        reset();
        return;
      }
      inView = true;
      manual = true;
      sync();
    });
    if (control) control.hidden = fine.matches;
    video.addEventListener("playing", () => {
      if (!wanted()) {
        reset();
        return;
      }
      link.classList.add("is-pdc-ready");
      showPlaying(true);
    });
    video.addEventListener("loadedmetadata", () => {
      if (!wanted()) reset();
    });
    video.addEventListener("error", reset);
    video.addEventListener("pause", () => {
      if (!fine.matches && video.paused && requested) reset();
    });
    link.addEventListener("pointerenter", (event) => {
      hovered = event.pointerType !== "touch" && fine.matches;
      sync();
    });
    link.addEventListener("pointerleave", () => {
      hovered = false;
      sync();
    });
    link.addEventListener("pointercancel", () => {
      hovered = false;
      sync();
    });
    link.addEventListener("focus", sync);
    link.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", () => {
      hovered = !document.hidden && fine.matches && link.matches(":hover");
      sync();
    });
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", () => {
      hovered = fine.matches && link.matches(":hover");
      sync();
    });
    reduced.addEventListener("change", sync);
    fine.addEventListener("change", () => {
      if (control) control.hidden = fine.matches;
      reset();
      hovered = fine.matches && link.matches(":hover");
      sync();
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          hovered = inView && fine.matches && link.matches(":hover");
          sync();
        },
        { threshold: 0 },
      );
      observer.observe(link);
    }
  });

  // Compact screenshots open after a delay; the enlarged image owns the hover.
  const peek = document.querySelector("[data-pdc-screen-peek]");
  if (!peek) return;
  const peekImage = peek.querySelector("img");
  const wide = window.matchMedia("(min-width: 761px)");
  let target = null;
  let source = null;
  let timer = 0;
  let transferTimer = 0;
  let generation = 0;
  let blockedScreen = null;
  const pointer = { x: 0, y: 0 };
  peekImage.draggable = false;

  const closePeek = () => {
    const wasOpen = !peek.hidden;
    clearTimeout(timer);
    clearTimeout(transferTimer);
    timer = 0;
    transferTimer = 0;
    generation += 1;
    target = source = null;
    peek.hidden = true;
    if (wasOpen) {
      // Hiding the overlay must not immediately reopen the screenshot below it.
      blockedScreen =
        document.elementFromPoint(pointer.x, pointer.y)?.closest("[data-pdc-zoom]") || null;
    }
  };
  const stillWanted = (screen, mode) =>
    target === screen &&
    source === mode &&
    wide.matches &&
    !document.hidden &&
    (mode === "hover"
      ? fine.matches && screen.matches(":hover")
      : document.activeElement === screen && screen.matches(":focus-visible"));

  const schedule = (screen, mode) => {
    if (!peek.hidden || (mode === "hover" && blockedScreen === screen)) return;
    if (!wide.matches || document.hidden) return;
    if (mode === "hover" && !fine.matches) return;
    if (mode === "focus" && !screen.matches(":focus-visible")) return;
    closePeek();
    target = screen;
    source = mode;
    const ticket = generation;
    timer = window.setTimeout(async () => {
      timer = 0;
      if (ticket !== generation || !stillWanted(screen, mode)) return;
      const original = screen.querySelector("img");
      peekImage.src = original.currentSrc || original.src;
      try {
        await peekImage.decode();
      } catch {
        return;
      }
      if (ticket === generation && stillWanted(screen, mode)) {
        peek.hidden = false;
      }
    }, 1000);
  };

  document.querySelectorAll("[data-pdc-zoom]").forEach((screen) => {
    screen.addEventListener("pointerenter", (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (event.pointerType !== "touch") schedule(screen, "hover");
    });
    screen.addEventListener("pointerleave", () => {
      if (blockedScreen === screen) blockedScreen = null;
      if (target !== screen || source !== "hover") return;
      if (peek.hidden) {
        closePeek();
        return;
      }
      // Allow crossing a small gap from an edge thumbnail to the centered image.
      clearTimeout(transferTimer);
      transferTimer = window.setTimeout(() => {
        if (source === "hover" && !peek.matches(":hover") && !target?.matches(":hover"))
          closePeek();
      }, 400);
    });
    screen.addEventListener("pointercancel", () => {
      if (target === screen) closePeek();
    });
    screen.addEventListener("focus", () => schedule(screen, "focus"));
    screen.addEventListener("blur", () => {
      if (target === screen && source === "focus") closePeek();
    });
  });
  document.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { passive: true },
  );
  peek.addEventListener("pointerenter", () => {
    clearTimeout(transferTimer);
    transferTimer = 0;
  });
  peek.addEventListener("pointerleave", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (source === "hover") closePeek();
  });
  window.addEventListener("scroll", closePeek, { passive: true });
  window.addEventListener("resize", closePeek);
  window.addEventListener("pagehide", closePeek);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) closePeek();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePeek();
  });
  fine.addEventListener("change", closePeek);
  wide.addEventListener("change", closePeek);
})();
