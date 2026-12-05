"use strict";

(() => {
  const gallery = document.getElementById("comparison-scenes");
  const cards = [...gallery.querySelectorAll(".comparison-card")];
  const dialog = document.getElementById("comparison-dialog");
  if (typeof dialog.showModal !== "function") return;
  const modes = dialog.querySelector(".hero-modes");
  const viewport = document.getElementById("comparison");
  const wipe = document.getElementById("wipe");
  const message = document.getElementById("comparison-message");
  const palette = {
    Car: "#b0a3ff",
    Person: "#ffa35b",
    Road: "#55c0c2",
    Sidewalk: "#f7bd74",
    Building: "#f5b490",
    "Low vegetation": "#ccf267",
    Tree: "#66d263",
  };
  let selected, opener, displayed;
  let revision = 0;
  for (const card of cards) {
    card.setAttribute("aria-haspopup", "dialog");
    card.setAttribute("aria-controls", dialog.id);
  }

  function updateWipe() {
    const mode = modes.querySelector(":checked").value;
    viewport.style.setProperty("--split", wipe.value + "%");
    wipe.setAttribute(
      "aria-valuetext",
      wipe.value +
        "% " +
        (mode === "color" ? "recorded color" : "reflectivity") +
        ", remainder semantic prediction",
    );
  }

  async function layer(id, src, alt) {
    const current = document.getElementById(id);
    const next =
      current.getAttribute("src") === src ? current : current.cloneNode(false);
    next.loading = "eager";
    next.alt = alt;
    if (next !== current) next.src = src;
    await next.decode();
    return next;
  }

  async function loadComparison() {
    const request = ++revision;
    const mode = modes.querySelector(":checked").value;
    const { source, description } = selected.dataset;
    message.hidden = true;
    viewport.setAttribute("aria-busy", "true");
    viewport.classList.toggle("awaiting-scene", displayed !== selected);
    updateWipe();
    try {
      const images = await Promise.all([
        layer(
          "hero-scan",
          source + "-prediction.webp",
          description + " Colors show predicted semantic classes.",
        ),
        layer(
          "input-scan",
          source + "-" + mode + ".webp",
          description +
            (mode === "color"
              ? " Recorded color."
              : " Brightness shows measured LiDAR reflectivity."),
        ),
      ]);
      if (request !== revision || !dialog.open) return;
      for (const image of images) {
        if (!image.isConnected)
          document.getElementById(image.id).replaceWith(image);
      }
      displayed = selected;
      viewport.classList.remove("awaiting-scene");
    } catch {
      if (request !== revision || !dialog.open) return;
      displayed = null;
      viewport.classList.add("awaiting-scene");
      message.hidden = false;
    } finally {
      if (request === revision) viewport.removeAttribute("aria-busy");
    }
  }

  function select(card) {
    selected = card;
    document.getElementById("comparison-title").textContent = card
      .querySelector(".comparison-card-title")
      .textContent.trim();
    document.getElementById("comparison-place").textContent =
      card.dataset.place;
    document.getElementById("comparison-sensor").textContent =
      card.dataset.sensor;
    document.getElementById("comparison-legend").replaceChildren(
      ...card.dataset.classes.split(",").map((name) => {
        const item = document.createElement("span");
        item.style.setProperty("--swatch", palette[name]);
        item.textContent = name;
        return item;
      }),
    );
    loadComparison();
  }

  function open(card) {
    opener = card;
    dialog.showModal();
    select(card);
  }
  function step(delta) {
    select(
      cards[(cards.indexOf(selected) + delta + cards.length) % cards.length],
    );
  }
  gallery.addEventListener("click", (event) => {
    const card = event.target.closest(".comparison-card");
    if (
      !card ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    open(card);
  });
  document
    .getElementById("previous-comparison")
    .addEventListener("click", () => step(-1));
  document
    .getElementById("next-comparison")
    .addEventListener("click", () => step(1));
  document
    .getElementById("close-comparison")
    .addEventListener("click", () => dialog.close());
  document
    .getElementById("retry-comparison")
    .addEventListener("click", loadComparison);
  modes.addEventListener("change", loadComparison);
  wipe.addEventListener("input", updateWipe);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    ++revision;
    viewport.removeAttribute("aria-busy");
    opener?.focus({ preventScroll: true });
    if (location.hash === "#comparison")
      history.replaceState(history.state, "", "#comparisons");
  });
  function openLinkedComparison() {
    if (location.hash !== "#comparison" || dialog.open) return;
    gallery.scrollIntoView({ block: "center", behavior: "instant" });
    open(cards[0]);
  }
  window.addEventListener("hashchange", openLinkedComparison);
  openLinkedComparison();
})();
