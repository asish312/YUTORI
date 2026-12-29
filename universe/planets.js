// The six discovery planets are illustrative. The three larger bodies are app destinations.
const discoveries = [
  ['Mercury', 'One solar day on Mercury lasts 176 Earth days.', 0.015, '#b6a69a', 0.38, 3.65],
  [
    'Venus',
    'Venus turns so slowly that a rotation takes longer than a year there.',
    0.023,
    '#ffca82',
    0.46,
    5.3
  ],
  ['Mars', 'Sunsets on Mars can appear blue near the Sun.', 0.021, '#dc7751', 0.59, 2.02],
  [
    'Jupiter',
    'Jupiter spins once in about 10 hours, the shortest day of any planet.',
    0.053,
    '#e6b992',
    0.73,
    0.73
  ],
  [
    'Uranus',
    'Uranus spins on its side, with an axial tilt of about 98 degrees.',
    0.032,
    '#96e8ee',
    0.87,
    4.03
  ],
  ['Neptune', 'Winds on Neptune can exceed 2,000 kilometres per hour.', 0.03, '#548bff', 0.95, 2.67]
];

// Sphere projection for the six smaller worlds. Cache surface coordinates
// and normals once, then turn the texture beneath the sunlit hemisphere.
function rotatingWorld(globe, index, colour) {
  const ctx = globe.getContext('2d');
  const axis = [0.01, 0.046, 0.44, 0.054, 1.71, 0.49][index];
  const rate = [0.007, -0.006, 0.017, 0.031, -0.019, 0.023][index];
  let normals,
    map,
    frame,
    previous = -1,
    previousLight = -10;
  const size = globe.width,
    width = 512;
  function prepare() {
    const tex = buffer(width, width / 2);
    const c = tex.getContext('2d');
    const image = root.querySelector('#universe-' + discoveries[index][0].toLowerCase());
    c.fillStyle = colour;
    c.fillRect(0, 0, tex.width, tex.height);
    if (image?.naturalWidth) c.drawImage(image, 0, 0, tex.width, tex.height);
    map = c.getImageData(0, 0, width, width / 2).data;
    frame = ctx.createImageData(size, size);
    normals = new Float32Array(size * size * 5);
    for (let k = 0; k < size * size; k++) {
      const x = (2 * ((k % size) + 0.5)) / size - 1;
      const y = (2 * (Math.floor(k / size) + 0.5)) / size - 1;
      const z = sqrt(1 - x * x - y * y);
      if (!Number.isFinite(z)) continue;
      const u = x * cos(axis) + y * sin(axis),
        v = y * cos(axis) - x * sin(axis);
      const i = 5 * k;
      normals[i] = x;
      normals[i + 1] = y;
      normals[i + 2] = z;
      normals[i + 3] = (Math.atan2(u, z) / TAU + 0.5) * width;
      normals[i + 4] =
        Math.min(
          width / 2 - 1,
          Math.floor(((Math.asin(clamp(v, -1, 1)) / Math.PI + 0.5) * width) / 2)
        ) * width;
      frame.data[k * 4 + 3] = 255;
    }
  }
  return (t, angle, depth) => {
    if (Math.abs(t - previous) < 0.06 && Math.abs(angle - previousLight) < 0.015) return;
    previous = t;
    previousLight = angle;
    if (!map) prepare();
    const lx = -cos(angle) * 0.87,
      ly = -sin(angle) * 0.87;
    const shift = t * rate * width;
    const data = frame.data;
    // Physically accurate per-planet atmospheric limb scattering (Mercury is airless).
    const atmo = [
      [0, 0, 0, 0], // Mercury (no atmosphere)
      [245, 224, 184, 34], // Venus (thick pale cream cloud haze)
      [212, 134, 96, 22], // Mars (thin dusty butterscotch/amber rim)
      [226, 200, 170, 12], // Jupiter (subtle warm limb scatter)
      [158, 226, 232, 34], // Uranus (pale cyan methane haze)
      [96, 152, 255, 42] // Neptune (deep azure Rayleigh rim)
    ][index];
    for (let i = 0, k = 0; i < normals.length; i += 5, k += 4) {
      if (!data[k + 3]) continue;
      const z = normals[i + 2],
        light = lx * normals[i] + ly * normals[i + 1] + z * (0.42 - 0.2 * depth);
      const day = ease((light + 0.08) / 1.06);
      const gain = 0.025 + 1.06 * pow(day, 0.72);
      const limb = pow(1 - z, 3.2) * (0.03 + 0.97 * day);
      const u = normals[i + 3] + shift,
        base = Math.floor(u);
      const a = (normals[i + 4] + (base & 511)) * 4,
        b = (normals[i + 4] + ((base + 1) & 511)) * 4;
      for (let j = 0; j < 3; j++)
        data[k + j] =
          (map[a + j] + (u - base) * (map[b + j] - map[a + j])) * gain + limb * atmo[j] * (atmo[3] / 255);
      data[k + 3] = clamp(z * size * 0.45, 0, 1) * 255;
    }
    ctx.putImageData(frame, 0, 0);
  };
}

function discoveryPlanets(container, fact) {
  const globes = [];
  const buttons = discoveries.map(([name, note]) => {
    const button = document.createElement('button');
    button.title = name;
    button.setAttribute('aria-label', name + ' · Space fact');
    button.onclick = () =>
      fact(name, note, 'https://science.nasa.gov/' + name.toLowerCase() + '/facts/');
    const globe = buffer(1);
    const caption = document.createElement('span');
    caption.textContent = name;
    button.append(globe, caption);
    container.append(button);
    return button;
  });
  // Change the opening angle in portrait so Mars starts clear of Earth and the Moon.
  return (w, h, model, labels, spin, time) => {
    const occupied = [
      ...model.bodies.map((p, i) => ({ ...p, r: Math.max(20, p.r * (i === 2 ? 1.85 : 1)) })),
      { ...model.moon, r: 16 }
    ];
    const positions = [];
    buttons.forEach((button, i) => {
      const [, , size, color, orbit, phase] = discoveries[i];
      const offset = i === 2 && h > w * 1.08 ? 0.81 : 0;
      const theta = phase + offset + spin - (time * 0.012) / orbit;
      const x = w * (0.5 + orbit * 0.46 * cos(theta));
      const y = h * (0.5 + orbit * 0.435 * sin(theta));
      const depth = (y / h - 0.5) * 2.2;
      const r = Math.max(7, model.u * size) * (1 + 0.14 * depth);
      // Softly dim only while passing behind a larger foreground world instead of jumping away.
      let opacity = 0.92 + 0.08 * depth;
      for (const p of occupied) {
        const d = Math.hypot(x - p.x, y - p.y);
        const edge = r + p.r;
        if (d < edge + 8) {
          const clear = clamp((d - p.r * 0.72) / (r + p.r * 0.28 + 8), 0, 1);
          opacity = Math.min(opacity, 0.07 + 0.93 * clear * clear);
        }
      }
      const angle = Math.atan2(y - h / 2, x - w / 2);
      // Quantize backing sizes independently of animated depth to avoid reallocating in orbit.
      const pixels = 2.5 * size * model.u * Math.min(2, devicePixelRatio || 1);
      const resolution = Math.min([96, 128, 128, 192, 144, 144][i], Math.max(48, Math.ceil(pixels / 16) * 16));
      const canvas = button.firstElementChild;
      if (canvas.width !== resolution) {
        canvas.width = canvas.height = resolution;
        globes[i] = rotatingWorld(canvas, i, color);
      }
      globes[i](time, angle, depth);
      positions.push({ button, x, y, r, depth });
      button.style.cssText =
        'left:' + x.toFixed(2) + 'px;top:' + y.toFixed(2) + 'px;--d:' + (2 * r).toFixed(2) + 'px;opacity:' + opacity.toFixed(3);
    });
    const captions = labels.map((p) => ({ ...p, h: 46 }));
    for (const { button, x, y, r } of positions) {
      const top = y - r - 13,
        bottom = y + r + 13;
      const free = (v) =>
        x >= 31 &&
        x < w - 31 &&
        v > 76 &&
        v < h - 70 &&
        !captions.some(
          (b) => Math.abs(x - b.x) < b.w / 2 + 31 && Math.abs(v - b.y) < b.h / 2 + 8
        ) &&
        !occupied.some(
          (b) =>
            (b.x !== x || b.y !== y) && Math.abs(x - b.x) < b.r + 31 && Math.abs(v - b.y) < b.r + 8
        );
      const above = button.hasAttribute('data-above') ? free(top) : !free(bottom) && free(top);
      const visible = above || free(bottom);
      button.toggleAttribute('data-above', above);
      button.toggleAttribute('data-crowded', !visible);
      if (visible) captions.push({ x, y: above ? top : bottom, w: 62, h: 16 });
    }
    return positions;
  };
}
