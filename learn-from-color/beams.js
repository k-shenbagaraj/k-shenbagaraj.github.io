"use strict";

(() => {
  const densities = [256, 128, 64, 32, 16];
  const counts = ["250,790", "125,330", "62,599", "31,249", "15,578"];
  const panel = document.querySelector(".beam-experiment");
  const play = document.getElementById("beam-play");
  const summary = document.getElementById("beam-summary");
  const stacks = [...panel.querySelectorAll(".beam-stack")];
  const radios = [...panel.querySelectorAll('input[name="beams"]')];
  const pictures = new Map([
    [256, stacks.map((el) => el.querySelector("img"))],
  ]);
  let index = 0;
  let revision = 0;
  let timer;
  let running = false;

  function prepare(beams) {
    if (!pictures.has(beams)) {
      pictures.set(
        beams,
        stacks.map((stack) => {
          const img = new Image(1120, 634);
          img.alt = "";
          img.src =
            "assets/beams/" + stack.dataset.layer + "-" + beams + ".webp";
          stack.append(img);
          return img;
        }),
      );
    }
    return pictures.get(beams);
  }

  function stop() {
    clearTimeout(timer);
    running = false;
    play.classList.remove("playing");
    play.querySelector("span").textContent = "Play transition";
  }

  async function select(next) {
    const currentRevision = ++revision;
    const beams = densities[next];
    const images = prepare(beams);
    try {
      await Promise.all(images.map((img) => img.decode()));
    } catch {
      if (currentRevision !== revision) return;
      stop();
      radios[index].checked = true;
      summary.textContent =
        "This density could not be loaded. Select it again to retry.";
      if (beams !== densities[index]) {
        images.forEach((img) => img.remove());
        pictures.delete(beams);
      }
      return;
    }
    if (currentRevision !== revision) return;
    pictures
      .get(densities[index])
      .forEach((img) => img.classList.remove("current"));
    images.forEach((img) => img.classList.add("current"));
    index = next;
    radios[index].checked = true;
    stacks[0].setAttribute(
      "aria-label",
      "Measured reflectivity at " + beams + " beams",
    );
    stacks[1].setAttribute(
      "aria-label",
      "Semantic prediction at " + beams + " beams",
    );
    summary.textContent =
      beams + " beams · " + counts[index] + " input returns";
    if (running && next < densities.length - 1)
      timer = setTimeout(() => select(index + 1), 1450);
    else if (running) stop();
  }

  panel.querySelector(".beam-toolbar").hidden = false;
  panel.querySelector(".beam-choices").addEventListener("change", (event) => {
    stop();
    select(densities.indexOf(Number(event.target.value)));
  });
  play.addEventListener("click", () => {
    if (running) {
      stop();
      ++revision;
      radios[index].checked = true;
      return;
    }
    running = true;
    play.classList.add("playing");
    play.querySelector("span").textContent = "Pause transition";
    select(index === densities.length - 1 ? 0 : index);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
})();

(() => {
  const panel = document.getElementById("beam-films");
  const fixed = document.getElementById("beam-fixed");
  const modes = document.querySelector(".beam-mode-switch");
  const videos = [...panel.querySelectorAll("video")];
  const master = videos[0],
    followers = videos.slice(1);
  const play = document.getElementById("beam-film-play");
  const slider = document.getElementById("beam-film-frame");
  const position = document.getElementById("beam-film-position");
  const firstFrame = Number(slider.min);
  const lastFrame = Number(slider.max);
  const fps = 5;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let wantsPlayback = !reduce.matches && !navigator.connection?.saveData;
  let inView = false,
    loaded = false;
  let desiredFrame = null;

  function requestStreams() {
    if (loaded) return;
    loaded = true;
    videos.forEach((video) => {
      video.preload = "auto";
      video.load();
    });
  }
  function setPlayback() {
    if (!inView || panel.hidden || document.hidden || !wantsPlayback) {
      videos.forEach((video) => video.pause());
      return;
    }
    requestStreams();
    if (videos.some((video) => video.readyState < 2) || !master.paused) return;
    for (const video of videos) {
      if (Math.abs(video.currentTime - master.currentTime) > 0.08)
        video.currentTime = master.currentTime;
      video.play().catch((error) => {
        if (error.name === "NotAllowedError") {
          wantsPlayback = false;
          setPlayback();
        }
      });
    }
  }
  function showState() {
    play.classList.toggle("playing", !master.paused);
    play.querySelector("span").textContent = master.paused
      ? "Play videos"
      : "Pause videos";
  }
  function setFrame(value) {
    desiredFrame = value;
    position.value = value;
    slider.value = value;
    slider.setAttribute("aria-valuetext", "Frame " + value);
    const time = (value - firstFrame) / fps + 0.01;
    for (const video of videos)
      if (video.readyState >= 1) video.currentTime = time;
  }
  function syncFrame(mediaTime) {
    if (master.paused || master.seeking) return;
    const frame = Math.min(
      lastFrame,
      firstFrame + Math.floor(mediaTime * fps + 0.01),
    );
    position.value = frame;
    slider.value = frame;
    slider.setAttribute("aria-valuetext", "Frame " + frame);
    for (const video of followers) {
      if (
        !video.seeking &&
        Math.abs(video.currentTime - master.currentTime) > 0.1
      )
        video.currentTime = master.currentTime;
    }
  }
  if ("requestVideoFrameCallback" in master) {
    const onFrame = (_, metadata) => {
      syncFrame(metadata.mediaTime);
      master.requestVideoFrameCallback(onFrame);
    };
    master.requestVideoFrameCallback(onFrame);
  } else
    master.addEventListener("timeupdate", () => syncFrame(master.currentTime));

  for (const video of videos) {
    video.addEventListener("loadedmetadata", () => {
      if (desiredFrame !== null)
        video.currentTime = (desiredFrame - firstFrame) / fps + 0.01;
    });
    video.addEventListener("canplay", setPlayback);
  }
  master.addEventListener("play", showState);
  master.addEventListener("pause", showState);
  play.addEventListener("click", () => {
    wantsPlayback = master.paused;
    desiredFrame = null;
    setPlayback();
  });
  slider.addEventListener("input", () => {
    wantsPlayback = false;
    setPlayback();
    requestStreams();
    setFrame(Number(slider.value));
  });
  modes.addEventListener("click", (event) => {
    const chosen = event.target.closest("button");
    if (!chosen) return;
    for (const button of modes.querySelectorAll("button"))
      button.setAttribute("aria-pressed", button === chosen);
    panel.hidden = chosen.dataset.beamMode !== "motion";
    fixed.hidden = !panel.hidden;
    if (fixed.hidden && fixed.querySelector("#beam-play.playing"))
      fixed.querySelector("#beam-play").click();
    setPlayback();
  });
  panel.querySelector(".clip-wall").addEventListener("click", (event) => {
    const link = event.target.closest(".expand-clip");
    if (
      !link ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const figure = link.closest("figure");
    if (!figure.requestFullscreen) return;
    event.preventDefault();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else
      figure.requestFullscreen().catch(() => {
        location.href = link.href;
      });
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    setPlayback();
  }).observe(panel);
  reduce.addEventListener("change", () => {
    wantsPlayback = !reduce.matches;
    setPlayback();
  });
  document.addEventListener("visibilitychange", setPlayback);
  modes.hidden = false;
  panel.hidden = false;
  fixed.hidden = true;
})();
