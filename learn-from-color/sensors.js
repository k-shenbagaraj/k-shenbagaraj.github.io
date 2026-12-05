"use strict";
(() => {
  const sensors = {
    pandaset: {
      sensor: "Hesai Pandar64",
      beams: 64,
      frameLabel: "Sequence 001 · Scan 10",
      trainStatus: "Unseen dataset",
      groundTruthSupportedClasses: 5,
      displayedReturns: 92284,
      dataset: "PandaSet",
    },
    goose: {
      sensor: "Velodyne VLS-128",
      beams: 128,
      frameLabel: "22 Jul 2022 flight · Scan 0155",
      trainStatus: "Unseen dataset",
      groundTruthSupportedClasses: 5,
      displayedReturns: 109984,
      dataset: "GOOSE",
    },
    semanticposs: {
      sensor: "Hesai Pandora-40",
      beams: 40,
      frameLabel: "Sequence 02 · Scan 000051",
      trainStatus: "Unseen dataset",
      groundTruthSupportedClasses: 5,
      displayedReturns: 58539,
      dataset: "SemanticPOSS",
    },
    kitti: {
      sensor: "Velodyne HDL-64E",
      beams: 64,
      frameLabel: "Sequence 08 · Scan 000050",
      trainStatus:
        "Held-out validation sequence. Other KITTI data contributed to training.",
      groundTruthSupportedClasses: 5,
      displayedReturns: 111889,
      dataset: "SemanticKITTI",
    },
    nuscenes: {
      sensor: "Velodyne HDL-32E",
      beams: 32,
      frameLabel: "Scene 0012 · Timestamp 1531885324948645",
      trainStatus:
        "Held-out validation scene. Other nuScenes data contributed to training.",
      groundTruthSupportedClasses: 5,
      displayedReturns: 33936,
      dataset: "nuScenes",
    },
    rellis_ouster: {
      sensor: "Ouster OS1-64",
      beams: 64,
      frameLabel: "Sequence 00000 · Scan 001756",
      trainStatus: "Unseen dataset",
      groundTruthSupportedClasses: 3,
      displayedReturns: 122811,
      dataset: "RELLIS-3D",
    },
    rellis_velodyne: {
      sensor: "Velodyne VLP-32C",
      beams: 32,
      frameLabel: "Sequence 00000 · Scan 001756",
      trainStatus: "Unseen dataset",
      groundTruthSupportedClasses: 3,
      displayedReturns: 42746,
      dataset: "RELLIS-3D",
    },
  };
  const palette = [
    [139, 92, 246],
    [0, 184, 207],
    [255, 173, 38],
    [255, 84, 79],
    [32, 168, 117],
  ];
  const camera = {
    yaw: -2.34159,
    pitch: 0.59776,
    center: [0, 0, 0],
    span: 82,
    scaleBar: 10,
  };
  const $ = (id) => document.getElementById(id);
  const panel = document.querySelector(".sensor-experiment");
  const orbit = panel.querySelector(".sensor-orbit");
  const toggles = panel.querySelector(".sensor-modes");
  const filters = panel.querySelector(".sensor-classes");
  const film = $("sensor-film");
  const cycle = $("sensor-cycle");
  const choices = [...panel.querySelectorAll(".sensor-choices input")];
  const viewer = createCloudView(
    $("sensor-cloud"),
    orbit.querySelector(".view-tools"),
    $("sensor-scale"),
  );
  window.lidarSensorData = {};
  const readPoints = createPointLoader(
    "assets/sensors",
    window.lidarSensorData,
    false,
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const format = new Intl.NumberFormat("en-US");
  let key = "pandaset",
    cloud = null,
    mode = "film",
    activeClass = -1,
    inView = false;
  let wantsFilm = !reduced.matches && !navigator.connection?.saveData;
  let cycling = wantsFilm;

  function showCycle() {
    cycle.setAttribute("aria-pressed", String(cycling));
    cycle.hidden = mode !== "film";
    panel.classList.toggle("cycling", cycling && mode === "film");
    film.loop = !cycling;
  }

  function syncFilm() {
    if (!inView || mode !== "film" || document.hidden || !wantsFilm) {
      film.pause();
      return;
    }
    if (film.ended && cycling) {
      const index = choices.findIndex((input) => input.value === key);
      chooseSensor(choices[(index + 1) % choices.length].value);
      return;
    }
    const source = film.src;
    film.play().catch((error) => {
      if (error.name !== "NotAllowedError" || source !== film.src) return;
      wantsFilm = cycling = false;
      showCycle();
    });
  }
  function updateReadout() {
    const sensor = sensors[key];
    const row = document.querySelector('[data-sensor-key="' + key + '"]');
    const highlight = mode === "points" ? activeClass : -1;
    const metric =
      "result-transfer-metric" + (highlight < 0 ? 2 : 3 + highlight);
    const value = row
      .querySelector('td[headers~="' + metric + '"]')
      .textContent.trim();
    const category =
      highlight < 0
        ? ""
        : filters
            .querySelector('[data-class="' + highlight + '"]')
            .textContent.trim();
    const scored = Number.isFinite(parseFloat(value));
    $("sensor-score-label").textContent =
      highlight < 0 ? "Dataset mIoU" : category + " IoU";
    $("sensor-score").textContent = scored ? value + "%" : "Unscored";
    $("sensor-score-context").textContent =
      highlight < 0
        ? sensor.groundTruthSupportedClasses + " evaluated classes"
        : scored
          ? "Across the dataset"
          : "No ground-truth support";
    $("sensor-count-label").textContent =
      highlight < 0 ? "Returns in view" : category + " returns in view";
    $("sensor-count").textContent =
      highlight < 0
        ? format.format(sensor.displayedReturns)
        : cloud
          ? format.format(cloud.histogram[highlight])
          : "—";
    for (const button of filters.querySelectorAll("button"))
      button.setAttribute(
        "aria-pressed",
        Number(button.dataset.class) === activeClass,
      );
    if (!cloud || mode !== "points") return;
    for (let i = 0; i < cloud.count; i++) {
      const label = cloud.codes[i];
      const c =
        activeClass < 0 || label === activeClass
          ? palette[label]
          : [52, 66, 71];
      cloud.colors[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];
    }
    viewer.showPoints(cloud);
  }
  async function displayPoints() {
    const requested = key;
    const message = $("sensor-message");
    message.hidden = false;
    message.textContent = "Loading the points…";
    try {
      const result = await readPoints(requested);
      if (key !== requested || mode !== "points") return;
      if (!viewer.available) throw new Error("Canvas unavailable");
      cloud = result;
      message.hidden = true;
      updateReadout();
    } catch {
      if (key === requested && mode === "points")
        message.textContent =
          "The points could not be displayed. Choose Film to see this scan.";
    }
  }
  function chooseSensor(id) {
    key = id;
    cloud = null;
    activeClass = -1;
    viewer.showScene(camera);
    const sensor = sensors[id];
    choices.find((input) => input.value === id).checked = true;
    panel.style.setProperty("--clip-progress", 0);
    $("sensor-title").textContent = sensor.dataset;
    $("sensor-model").textContent =
      sensor.sensor + " · " + sensor.beams + " beams";
    $("sensor-frame").textContent = sensor.frameLabel;
    $("sensor-split").textContent = sensor.trainStatus;
    film.poster = "assets/sensors/" + id + ".webp";
    film.src = "assets/sensors/" + id + ".mp4";
    film.setAttribute(
      "aria-label",
      sensor.dataset +
        ", " +
        sensor.sensor +
        ", camera orbit of frozen-model predictions",
    );
    $("sensor-cloud").setAttribute(
      "aria-label",
      sensor.dataset +
        ", " +
        sensor.sensor +
        ", predicted classes on one measured scan",
    );
    for (const row of document.querySelectorAll("[data-sensor-key]"))
      row.classList.toggle("selected", row.dataset.sensorKey === id);
    updateReadout();
    if (mode === "points") displayPoints();
    syncFilm();
  }
  panel
    .querySelector(".sensor-choices")
    .addEventListener("change", (event) => chooseSensor(event.target.value));
  cycle.addEventListener("click", () => {
    cycling = !cycling;
    if (cycling) wantsFilm = true;
    showCycle();
    syncFilm();
  });
  toggles.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || mode === button.dataset.view) return;
    mode = button.dataset.view;
    for (const choice of toggles.querySelectorAll("button"))
      choice.setAttribute("aria-pressed", choice === button);
    film.hidden = mode !== "film";
    orbit.hidden = !film.hidden;
    filters.hidden = !film.hidden;
    showCycle();
    updateReadout();
    syncFilm();
    if (mode === "points") displayPoints();
  });
  filters.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    activeClass = Number(button.dataset.class);
    updateReadout();
  });
  film.addEventListener("play", () => {
    if (mode === "film" && inView) wantsFilm = true;
  });
  film.addEventListener("ended", syncFilm);
  film.addEventListener("timeupdate", () => {
    if (Number.isFinite(film.duration) && film.duration > 0)
      panel.style.setProperty(
        "--clip-progress",
        film.currentTime / film.duration,
      );
  });
  film.addEventListener("pause", () => {
    if (
      film.paused &&
      !film.ended &&
      film.readyState >= 2 &&
      mode === "film" &&
      inView &&
      !document.hidden
    )
      wantsFilm = false;
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncFilm();
  }).observe(panel);
  document.addEventListener("visibilitychange", syncFilm);
  reduced.addEventListener("change", () => {
    wantsFilm = cycling = !reduced.matches && !navigator.connection?.saveData;
    showCycle();
    syncFilm();
  });
  panel.hidden = false;
  showCycle();
  chooseSensor(panel.querySelector('input[name="sensor"]:checked').value);
})();
