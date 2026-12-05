"use strict";

// Coordinates are little-endian int16 centimeters. The final byte is a mask bitset or a class ID.
function createPointLoader(folder, registry, hasReflectivity) {
  const stride = hasReflectivity ? 8 : 7;
  const loaded = new Map();
  function readBytes(encoded) {
    const raw = atob(encoded);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  function decode(entry) {
    const bytes = readBytes(typeof entry === "string" ? entry : entry.points);
    if (!bytes.length || bytes.length % stride) throw new Error("Invalid scan");
    const view = new DataView(bytes.buffer);
    const count = bytes.length / stride;
    const original = entry.xyz
      ? new DataView(readBytes(entry.xyz).buffer)
      : null;
    if (original && original.byteLength !== 12 * count)
      throw new Error("Invalid calibrated coordinates");
    const classIds = entry.classes ? readBytes(entry.classes) : null;
    if (classIds && classIds.length !== count)
      throw new Error("Invalid class registration");
    const rgb = typeof entry === "object" ? atob(entry.rgb) : null;
    if (rgb !== null && rgb.length !== count * 3)
      throw new Error("Invalid color registration");
    const recordedColors = rgb === null ? null : new Uint32Array(count);
    const xyz = new Float32Array(count * 3);
    const reflectivity = hasReflectivity ? new Uint8Array(count) : null;
    const codes = new Uint8Array(count);
    const histogram = new Uint32Array(256);
    for (let i = 0; i < count; i++) {
      const p = i * stride;
      for (let axis = 0; axis < 3; axis++)
        xyz[i * 3 + axis] = original
          ? original.getFloat32((i * 3 + axis) * 4, true)
          : view.getInt16(p + axis * 2, true) / 100;
      if (reflectivity) reflectivity[i] = view.getUint8(p + 6);
      codes[i] = view.getUint8(p + stride - 1);
      histogram[codes[i]]++;
      if (recordedColors) {
        const c = i * 3;
        recordedColors[i] =
          (255 << 24) |
          (rgb.charCodeAt(c + 2) << 16) |
          (rgb.charCodeAt(c + 1) << 8) |
          rgb.charCodeAt(c);
      }
    }
    return {
      xyz,
      reflectivity,
      codes,
      classIds,
      histogram,
      count,
      recordedColors,
      imageLabels: entry.imageLabels ? readBytes(entry.imageLabels) : null,
      colors: new Uint32Array(count),
    };
  }

  function loadScene(id) {
    if (loaded.has(id)) return loaded.get(id);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = folder + "/" + id + ".js";
      script.onload = () => {
        try {
          resolve(decode(registry[id]));
        } catch (error) {
          reject(error);
        }
        delete registry[id];
        script.remove();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("The scan file could not be loaded."));
      };
      document.head.append(script);
    }).catch((error) => {
      loaded.delete(id);
      throw error;
    });
    loaded.set(id, promise);
    return promise;
  }

  return loadScene;
}

function createCloudView(canvas, controls, scaleBar) {
  const context = canvas.getContext("2d");
  const camera = { yaw: 0, pitch: 0, zoom: 1 };
  const limits = (n, min, max) => Math.min(max, Math.max(min, n));
  let scene = null,
    framing = null,
    cloud = null,
    pendingFrame = 0;
  let pixels, frame, depths;
  function schedule() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(draw);
  }

  function draw() {
    pendingFrame = 0;
    if (!context || !cloud || !canvas.clientWidth || !canvas.clientHeight)
      return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * ratio),
      h = Math.round(canvas.clientHeight * ratio);
    if (!frame || frame.width !== w || frame.height !== h) {
      canvas.width = w;
      canvas.height = h;
      frame = context.createImageData(w, h);
      pixels = new Uint32Array(frame.data.buffer);
      depths = new Float32Array(w * h);
    }
    pixels.fill(0);
    depths.fill(Infinity);
    const [cx, cy, cz] = framing.center;
    const scale =
      Math.min(w / framing.span, h / (framing.span * 0.5)) * camera.zoom;
    const co = Math.cos(camera.yaw),
      si = Math.sin(camera.yaw);
    const up = Math.sin(camera.pitch),
      forward = Math.cos(camera.pitch);
    const ox = w * 0.5,
      oy = h * 0.53;
    const dot = Math.max(
      1,
      Math.min(3, Math.round(ratio * (camera.zoom > 1.7 ? 2.4 : 1.6))),
    );
    const source = cloud.xyz;
    const distance = framing.cameraDistance;
    for (let i = 0, p = 0; i < cloud.count; i++, p += 3) {
      if (!cloud.colors[i]) continue;
      const x = source[p] - cx,
        y = source[p + 1] - cy,
        z = source[p + 2] - cz;
      const away = -x * si + y * co;
      const depth = away * forward - z * up;
      // Indoor views start inside the room. Reject returns behind the pinhole.
      if (distance && depth + distance < 0.08) continue;
      const pixelsPerMetre = distance
        ? (scale * distance) / (depth + distance)
        : scale;
      const sx = Math.floor(ox + (x * co + y * si) * pixelsPerMetre);
      const sy = Math.floor(oy - (away * up + z * forward) * pixelsPerMetre);
      if (sx < 0 || sx >= w - dot || sy < 0 || sy >= h - dot) continue;
      for (let row = 0; row < dot; row++) {
        const start = (sy + row) * w + sx;
        for (let j = start; j < start + dot; j++) {
          if (depth < depths[j]) {
            depths[j] = depth;
            pixels[j] = cloud.colors[i];
          }
        }
      }
    }
    context.putImageData(frame, 0, 0);
    let metres = framing.scaleBar;
    while ((metres * scale) / ratio < 32) metres *= 2;
    while ((metres * scale) / ratio > 90) metres /= 2;
    scaleBar.style.width = (metres * scale) / ratio + "px";
    scaleBar.textContent = metres + " m";
  }

  function aim(view) {
    if (!view) return;
    framing = view;
    camera.yaw = view.yaw;
    camera.pitch = view.pitch;
    camera.zoom = 1;
    scaleBar.title = view.cameraDistance
      ? "Scale at the center of rotation"
      : "Scan scale";
    schedule();
  }
  function zoom(by) {
    camera.zoom = limits(camera.zoom * by, 0.45, 4);
    schedule();
  }
  function orbit(dx, dy) {
    camera.yaw += dx * 0.007;
    camera.pitch = limits(
      camera.pitch + dy * 0.006,
      framing?.cameraDistance ? -1.35 : -0.28,
      1.42,
    );
    schedule();
  }

  const pointers = new Map();
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.classList.add("dragging");
  });
  canvas.addEventListener("pointermove", (event) => {
    const old = pointers.get(event.pointerId);
    if (!old) return;
    const previousDistance = pointers.size === 2 ? distance() : 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1)
      orbit(event.clientX - old.x, event.clientY - old.y);
    else if (previousDistance > 1) zoom(distance() / previousDistance);
  });
  canvas.addEventListener("lostpointercapture", (event) => {
    pointers.delete(event.pointerId);
    if (!pointers.size) canvas.classList.remove("dragging");
  });
  canvas.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "ArrowLeft":
        orbit(-12, 0);
        break;
      case "ArrowRight":
        orbit(12, 0);
        break;
      case "ArrowUp":
        orbit(0, 12);
        break;
      case "ArrowDown":
        orbit(0, -12);
        break;
      case "+":
      case "=":
        zoom(1.2);
        break;
      case "-":
        zoom(1 / 1.2);
        break;
      case "Home":
        aim(scene);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  controls.addEventListener("click", (event) => {
    const control = event.target.closest("button");
    if (!control) return;
    if (control.dataset.camera === "reset") aim(scene);
    else zoom(control.dataset.camera === "in" ? 1.25 : 0.8);
  });
  new ResizeObserver(schedule).observe(canvas);
  return {
    available: Boolean(context),
    showScene(next) {
      scene = next;
      cloud = null;
      if (context) context.clearRect(0, 0, canvas.width, canvas.height);
      aim(scene);
    },
    focusOn(detail) {
      aim({ ...scene, ...detail });
    },
    showPoints(points) {
      cloud = points;
      schedule();
    },
  };
}
