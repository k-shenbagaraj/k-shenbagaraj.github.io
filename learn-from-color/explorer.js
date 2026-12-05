"use strict";

(() => {
  const scenes = {
    yosemite: {
      title: "Yosemite Valley",
      asset: "yosemite-3700-sign",
      frame: "3700",
      image: { width: 1024, height: 64, aspect: 8.077182 },
      beams: 64,
      prompts: [
        {
          label: "Road",
          color: [123, 215, 255],
        },
        {
          label: "Tree",
          color: [165, 235, 127],
        },
        {
          label: "Grass",
          color: [245, 183, 106],
        },
        {
          label: "Traffic sign",
          color: [253, 137, 165],
          camera: {
            yaw: -1.44,
            pitch: 0.17,
            center: [13.9, -0.7, 0.1],
            span: 22,
            scaleBar: 2,
          },
        },
      ],
      center: [0, 1, 5],
      yaw: -0.85,
      pitch: 0.26,
      span: 78,
      initial: 2,
      scaleBar: 10,
      reflectivity: [4.0, 26.0],
    },
    mural: {
      title: "Balmy Alley",
      asset: "balmy-0000-details",
      frame: "0000",
      image: { width: 1024, height: 256, aspect: 8.159565 },
      beams: 256,
      prompts: [
        {
          label: "Car",
          color: [123, 215, 255],
        },
        {
          label: "Tree",
          color: [174, 233, 124],
        },
        {
          label: "Building",
          color: [255, 168, 117],
        },
        {
          label: "Traffic sign",
          color: [246, 202, 99],
          camera: {
            yaw: 0.7443,
            pitch: 0,
            center: [-6.53, 7.09, 0],
            span: 7.4,
            scaleBar: 1,
            cameraDistance: 9.64,
          },
        },
        {
          label: "Metal utility box",
          color: [205, 158, 244],
          camera: {
            yaw: 2.4042,
            pitch: 0.1302,
            center: [-5.65, -6.22, -1.1],
            span: 6.7,
            scaleBar: 1,
            cameraDistance: 8.47,
          },
        },
        {
          label: "Mural-covered facade",
          color: [249, 153, 177],
          camera: {
            yaw: -2.7896,
            pitch: -0.0285,
            center: [1.08, -2.93, 0.09],
            span: 6.15,
            scaleBar: 1,
            cameraDistance: 3.13,
          },
        },
      ],
      center: [-9, 0, 2],
      yaw: 0.85,
      pitch: 0.28,
      span: 35,
      initial: 7,
      scaleBar: 5,
      reflectivity: [1.0, 46.0],
    },
    indoor: {
      title: "Cafeteria seating",
      asset: "film-lab-34170",
      frame: "34170",
      beams: 128,
      image: { width: 1024, height: 128, aspect: 8 },
      prompts: [
        { label: "Folding chair", color: [238, 115, 188] },
        { label: "Table", color: [99, 156, 255] },
        { label: "Wall", color: [255, 173, 38] },
        { label: "Floor", color: [0, 184, 207] },
      ],
      filmClasses: [
        { label: "Chair", color: [238, 115, 188] },
        { label: "Floor", color: [0, 184, 207] },
        { label: "Table", color: [99, 156, 255] },
        { label: "Wall", color: [255, 173, 38] },
        { label: "Person", color: [255, 84, 79] },
      ],
      center: [0, 0, 0],
      yaw: -2.51159265,
      pitch: 0.62402305,
      span: 15,
      initial: 0,
      scaleBar: 2,
      reflectivity: [1, 39],
      returnScope: "film crop",
      frameKind: "Sensor frame",
    },
  };
  const overlapColor = [255, 240, 205];
  const $ = (id) => document.getElementById(id);
  const canvas = $("cloud");
  const prompts = $("prompts");
  const views = $("query-views");
  const viewButtons = [...views.querySelectorAll("button")];
  const projection = $("query-projection");
  const imageView = $("query-image");
  const stage = imageView.closest(".cloud-stage");
  const tools = document.querySelector("#explorer .view-tools");
  const scaleFoot = document.querySelector("#explorer .stage-foot");
  const format = new Intl.NumberFormat("en-US");
  window.lidarScanData = {};
  const loadPoints = createPointLoader(
    "assets/scans",
    window.lidarScanData,
    true,
  );
  const viewer = createCloudView(canvas, tools, $("scale"));
  let key, cloud, selected, appearance;
  let colorsByBit = [];
  const promptSlug = (label) => label.toLowerCase().replaceAll(" ", "-");

  function locatePrompt(index) {
    selected = 1 << index;
    appearance = "masks";
    projection.querySelector('[value="points"]').checked = true;
    viewer.focusOn(scenes[key].prompts[index].camera);
  }

  function shareView(focus) {
    if (location.protocol !== "https:" && location.protocol !== "http:") return;
    const url = new URL(location.href);
    url.searchParams.set("scene", key);
    url.searchParams.delete("scan");
    if (focus) url.searchParams.set("focus", focus);
    else url.searchParams.delete("focus");
    history.replaceState(history.state, "", url);
  }

  function sensorRow(scene, layer, label, bit = 0) {
    const row = document.createElement("figure");
    row.className = "query-strip";
    row.dataset.layer = bit || layer;
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    const plate = document.createElement("div");
    plate.className = "query-image-plate";
    const image = document.createElement("img");
    image.alt = "";
    image.addEventListener(
      "error",
      () => {
        if (!image.isConnected) return;
        projection.hidden = true;
        updateView();
      },
      { once: true },
    );
    image.src =
      "assets/scans/" +
      scene.asset +
      (layer === "color" ? "-rays.webp" : "-reflectivity.webp");
    plate.append(image);
    if (bit) {
      const canvas = document.createElement("canvas");
      canvas.width = scene.image.width;
      canvas.height = scene.image.height;
      canvas.setAttribute("aria-hidden", "true");
      const context = canvas.getContext("2d");
      const overlay = context.createImageData(canvas.width, canvas.height);
      const color = colorsByBit[bit];
      row.style.setProperty("--strip-color", "rgb(" + color.join(",") + ")");
      for (let i = 0; i < cloud.imageLabels.length; i++) {
        if (!(cloud.imageLabels[i] & bit)) continue;
        const p = i * 4;
        overlay.data[p] = color[0];
        overlay.data[p + 1] = color[1];
        overlay.data[p + 2] = color[2];
        overlay.data[p + 3] = 255;
      }
      context.putImageData(overlay, 0, 0);
      plate.append(canvas);
    }
    row.append(caption, plate);
    return row;
  }

  function showSensorImage(scene) {
    if (!imageView.childElementCount) {
      imageView.append(
        sensorRow(scene, "color", "Recorded color"),
        sensorRow(scene, "reflectivity", "Reflectivity"),
        ...scene.prompts.map((prompt, i) =>
          sensorRow(scene, "reflectivity", prompt.label, 1 << i),
        ),
      );
    }
    imageView.classList.toggle("isolated", appearance === "isolated");
    for (const row of imageView.children) {
      const layer = row.dataset.layer;
      if (layer === "color") row.hidden = appearance !== "color";
      else if (layer === "reflectivity") row.hidden = appearance !== "masks";
      else row.hidden = appearance === "color" || !(Number(layer) & selected);
    }
  }

  function updateView() {
    for (const button of viewButtons) {
      const view = button.dataset.appearance;
      button.setAttribute("aria-pressed", view === appearance);
      button.disabled =
        view === "color"
          ? !cloud?.recordedColors
          : view === "isolated" && (!cloud || !selected);
    }
    for (const button of prompts.querySelectorAll("[data-bit]")) {
      button.setAttribute(
        "aria-pressed",
        Boolean(selected & Number(button.dataset.bit)),
      );
    }
    const scene = scenes[key];
    const showImage =
      !projection.hidden &&
      projection.querySelector(":checked").value === "image";
    const showFilm =
      !showImage &&
      appearance === "masks" &&
      !selected &&
      Boolean(cloud?.filmColors);
    $("film-legend").hidden = !showFilm;
    $("mask-key").hidden = Boolean(showFilm);
    imageView.hidden = !showImage;
    stage.classList.toggle("image-stage", showImage);
    canvas.hidden = tools.hidden = scaleFoot.hidden = showImage;
    $("mask-key").textContent = showImage
      ? "Each selected prompt has its own row."
      : "Cream marks points shared by multiple selected prompts.";
    $("cloud-help").textContent = showImage
      ? "All rows use the same measured rays."
      : "Drag or use arrow keys to orbit. Use + and − to zoom.";
    if (!cloud) return;

    let union = 0,
      overlap = 0;
    for (let mask = 1; mask < cloud.histogram.length; mask++) {
      const active = mask & selected;
      if (active) union += cloud.histogram[mask];
      if (active & (active - 1)) overlap += cloud.histogram[mask];
    }
    if (showImage) {
      showSensorImage(scene);
    } else if (appearance === "color") cloud.colors.set(cloud.recordedColors);
    else if (showFilm) cloud.colors.set(cloud.filmColors);
    else {
      const [low, high] = scenes[key].reflectivity;
      for (let i = 0; i < cloud.count; i++) {
        const active = cloud.codes[i] & selected;
        if (!active && appearance === "isolated") {
          cloud.colors[i] = 0;
          continue;
        }
        const shade = Math.sqrt(
          Math.max(
            0,
            Math.min(1, (cloud.reflectivity[i] - low) / (high - low)),
          ),
        );
        let r, g, b;
        if (active) {
          const color = colorsByBit[active] || overlapColor;
          const brightness = 0.82 + 0.18 * shade;
          r = color[0] * brightness;
          g = color[1] * brightness;
          b = color[2] * brightness;
        } else {
          const level = selected ? 40 + 83 * shade : 55 + 172 * shade;
          r = level * 0.85;
          g = level * 0.99;
          b = level;
        }
        cloud.colors[i] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }

    const count = showFilm ? cloud.count : union;
    $("scan-summary").querySelector(".panel-kicker").textContent =
      (showFilm ? "Classified returns · " : "Selected returns · ") +
      (scene.returnScope || "full scan");
    $("selected-count").textContent = format.format(count);
    $("total-count").textContent = " / " + format.format(cloud.count);
    $("coverage").style.width = (100 * count) / cloud.count + "%";
    const multiple = Boolean(selected & (selected - 1));
    $("overlap").classList.toggle(
      "has-overlap",
      !showImage && multiple && overlap > 0,
    );
    $("overlap").textContent = showFilm
      ? "Five-class film prediction"
      : multiple
        ? format.format(overlap) +
          (overlap === 1 ? " shared return" : " shared returns")
        : selected
          ? ((100 * union) / cloud.count).toFixed(1) +
            (scene.returnScope ? "% of the crop" : "% of the scan")
          : "No prompts selected";
    const viewLabel = viewButtons
      .find((button) => button.dataset.appearance === appearance)
      .textContent.trim();
    (showImage ? imageView : canvas).setAttribute(
      "aria-label",
      scene.title +
        (showImage ? " recorded sensor image, " : " point cloud, ") +
        (showFilm ? "five-class film prediction" : viewLabel) +
        ". " +
        format.format(count) +
        (showFilm ? " classified returns." : " selected returns."),
    );
    if (!showImage) viewer.showPoints(cloud);
  }

  async function selectScene(id, focus) {
    const scene = scenes[id];
    key = id;
    cloud = null;
    selected = scene.initial;
    appearance = "masks";
    colorsByBit = [];
    imageView.replaceChildren();
    projection.hidden = !scene.image;
    if (scene.image) {
      projection.querySelector('[value="points"]').checked = true;
      imageView.style.setProperty("--image-aspect", scene.image.aspect);
    }
    viewer.showScene(scene);
    if (focus) {
      const index = scene.prompts.findIndex(
        (p) => p.camera && promptSlug(p.label) === focus,
      );
      if (index >= 0) locatePrompt(index);
    }
    $("viewport-title").textContent = scene.title;
    $("frame-label").textContent =
      (scene.frameKind || "Frame") +
      " " +
      scene.frame +
      " · " +
      scene.beams +
      " beams";
    $("film-legend").replaceChildren(
      ...(scene.filmClasses || []).map(({ label, color }) => {
        const item = document.createElement("span");
        item.style.setProperty("--swatch", "rgb(" + color.join(",") + ")");
        item.textContent = label;
        return item;
      }),
    );
    $("scan-summary").querySelector(".panel-kicker").textContent =
      "Selected returns · " + (scene.returnScope || "full scan");
    $("selected-count").textContent = "—";
    $("total-count").textContent = "";
    $("overlap").textContent = "";
    $("overlap").classList.remove("has-overlap");
    $("coverage").style.width = "0%";
    $("cloud-message").hidden = false;
    $("cloud-message").textContent = "Loading the scan…";
    prompts.replaceChildren(
      ...scene.prompts.map((prompt, i) => {
        const bit = 1 << i;
        colorsByBit[bit] = prompt.color;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "prompt";
        button.dataset.bit = bit;
        button.style.setProperty(
          "--mask-color",
          "rgb(" + prompt.color.join(",") + ")",
        );
        button.textContent = prompt.label;
        if (prompt.camera) {
          const locate = document.createElement("button");
          locate.type = "button";
          locate.className = "prompt-locate";
          locate.dataset.locate = i;
          locate.textContent = "Locate";
          locate.setAttribute(
            "aria-label",
            "Locate " + prompt.label.toLowerCase(),
          );
          const row = document.createElement("div");
          row.className = "prompt-row";
          row.append(button, locate);
          return row;
        }
        return button;
      }),
    );
    updateView();
    try {
      await nearExplorer;
      if (key !== id) return;
      const data = await loadPoints(scene.asset);
      if (key !== id) return;
      if (!viewer.available) throw new Error("Canvas unavailable");
      if (data.classIds && scene.filmClasses && !data.filmColors) {
        const palette = scene.filmClasses.map(
          ({ color: [r, g, b] }) => (255 << 24) | (b << 16) | (g << 8) | r,
        );
        data.filmColors = Uint32Array.from(data.classIds, (id) => palette[id]);
      }
      if (
        scene.image &&
        data.imageLabels?.length !== scene.image.width * scene.image.height
      )
        projection.hidden = true;
      cloud = data;
      $("cloud-message").hidden = true;
      updateView();
    } catch {
      if (key !== id) return;
      const link = document.createElement("a");
      link.href = "assets/query-examples.webp";
      link.textContent = "View the paper’s query examples";
      $("cloud-message").replaceChildren("3D view unavailable. ", link);
    }
  }

  prompts.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.locate !== undefined) {
      const index = Number(button.dataset.locate);
      locatePrompt(index);
      shareView(promptSlug(scenes[key].prompts[index].label));
    } else {
      selected ^= Number(button.dataset.bit);
      if (appearance === "color" || !selected) appearance = "masks";
      if (new URLSearchParams(location.search).has("focus")) shareView();
    }
    updateView();
  });
  views.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    appearance = button.dataset.appearance;
    updateView();
  });
  const scenePicker = document.querySelector(".scene-list");
  const initial = new URLSearchParams(location.search);
  const requested = [...scenePicker.elements].find(
    (input) => input.value === initial.get("scene"),
  );
  const nearExplorer =
    requested || location.hash === "#explorer"
      ? Promise.resolve()
      : new Promise((resolve) => {
          const observer = new IntersectionObserver(
            ([entry]) => {
              if (entry.isIntersecting) {
                observer.disconnect();
                resolve();
              }
            },
            { rootMargin: "500px 0px" },
          );
          observer.observe($("explorer"));
        });
  if (requested) requested.checked = true;
  function openRecording(share) {
    const id = scenePicker.querySelector(":checked").value;
    selectScene(id, share ? null : initial.get("focus"));
    if (share) shareView();
  }
  scenePicker.addEventListener("change", () => openRecording(true));
  projection.addEventListener("change", updateView);
  document.querySelector(".explorer").hidden = false;
  document.querySelector(".query-toolbar").hidden = false;
  openRecording(false);
})();
