(() => {
  "use strict";
  const rows = [...document.querySelectorAll("[data-sideproject]")];
  const peek = document.querySelector("[data-sp-peek]");
  if (!peek || !rows.length) return;
  const panels = [...peek.querySelectorAll("[data-sp-panel]")];
  const videos = [...peek.querySelectorAll("[data-sp-video]")];
  const slides = [...peek.querySelectorAll("[data-sp-slide]")];
  const section = rows[0].closest(".experiments");
  const hint = section?.querySelector(".section-label p");
  const keyboardHint = section?.querySelector(".sideproject-sr-only");
  const hoverHint = hint?.textContent;
  const hoverKeyboardHint = keyboardHint?.textContent;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const tapButtons = new Map();
  const playButtons = new Map();
  let hovered = null;
  let tapped = null;
  let active = null;
  let dismissed = false;
  let timer = null;
  let generation = 0;
  let point = null;
  let slideIndex = 0;
  let manualPlayback = false;

  const wanted = () => {
    if (dismissed || document.hidden) return null;
    if (!fine.matches) return tapped;
    if (hovered) return hovered;
    return (
      rows.find((row) => row === document.activeElement && row.matches(":focus-visible")) ||
      null
    );
  };
  const stopMedia = () => {
    generation += 1;
    manualPlayback = false;
    clearTimeout(timer);
    timer = null;
    videos.forEach((video) => {
      video.pause();
      if (video.readyState && video.currentTime !== 0) {
        try {
          video.currentTime = 0;
        } catch {
          /* The poster covers a pending seek. */
        }
      }
    });
    playButtons.forEach((button) => {
      button.hidden = true;
    });
    panels.forEach((panel) => panel.classList.remove("is-video-ready"));
    slides.forEach((image, index) => image.classList.toggle("is-current", index === 0));
    slideIndex = 0;
  };
  const hide = () => {
    stopMedia();
    peek.hidden = true;
    panels.forEach((panel) => {
      panel.hidden = true;
      if (panel.parentElement !== peek) {
        panel.classList.remove("is-inline-preview");
        panel.removeAttribute("tabindex");
        panel.removeAttribute("role");
        panel.removeAttribute("aria-label");
        peek.append(panel);
      }
    });
    tapButtons.get(active)?.setAttribute("aria-expanded", "false");
    active = null;
  };
  const position = (row) => {
    const panel = panels.find((item) => item.dataset.spPanel === row.dataset.sideproject);
    const ratio = Number(panel.dataset.spWidth) / Number(panel.dataset.spHeight);
    const margin = 28;
    const maxHeight = Math.max(100, Math.min(460, innerHeight - margin * 2));
    const preferredWidth = ratio < 0.9 ? 280 : ratio < 1.2 ? 360 : 480;
    const width = Math.min(preferredWidth, innerWidth - margin * 2, maxHeight * ratio);
    const height = width / ratio;
    const rect = row.getBoundingClientRect();
    const centreY = point && !reduced.matches ? point.y : rect.top + rect.height / 2;
    const left = Math.max(
      margin,
      Math.min(
        innerWidth - width - margin,
        Math.max(innerWidth * 0.55, rect.left + rect.width * 0.56),
      ),
    );
    const top = Math.max(
      margin,
      Math.min(innerHeight - height - margin, centreY - height / 2),
    );
    Object.assign(peek.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${left}px`,
      top: `${top}px`,
    });
  };
  const loadSlides = (panel) => {
    const slides = [...panel.querySelectorAll("[data-sp-slide]")];
    slides.forEach((image) => {
      if (!image.src && image.dataset.src) image.src = image.dataset.src;
    });
    return slides;
  };
  const startSlideshow = (panel) => {
    const slides = loadSlides(panel);
    const ticket = generation;
    const advance = async () => {
      if (
        ticket !== generation ||
        active?.dataset.sideproject !== "moreconnect" ||
        reduced.matches ||
        document.hidden
      )
        return;
      const next = (slideIndex + 1) % slides.length;
      const image = slides[next];
      try {
        await image.decode();
      } catch {
        if (ticket === generation) {
          slideIndex = next;
          timer = setTimeout(advance, 1200);
        }
        return;
      }
      if (
        ticket !== generation ||
        active?.dataset.sideproject !== "moreconnect" ||
        reduced.matches
      )
        return;
      slides.forEach((slide, index) =>
        slide.classList.toggle("is-current", index === next),
      );
      slideIndex = next;
      timer = setTimeout(advance, 1200);
    };
    timer = setTimeout(advance, 1200);
  };
  const isOpen = (panel) =>
    active?.dataset.sideproject === panel.dataset.spPanel && !panel.hidden;
  const canPlayVideo = (panel) =>
    isOpen(panel) && !document.hidden && (!reduced.matches || manualPlayback);
  const showPoster = (panel) => {
    panel.classList.remove("is-video-ready");
    playButtons.get(panel).hidden = fine.matches || !isOpen(panel) || document.hidden;
  };
  const startVideo = (panel, video) => {
    if (!canPlayVideo(panel)) return;
    if (!video.src) video.src = video.dataset.src;
    const ticket = generation;
    // Keep this synchronous when called from a tap so the video can use its activation.
    const play = video.play();
    if (play?.then) {
      play
        .then(() => {
          if (!canPlayVideo(panel)) video.pause();
        })
        .catch(() => {
          if (ticket === generation && video.paused) showPoster(panel);
        });
    }
  };
  const show = (row) => {
    if (active === row) {
      if (fine.matches) position(row);
      return;
    }
    hide();
    active = row;
    const panel = panels.find((item) => item.dataset.spPanel === row.dataset.sideproject);
    panel.hidden = false;
    if (fine.matches) {
      peek.hidden = false;
      position(row);
    } else {
      panel.classList.add("is-inline-preview");
      row.append(panel);
      tapButtons.get(row).setAttribute("aria-expanded", "true");
    }
    const video = panel.querySelector("video");
    if (video) {
      showPoster(panel);
      startVideo(panel, video);
    } else if (!fine.matches) {
      loadSlides(panel);
      panel.tabIndex = 0;
      panel.setAttribute("role", "region");
      panel.setAttribute("aria-label", "MoreConnect social designs");
      panel.scrollLeft = 0;
    } else if (!reduced.matches) startSlideshow(panel);
  };
  const sync = () => {
    const row = wanted();
    if (row) show(row);
    else hide();
  };
  rows.forEach((row) => {
    const panel = panels.find((item) => item.dataset.spPanel === row.dataset.sideproject);
    const button = document.createElement("button");
    button.className = "sideproject-tap";
    button.type = "button";
    button.hidden = true;
    button.setAttribute(
      "aria-label",
      `Preview ${row.querySelector(".experiment-name").textContent.trim()}`,
    );
    button.setAttribute("aria-expanded", "false");
    panel.id = `sideproject-preview-${panel.dataset.spPanel}`;
    panel.style.setProperty(
      "--preview-ratio",
      `${panel.dataset.spWidth} / ${panel.dataset.spHeight}`,
    );
    button.setAttribute("aria-controls", panel.id);
    row.querySelector(".experiment-trigger").append(button);
    tapButtons.set(row, button);
    button.addEventListener("click", () => {
      dismissed = false;
      tapped = tapped === row ? null : row;
      sync();
    });
    row.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || !fine.matches) return;
      dismissed = false;
      hovered = row;
      point = { x: event.clientX, y: event.clientY };
      sync();
    });
    row.addEventListener("pointermove", (event) => {
      if (!fine.matches || active !== row || event.pointerType === "touch") return;
      point = { x: event.clientX, y: event.clientY };
      position(row);
    });
    row.addEventListener("pointerleave", () => {
      if (hovered === row) hovered = null;
      point = null;
      sync();
    });
    row.addEventListener("pointercancel", () => {
      if (!fine.matches) return;
      hovered = null;
      point = null;
      hide();
    });
    row.addEventListener("focus", () => {
      dismissed = false;
      point = null;
      sync();
    });
    row.addEventListener("blur", sync);
  });
  videos.forEach((video) => {
    const panel = video.closest("[data-sp-panel]");
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    const playButton = document.createElement("button");
    playButton.className = "sideproject-play";
    playButton.type = "button";
    playButton.hidden = true;
    playButton.setAttribute("aria-label", "Play preview");
    playButton.addEventListener("click", () => {
      if (fine.matches || !isOpen(panel)) return;
      manualPlayback = true;
      startVideo(panel, video);
    });
    playButtons.set(panel, playButton);
    panel.append(playButton);
    video.addEventListener("playing", () => {
      if (canPlayVideo(panel) && !video.paused) {
        panel.classList.add("is-video-ready");
        if (document.activeElement === playButton) {
          tapButtons.get(active)?.focus({ preventScroll: true });
        }
        playButton.hidden = true;
      } else video.pause();
    });
    video.addEventListener("pause", () => {
      if (video.paused) showPoster(panel);
    });
    video.addEventListener("error", () => showPoster(panel));
  });
  const dismiss = () => {
    dismissed = true;
    hovered = null;
    tapped = null;
    point = null;
    hide();
  };
  const updateInputMode = () => {
    const touch = !fine.matches;
    dismiss();
    for (const [row, button] of tapButtons) {
      row.classList.toggle("is-tappable", touch);
      if (touch) row.removeAttribute("tabindex");
      else row.tabIndex = 0;
      button.hidden = !touch;
    }
    if (hint) hint.textContent = touch ? "Tap to explore." : hoverHint;
    if (keyboardHint) {
      keyboardHint.textContent = touch
        ? "Activate a project’s preview button to open or close it."
        : hoverKeyboardHint;
    }
  };
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const button = active?.contains(document.activeElement) ? tapButtons.get(active) : null;
    dismiss();
    button?.focus({ preventScroll: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) dismiss();
  });
  window.addEventListener(
    "scroll",
    () => {
      if (fine.matches) dismiss();
    },
    { passive: true },
  );
  window.addEventListener("resize", () => {
    if (fine.matches) dismiss();
  });
  window.addEventListener("pagehide", dismiss);
  fine.addEventListener("change", updateInputMode);
  reduced.addEventListener("change", () => {
    hide();
    sync();
  });
  updateInputMode();
})();
