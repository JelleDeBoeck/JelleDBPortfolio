(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const players = [];
  let leaving = false;
  document.querySelectorAll("[data-case-video]").forEach((frame) => {
    const video = frame.querySelector("video");
    if (!video) return;
    const automatic = frame.dataset.caseVideo === "loop";
    const button = frame.querySelector("[data-case-video-toggle]");
    const label = video.getAttribute("aria-label") || "video";
    let visible = false;
    let intended = false;
    let manualOnly = !automatic;
    let requested = false;
    let generation = 0;
    video.controls = false;
    video.muted = video.defaultMuted = true;
    video.loop = automatic;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    const expanded = () => {
      const details = frame.closest("details");
      return !details || details.open;
    };
    const wanted = () =>
      visible &&
      expanded() &&
      !leaving &&
      !document.hidden &&
      !video.error &&
      (intended || (automatic && !manualOnly && !reduced.matches));
    const updateButton = () => {
      if (!button) return;
      const playing = !video.paused && !video.ended;
      if (automatic)
        button.hidden = Boolean(video.error) || (!manualOnly && !reduced.matches);
      button.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${label}`);
      button.setAttribute("aria-pressed", String(playing));
    };
    const stop = () => {
      ++generation;
      requested = false;
      intended = false;
      video.pause();
      frame.classList.remove("is-playing", "is-pending");
      updateButton();
    };
    const sync = () => {
      if (!wanted()) {
        stop();
        return;
      }
      if (requested) return;
      requested = true;
      const ticket = ++generation;
      frame.classList.add("is-pending");
      const play = video.play();
      if (play?.then) {
        play
          .then(() => {
            if (!wanted()) stop();
          })
          .catch((error) => {
            if (ticket !== generation) return;
            if (automatic && error.name !== "AbortError") manualOnly = true;
            stop();
          });
      }
    };
    const player = { stop, sync, automatic, frame };
    players.push(player);
    button?.addEventListener("click", () => {
      if (requested || !video.paused) {
        stop();
        return;
      }
      players.forEach((other) => {
        if (other !== player && !other.automatic) other.stop();
      });
      manualOnly = true;
      intended = true;
      // The button is only clickable when the recording is on screen.
      visible = true;
      sync();
    });
    video.addEventListener("playing", () => {
      if (!wanted()) {
        stop();
        return;
      }
      frame.classList.remove("is-pending");
      frame.classList.add("is-playing");
      updateButton();
    });
    video.addEventListener("pause", () => {
      if (automatic && requested && video.paused && !video.ended) {
        manualOnly = true;
        stop();
      }
      frame.classList.remove("is-playing");
      updateButton();
    });
    video.addEventListener("ended", stop);
    video.addEventListener("error", () => {
      stop();
      if (frame.querySelector(".case-video-error")) return;
      const message = document.createElement("p");
      message.className = "case-video-error";
      message.setAttribute("role", "status");
      message.textContent = "Video unavailable.";
      frame.append(message);
      if (button) button.hidden = true;
    });
    frame.closest("details")?.addEventListener("toggle", sync);
    updateButton();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          sync();
        },
        { threshold: 0 },
      ).observe(frame);
    } else {
      const updateVisibility = () => {
        const rect = frame.getBoundingClientRect();
        visible = rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
        sync();
      };
      window.addEventListener("scroll", updateVisibility, { passive: true });
      window.addEventListener("resize", updateVisibility);
      updateVisibility();
    }
  });
  const syncAll = () => players.forEach((p) => p.sync());
  document.addEventListener("visibilitychange", syncAll);
  reduced.addEventListener("change", syncAll);
  window.addEventListener("pagehide", () => {
    leaving = true;
    players.forEach((p) => p.stop());
  });
  window.addEventListener("pageshow", () => {
    leaving = false;
    syncAll();
  });
})();
