"use strict";
(() => {
  const masthead = document.querySelector(".masthead");
  const rail = masthead.querySelector("nav");
  const hero = document.querySelector(".paper-hero");
  const theme = document.querySelector('meta[name="theme-color"]');
  const pageTab = rail.querySelector('[aria-current="page"]');
  const links = [...rail.querySelectorAll('a[href^="#"]')];
  const sections = links.map((link) => document.querySelector(link.hash));
  const demos = rail.querySelector(".nav-demos");
  const trigger = demos.querySelector("summary");
  let current = -1;
  let scheduled = false;
  function placeIndicator(link) {
    rail.style.setProperty("--active-left", link.offsetLeft + "px");
    rail.style.setProperty("--active-width", link.offsetWidth + "px");
  }
  function update() {
    scheduled = false;
    const headerBottom = masthead.getBoundingClientRect().bottom;
    const overFilm = hero.getBoundingClientRect().bottom >= headerBottom;
    if (masthead.hasAttribute("data-over-film") !== overFilm) {
      masthead.toggleAttribute("data-over-film", overFilm);
      theme.content = overFilm ? "#10171e" : "#fafcfa";
    }
    if (pageTab) {
      placeIndicator(pageTab);
      return;
    }
    const top = headerBottom + Math.min(innerHeight * 0.2, 140);
    let next = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= top) next = index;
    });
    if (
      Math.ceil(scrollY + innerHeight) >=
      document.documentElement.scrollHeight - 1
    )
      next = links.length - 1;
    const link = links[next];
    const inDemos = demos.contains(link);
    const tab = inDemos ? demos : link;
    if (next !== current) {
      current = next;
      for (const [i, link] of links.entries()) {
        if (i === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      if (inDemos) trigger.setAttribute("aria-current", "location");
      else trigger.removeAttribute("aria-current");
      if (rail.scrollWidth > rail.clientWidth) {
        rail.scrollLeft =
          tab.offsetLeft + tab.offsetWidth / 2 - rail.clientWidth / 2;
      }
    }
    placeIndicator(tab);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  new ResizeObserver(schedule).observe(rail);
  demos.addEventListener("click", (event) => {
    if (event.target.closest("a[href]")) demos.open = false;
  });
  demos.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && demos.open) {
      demos.open = false;
      trigger.focus();
    }
  });
  demos.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !demos.contains(event.relatedTarget))
      demos.open = false;
  });
  document.addEventListener("pointerdown", (event) => {
    if (demos.open && !demos.contains(event.target)) demos.open = false;
  });
  document.fonts.ready.then(schedule);
  masthead.classList.add("is-tracking");
  update();
  rail.classList.add("tracked");
})();
