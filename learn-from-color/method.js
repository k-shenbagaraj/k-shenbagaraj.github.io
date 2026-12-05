"use strict";

(() => {
  const film = document.getElementById("method-film");
  const viewport = document.getElementById("method-window");
  const toggle = document.getElementById("method-play");
  const zoom = document.getElementById("method-zoom");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let wantsPlayback = !reduced.matches && !navigator.connection?.saveData;

  function updatePlayback() {
    if (inView && wantsPlayback && !document.hidden)
      film.play().catch(() => {});
    else film.pause();
  }

  function updateButton() {
    toggle.classList.toggle("playing", !film.paused);
    toggle.querySelector("span").textContent = film.paused
      ? "Play figure"
      : "Pause figure";
  }

  toggle.addEventListener("click", () => {
    wantsPlayback = film.paused;
    if (wantsPlayback) film.play().catch(() => {});
    else film.pause();
  });
  zoom.addEventListener("click", () => {
    const enlarged = viewport.classList.toggle("zoomed");
    viewport.tabIndex = enlarged ? 0 : -1;
    zoom.setAttribute("aria-pressed", String(enlarged));
    zoom.querySelector("span").textContent = enlarged
      ? "Fit to width"
      : "Enlarge";
    if (enlarged) viewport.focus({ preventScroll: true });
    else viewport.scrollLeft = 0;
  });
  film.addEventListener("loadeddata", () => film.classList.add("ready"));
  film.addEventListener("error", () => {
    film.classList.remove("ready");
    toggle.hidden = true;
  });
  film.addEventListener("play", updateButton);
  film.addEventListener("pause", updateButton);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updatePlayback();
  }).observe(viewport.closest("figure"));
  document.addEventListener("visibilitychange", updatePlayback);
  reduced.addEventListener("change", () => {
    wantsPlayback = !reduced.matches && !navigator.connection?.saveData;
    updatePlayback();
  });
  document.querySelector(".method-toolbar").hidden = false;
})();
