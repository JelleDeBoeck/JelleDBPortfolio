(() => {
  "use strict";
  const hero = document.querySelector("[data-breezd-hero]");
  const video = hero?.querySelector("video");
  if (!video) return;
  const control = hero.querySelector("[data-home-play-toggle]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  let visible = false;
  let leaving = false;
  let requested = false;
  let generation = 0;
  let manual = null;
  video.muted = video.defaultMuted = true;
  const wanted = () =>
    visible && !leaving && !document.hidden && (manual ?? !reduced.matches);
  const showPlaying = (playing) => {
    control?.classList.toggle("is-playing", playing);
    control?.setAttribute(
      "aria-label",
      `${playing ? "Pause" : "Play"} Breezd app animation`,
    );
  };
  const stop = () => {
    ++generation;
    requested = false;
    hero.classList.remove("is-playing", "is-video-ready");
    showPlaying(false);
    video.pause();
  };
  const start = () => {
    if (!wanted()) {
      stop();
      return;
    }
    requested = true;
    const ticket = ++generation;
    if (!reduced.matches) hero.classList.add("is-playing");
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
  const sync = () => {
    if (!wanted()) stop();
    else if (!requested) start();
  };
  const updateInputMode = () => {
    if (control) control.hidden = fine.matches;
    manual = null;
    sync();
  };
  control?.addEventListener("click", () => {
    visible = true;
    if (control.classList.contains("is-playing")) {
      manual = false;
      stop();
    } else {
      manual = true;
      start();
    }
  });
  video.addEventListener("playing", () => {
    if (!wanted()) {
      stop();
      return;
    }
    hero.classList.add("is-video-ready");
    showPlaying(true);
  });
  video.addEventListener("pause", () => {
    if (video.paused && requested) stop();
  });
  video.addEventListener("error", stop);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  fine.addEventListener("change", updateInputMode);
  updateInputMode();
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
        `${playing ? "Pause" : "Play"} Breezd project preview`,
      );
    };

    const reset = () => {
      generation += 1;
      requested = false;
      manual = false;
      // The first-frame overlay covers the seek while the CSS tilt returns to rest.
      link.classList.remove("is-preview-active", "is-video-ready");
      showPlaying(false);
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
      if (fine.matches) link.classList.add("is-preview-active");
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
      link.classList.add("is-video-ready");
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
})();
