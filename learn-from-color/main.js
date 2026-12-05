"use strict";

const motion = document.querySelector("#motion");
const motionToggle = document.querySelector("#motion-toggle");
const filmDialog = document.querySelector("#film-dialog");
const fullFilm = document.querySelector("#full-film");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let wantsMotion = !reducedMotion.matches && !navigator.connection?.saveData;
let onScreen = true;
let pickerOpen = false;

function syncMotion() {
  if (
    wantsMotion &&
    onScreen &&
    !document.hidden &&
    !filmDialog.open &&
    !pickerOpen
  ) {
    motion.play().catch(() => {});
  } else {
    motion.pause();
  }
}
function showPlaybackState() {
  const playing = !motion.paused;
  const label = (playing ? "Pause" : "Play") + " scan animation";
  motionToggle.setAttribute("aria-label", label);
  motionToggle.title = label;
  motionToggle.classList.toggle("playing", playing);
}
motion.controls = false;
motionToggle.hidden = false;
motionToggle.addEventListener("click", () => {
  wantsMotion = motion.paused;
  syncMotion();
});
motion.addEventListener("play", showPlaybackState);
motion.addEventListener("pause", showPlaybackState);
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  syncMotion();
}).observe(motion);
document.addEventListener("visibilitychange", syncMotion);
reducedMotion.addEventListener("change", () => {
  wantsMotion = !reducedMotion.matches;
  syncMotion();
});

document.querySelector("#open-film").addEventListener("click", (event) => {
  if (
    !filmDialog.showModal ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  motion.pause();
  filmDialog.showModal();
  fullFilm.play().catch(() => {});
});
document
  .querySelector("#close-film")
  .addEventListener("click", () => filmDialog.close());
filmDialog.addEventListener("click", (event) => {
  if (event.target !== filmDialog) return;
  const bounds = filmDialog.getBoundingClientRect();
  if (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  )
    filmDialog.close();
});
filmDialog.addEventListener("cancel", () => fullFilm.pause());
filmDialog.addEventListener("close", () => {
  fullFilm.pause();
  syncMotion();
});

// Selecting an appearance holds the film at an unmixed frame of that modality.
const phaseControls = document.querySelector(".phase-choices");
const phaseButtons = [...phaseControls.querySelectorAll("button")];
const picker = document.getElementById("header-picker");
const pickerTrigger = document.getElementById("choose-scene");
const choices = document.getElementById("scene-options");
const sceneButtons = [...choices.querySelectorAll("button")];
const sceneCredit = document.getElementById("scene-credit");
const sceneName = document.getElementById("scene-name");
const sceneThumb = document.getElementById("scene-thumb");
const secondsPerScene = 16;
const phaseCues = { color: 1.0, reflectivity: 5.7, prediction: 11.0 };
let currentScene = -1;

function showPhase() {
  const sceneIndex = Math.min(
    sceneButtons.length - 1,
    Math.floor(motion.currentTime / secondsPerScene),
  );
  if (currentScene !== sceneIndex) {
    currentScene = sceneIndex;
    const option = sceneButtons[sceneIndex];
    const title = option.querySelector("strong").textContent;
    sceneName.textContent = title;
    sceneThumb.src = option.querySelector("img").src;
    sceneCredit.textContent = "256 beams · Frame " + option.dataset.frame;
    pickerTrigger.setAttribute(
      "aria-label",
      "Choose header scene, current scene " + title,
    );
    for (const button of sceneButtons)
      button.setAttribute("aria-pressed", button === option);
  }
  const time = motion.currentTime - sceneIndex * secondsPerScene;
  let phase = "";
  if (time <= 2.65 || time >= 15.55) phase = "color";
  else if (time >= 4.6 && time <= 6.8) phase = "reflectivity";
  else if (time >= 9.0 && time <= 13.25) phase = "prediction";
  for (const button of phaseButtons)
    button.setAttribute("aria-pressed", button.dataset.phase === phase);
}
phaseControls.hidden = false;
phaseControls.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  wantsMotion = false;
  motion.pause();
  motion.currentTime =
    Math.max(0, currentScene) * secondsPerScene +
    phaseCues[button.dataset.phase];
  showPhase();
});
function togglePicker(open, returnFocus = false) {
  pickerOpen = open;
  choices.hidden = !open;
  pickerTrigger.setAttribute("aria-expanded", open);
  if (open)
    sceneButtons[Math.max(currentScene, 0)].focus({ preventScroll: true });
  else if (returnFocus) pickerTrigger.focus({ preventScroll: true });
  syncMotion();
}
pickerTrigger.hidden = false;
pickerTrigger.addEventListener("click", () => togglePicker(!pickerOpen));
choices.addEventListener("click", (event) => {
  const option = event.target.closest("button");
  if (!option) return;
  motion.currentTime = sceneButtons.indexOf(option) * secondsPerScene + 0.02;
  showPhase();
  togglePicker(false, true);
});
picker.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && pickerOpen) {
    event.preventDefault();
    togglePicker(false, true);
    return;
  }
  const direction = ["ArrowDown", "ArrowRight"].includes(event.key)
    ? 1
    : ["ArrowUp", "ArrowLeft"].includes(event.key)
      ? -1
      : 0;
  if (!direction && !["Home", "End"].includes(event.key)) return;
  event.preventDefault();
  if (!pickerOpen) {
    togglePicker(true);
    return;
  }
  const index = sceneButtons.indexOf(document.activeElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? sceneButtons.length - 1
        : (index + direction + sceneButtons.length) % sceneButtons.length;
  sceneButtons[next].focus();
});
document.addEventListener("pointerdown", (event) => {
  if (pickerOpen && !picker.contains(event.target)) togglePicker(false);
});
picker.addEventListener("focusout", (event) => {
  if (
    pickerOpen &&
    event.relatedTarget &&
    !picker.contains(event.relatedTarget)
  )
    togglePicker(false);
});
showPhase();
motion.addEventListener("timeupdate", showPhase);
motion.addEventListener("seeked", showPhase);
