"use strict";
(() => {
  const results = document.getElementById("results");
  const picker = results.querySelector(".result-picker");
  const tabs = [...picker.querySelectorAll('[role="tab"]')];
  const paging = results.querySelector(".column-controls");
  const previous = paging.querySelector('[data-direction="previous"]');
  const next = paging.querySelector('[data-direction="next"]');
  let scrollArea;
  let labelWidth;

  function updatePaging() {
    const limit = scrollArea.scrollWidth - scrollArea.clientWidth;
    paging.hidden = limit <= 1;
    previous.disabled = scrollArea.scrollLeft <= 1;
    next.disabled = scrollArea.scrollLeft >= limit - 1;
  }

  function measureTable() {
    labelWidth = scrollArea.querySelector('th[scope="row"]').offsetWidth;
    scrollArea.style.setProperty("--row-label-width", labelWidth + "px");
    scrollArea.classList.toggle(
      "has-overflow",
      scrollArea.scrollWidth > scrollArea.clientWidth + 1,
    );
    updatePaging();
  }

  function show(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      panel.hidden = !selected;
      tab.setAttribute("aria-selected", selected);
      tab.tabIndex = selected ? 0 : -1;
      if (selected) {
        scrollArea = panel.querySelector(".table-scroll");
        panel.querySelector(".result-head").append(paging);
        for (const arrow of [previous, next]) {
          arrow.setAttribute(
            "aria-controls",
            scrollArea.querySelector("table").id,
          );
        }
      }
    }
    measureTable();
  }

  function tabForHash(hash) {
    return tabs.find((tab) => hash === "#result-" + tab.dataset.result);
  }

  const observer = new ResizeObserver(measureTable);
  for (const tab of tabs) {
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    observer.observe(panel.querySelector(".table-scroll"));
    observer.observe(panel.querySelector("table"));
  }
  // Accuracy bars use the printed mIoU values on a shared 0–100 scale.
  for (const header of results.querySelectorAll("th[data-miou]")) {
    for (const cell of results.querySelectorAll(
      'td[headers~="' + header.id + '"]',
    )) {
      const value = Number.parseFloat(cell.textContent);
      if (Number.isFinite(value)) {
        cell.classList.add("score-cell");
        cell.style.setProperty("--score", value + "%");
      }
    }
  }

  picker.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) show(tab);
  });
  picker.addEventListener("keydown", (event) => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    let target;
    switch (event.key) {
      case "Home":
        target = tabs[0];
        break;
      case "End":
        target = tabs[tabs.length - 1];
        break;
      case "ArrowLeft":
        target = tabs[(index + tabs.length - 1) % tabs.length];
        break;
      case "ArrowRight":
        target = tabs[(index + 1) % tabs.length];
        break;
      default:
        return;
    }
    event.preventDefault();
    show(target);
    target.focus();
  });
  paging.addEventListener("click", (event) => {
    const arrow = event.target.closest("button");
    if (!arrow) return;
    const distance = Math.max(1, scrollArea.clientWidth - labelWidth - 12);
    scrollArea.scrollBy({ left: arrow === next ? distance : -distance });
  });
  results.addEventListener(
    "scroll",
    (event) => {
      if (event.target === scrollArea) updatePaging();
    },
    true,
  );

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#result-"]');
    const tab = link && tabForHash(link.hash);
    if (tab) show(tab);
  });
  window.addEventListener("hashchange", () => {
    const tab = tabForHash(location.hash);
    if (tab) show(tab);
  });
  picker.hidden = false;
  show(tabForHash(location.hash) || tabs[0]);
})();
