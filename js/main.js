(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

  document.querySelectorAll(".project-link").forEach((link) => {
    const stage = link.querySelector(".stage");
    if (!stage) return;

    link.addEventListener("pointermove", (event) => {
      if (reduced.matches || !fine.matches) return;
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      stage.style.setProperty("--rx", `${x * 5}deg`);
      stage.style.setProperty("--ry", `${-y * 3}deg`);
    });

    const resetTilt = () => {
      stage.style.setProperty("--rx", "0deg");
      stage.style.setProperty("--ry", "0deg");
    };
    link.addEventListener("pointerleave", resetTilt);
    link.addEventListener("blur", resetTilt);
  });

  document.querySelectorAll(".compare-range").forEach((range) => {
    range.addEventListener("input", () => {
      range.closest(".comparison").style.setProperty("--split", `${range.value}%`);
    });
  });

  const navLinks = [...document.querySelectorAll(".case-contents a")];
  if (navLinks.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => {
            link.classList.toggle("is-current", link.hash === `#${entry.target.id}`);
          });
        });
      },
      { rootMargin: "-10% 0px -55% 0px", threshold: 0 },
    );
    navLinks.forEach((link) => {
      const target = document.querySelector(link.hash);
      if (target) observer.observe(target);
    });
  }
})();
