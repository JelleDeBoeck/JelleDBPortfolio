(() => {
  "use strict";
  const hero = document.querySelector("[data-breezd-hero]");
  const video = hero?.querySelector("video");
  if (!video) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let leaving = false;
  let requested = false;
  let generation = 0;
  video.muted = video.defaultMuted = true;
  const wanted = () => visible && !leaving && !document.hidden && !reduced.matches;
  const stop = () => {
    ++generation;
    requested = false;
    hero.classList.remove("is-playing", "is-video-ready");
    video.pause();
  };
  const sync = () => {
    if (!wanted()) {
      stop();
      return;
    }
    if (requested) return;
    requested = true;
    const ticket = ++generation;
    hero.classList.add("is-playing");
    const play = video.play();
    if (play?.then) {
      play
        .then(() => {
          if (!wanted()) stop();
        })
        .catch(() => {
          if (ticket === generation) stop();
        });
    }
  };
  video.addEventListener("playing", () => {
    if (wanted()) hero.classList.add("is-video-ready");
    else stop();
  });
  video.addEventListener("error", stop);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  window.addEventListener("pagehide", () => {
    leaving = true;
    stop();
  });
  window.addEventListener("pageshow", () => {
    leaving = false;
    sync();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0 },
    ).observe(hero);
  } else {
    const updateVisibility = () => {
      const rect = hero.getBoundingClientRect();
      visible = rect.bottom > 0 && rect.top < innerHeight;
      sync();
    };
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("resize", updateVisibility);
    updateVisibility();
  }
})();

(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

  document.querySelectorAll(".project-app[data-breezd-preview]").forEach((link) => {
    const video = link.querySelector(".breezd-preview video");
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    let hovered = false;
    let inView = true;
    let requested = false;
    let generation = 0;

    const wanted = () =>
      inView &&
      !document.hidden &&
      !reduced.matches &&
      (hovered || link.matches(":focus-visible"));

    const reset = () => {
      generation += 1;
      requested = false;
      // The first-frame overlay covers the seek while the CSS tilt returns to rest.
      link.classList.remove("is-preview-active", "is-video-ready");
      video.pause();
      if (video.readyState > 0 && video.currentTime !== 0) {
        try {
          video.currentTime = 0;
        } catch {
          /* Metadata may still be loading. */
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
      link.classList.add("is-preview-active");
      const play = video.play();
      if (play && typeof play.then === "function") {
        play
          .then(() => {
            // An old promise must never stop a newer, wanted playback request.
            if (!wanted()) reset();
          })
          .catch(() => {
            if (ticket === generation) reset();
          });
      }
    };

    video.addEventListener("playing", () => {
      if (wanted()) link.classList.add("is-video-ready");
      else reset();
    });
    video.addEventListener("loadedmetadata", () => {
      if (!wanted()) reset();
    });
    video.addEventListener("error", reset);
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
    // No click interception: a touch or mouse click still opens the case study.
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
})();
