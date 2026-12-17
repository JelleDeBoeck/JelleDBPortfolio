(() => {
  "use strict";
  // Component samples stay entirely in the page: no form or data submission.
  const notice = document.querySelector("[data-br-system-notice]");
  document.querySelector("[data-br-system-action]")?.addEventListener("click", () => {
    if (notice) notice.hidden = false;
  });
})();
