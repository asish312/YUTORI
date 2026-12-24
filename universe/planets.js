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
    for (let i = 0, k = 0; i < normals.length; i += 5, k += 4) {
      if (!data[k + 3]) continue;
      const z = normals[i + 2],
        light = lx * normals[i] + ly * normals[i + 1] + z * (0.44 - 0.2 * depth);
      const day = ease((light + 0.14) / 1.12);
      const gain = 0.065 + 1.08 * pow(day, 0.78);
      const limb = pow(1 - z, 2.8) * (0.04 + 0.96 * day) * 62;
      const u = normals[i + 3] + shift,
        base = Math.floor(u);
      const a = (normals[i + 4] + (base & 511)) * 4,
        b = (normals[i + 4] + ((base + 1) & 511)) * 4;
      for (let j = 0; j < 3; j++)
        data[k + j] = (map[a + j] + (u - base) * (map[b + j] - map[a + j])) * gain + limb;
      data[k + 3] = clamp(z * size * 0.45, 0, 1) * 255;
    }
    ctx.putImageData(frame, 0, 0);
  };
}

function discoveryPlanets(container, fact) {
  const globes = [];
  const buttons = discoveries.map(([name, note, , color], i) => {
    const button = document.createElement('button');
    button.title = name;
    button.setAttribute('aria-label', name + ' · Space fact');
    button.onclick = () =>
      fact(name, note, 'https://science.nasa.gov/' + name.toLowerCase() + '/facts/');
    const globe = buffer([96, 128, 128, 192, 144, 144][i]);
    globes.push(rotatingWorld(globe, i, color));
    const caption = document.createElement('span');
    caption.textContent = name;
    button.append(globe, caption);
    container.append(button);
    return button;
  });
  // Keep touch targets clear of moving worlds, labels, the Moon and controls.
  const offsets = discoveries.map(() => 0);
  const lastPositions = [];
  return (w, h, model, labels, spin, time) => {
    const occupied = [
      ...model.bodies.map((p, i) => ({ ...p, r: Math.max(23, p.r * (i === 2 ? 2.2 : 1)) })),
      { ...model.moon, r: 20 }
    ];
    const positions = [];
    buttons.forEach((button, i) => {
      const [, , size, , orbit, phase] = discoveries[i];
      const hit = Math.max(22, model.u * size * 1.09);
      const theta = phase + spin - (time * 0.012) / orbit;
      let x, y;
      for (let k = 0; k < 80; k++) {
        const a = theta + offsets[i] + (k * TAU) / 80;
        x = w * (0.5 + orbit * 0.46 * cos(a));
        y = h * (0.5 + orbit * 0.435 * sin(a));
        if (x < hit || x > w - hit || y < hit + 52 || y > h - hit - 48) continue;
        if (occupied.some((p) => Math.hypot(x - p.x, y - p.y) < hit + p.r + 5)) continue;
        if (labels.some((p) => Math.abs(x - p.x) < p.w / 2 + hit && Math.abs(y - p.y) < hit + 24))
          continue;
        offsets[i] = (offsets[i] + (k * TAU) / 80) % TAU;
        break;
      }
      // Ease across a crowded conjunction instead of teleporting to a new slot.
      const old = lastPositions[i];
      let opacity = 1;
      if (old && old.w === w && old.h === h && old.spin === spin && time > old.time) {
        const distance = Math.hypot(x - old.x, y - old.y);
        if (distance > 3) {
          const f = 1 - Math.exp(-(time - old.time) * 6);
          x = old.x + (x - old.x) * f;
          y = old.y + (y - old.y) * f;
        }
      }
      lastPositions[i] = { x, y, time, spin, w, h };
      const depth = (y / h - 0.5) * 2.2;
      const r = Math.max(7, model.u * size) * (1 + 0.075 * depth);
      if (occupied.some((p) => Math.hypot(x - p.x, y - p.y) < r + p.r - 1)) opacity = 0.12;
      const angle = Math.atan2(y - h / 2, x - w / 2);
      globes[i](time, angle, depth);
      positions.push({ button, x, y, r, depth });
      occupied.push({ x, y, r: hit });
      button.style.cssText =
        'left:' + x + 'px;top:' + y + 'px;--d:' + 2 * r + 'px;opacity:' + opacity;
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
