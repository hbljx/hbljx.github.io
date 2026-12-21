// Land coverage in an equirectangular projection. The canvas never contains page text.
const W = 1024, H = W / 2, tau = Math.PI * 2;
const locations = [
  ['纽约', 'America/New_York', -74.01, 40.71],
  ['圣保罗', 'America/Sao_Paulo', -46.63, -23.55],
  ['北京', 'Asia/Shanghai', 116.41, 39.90],
  ['悉尼', 'Australia/Sydney', 151.21, -33.87],
];
const radians = degrees => degrees * Math.PI / 180;
const delta = (a, b) => ((a - b) % 360 + 540) % 360 - 180;

function buffer(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

async function readLand() {
  const image = new Image();
  image.src = 'assets/ui/business/land.webp';
  await image.decode();
  const source = buffer(W, H);
  source.drawImage(image, 0, 0, W, H);
  const pixels = source.getImageData(0, 0, W, H).data;
  const land = new Uint8Array(W * H);
  for (let i = 0; i < land.length; i++) land[i] = pixels[i * 4];
  return land;
}

function globeTexture(land) {
  const texture = new Uint8ClampedArray(W * H);
  // Fine graticule, softly illuminated coasts and a stipple over land.
  const grid = x => Math.max(0, 1 - Math.abs(24 * x / W - Math.round(24 * x / W)) * 38);
  for (let i = W; i < land.length - W; i++) {
    const x = i % W, y = Math.floor(i / W);
    const coast = Math.abs(land[i - 1] - land[i + 1]) + Math.abs(land[i - W] - land[i + W]);
    const dot = !(x % 4 || y % 4) ? .42 : 0;
    texture[i] = (.36 + dot) * land[i] + .42 * coast + 70 * Math.max(grid(x), grid(y));
  }
  return texture;
}

// Inverse orthographic projection. Cache normals, lighting and texture coordinates
// on resize so turning the globe only shifts the longitude of each sample.
function sphere(texture, size) {
  const surface = buffer(size, size);
  const frame = surface.createImageData(size, size);
  const coords = new Float32Array(size * size);
  const lighting = new Float32Array(size * size);
  const rim = new Float32Array(size * size);
  const tilt = radians(12);
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const elevation = radians(13);
  const ce = Math.cos(elevation), se = Math.sin(elevation);
  for (let i = 0; i < coords.length; i++) {
    const x = ((i % size) + .5) * 2 / size - 1;
    const y = (Math.floor(i / size) + .5) * 2 / size - 1;
    const z2 = 1 - x * x - y * y;
    if (z2 < 0) continue;
    const z = Math.sqrt(z2), up = -y * c - x * s;
    const lon = Math.atan2(x * c - y * s, z * ce - up * se);
    const lat = Math.asin(up * ce + z * se);
    coords[i] = Math.floor((.25 - lat / tau) * W) * W + (.5 + lon / tau) * W;
    lighting[i] = Math.max(0, .45 * z - .52 * x - .72 * y);
    rim[i] = (1 - z) ** 3;
    frame.data[i * 4 + 3] = Math.min(255, 255 * z2 * size / 4);
  }
  let previous;
  return longitude => {
    const offset = longitude * W / 360;
    if (offset === previous) return surface.canvas;
    previous = offset;
    const data = frame.data;
    for (let i = 0, p = 0; i < coords.length; i++, p += 4) {
      if (!data[p + 3]) continue;
      const uv = coords[i], row = uv & ~(W - 1);
      const u = uv - row + offset + W;
      const x = Math.floor(u), f = u - x;
      const land = texture[row + (x & (W - 1))] * (1 - f) + texture[row + ((x + 1) & (W - 1))] * f;
      const light = lighting[i], edge = rim[i];
      const ink = land * (.56 + .44 * light);
      data[p] = 2 + 10 * light + ink * .47 + edge * 40;
      data[p + 1] = 23 + 75 * light + ink * .91 + edge * 123;
      data[p + 2] = 74 + 115 * light + ink * .71 + edge * 236;
    }
    surface.putImageData(frame, 0, 0);
    return surface.canvas;
  };
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx, x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0, 106, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// The wide backdrop and its city markers share the same geographic projection.
function backdrop(ctx, land, w, h, r) {
  const cx = w / 2, cy = h / 2;
  const step = Math.max(3.6, Math.min(w / 246, 6));
  const mapWidth = w * .83, mapHeight = h * 1.13;
  const xOf = lon => cx + mapWidth * (lon - 30) / 360;
  const yOf = lat => cy - mapHeight * lat / 180;
  ctx.fillStyle = '#021335';
  ctx.fillRect(0, 0, w, h);
  glow(ctx, cx, cy, r * 2.5, '#003a8bc4');
  for (let y = 0; y < h; y += step) {
    const v = Math.floor((.5 + (y - cy) / mapHeight) * H);
    for (let x = 0; x < w; x += step) {
      const u = Math.floor(((x - cx) / mapWidth + .5 + 30 / 360) * W);
      if (u < 0 || u >= W || land[v * W + u] < 96) continue;
      const fadeX = Math.min(1, (1 - Math.abs(x - cx) / cx) * 2.1);
      const fadeY = Math.min(1, (1 - Math.abs(y - cy) / cy) * 3);
      ctx.globalAlpha = .39 * fadeX * fadeY;
      dot(ctx, x, y, step * .193, '#108be8');
    }
  }
  return locations.map(([, , lon, lat]) => {
    const side = Math.sign(lon);
    // Narrow layouts move labels to clear the globe and preserve touch targets.
    const x = w < 800 ? cx + side * w * .365 : xOf(lon);
    const y = w < 800 ? h * (lat > 0 ? .2 : .8) : yOf(lat);
    const bend = Math.sign(y - cy) * h * .18;
    return { x, y, mx: (cx + x) / 2, my: y + bend };
  });
}

// Trace the long paths to the corners, leaving a quiet band for the links.
function flightPaths(ctx, w, h, r, t) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(side, dir);
      ctx.beginPath();
      ctx.moveTo(r * .82, 0);
      ctx.bezierCurveTo(w * .23, h * .36, w * .36, h * .02, w * .54, h * .44);
      ctx.strokeStyle = '#248ed964';
      ctx.lineWidth = 1;
      ctx.stroke();
      const trail = w * .65;
      ctx.lineCap = 'round';
      ctx.lineDashOffset = -trail * ((t * .128 + side * .23 + dir * .13 + 1) % 1);
      ctx.setLineDash([.1, trail]);
      ctx.strokeStyle = '#80deff';
      ctx.shadowBlur = 7;
      ctx.shadowColor = '#00bfff';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      for (let i = 1; i <= 3; i++) {
        ctx.moveTo(side * r * .82, 0);
        ctx.bezierCurveTo(side * w * .23, dir * h * (.38 - i * .055),
          side * w * .36, dir * h * (.025 + i * .08 + Math.sin(t * .56 + i + dir) * .055),
          side * w * .54, dir * h * (.48 - i * .05));
      }
      ctx.strokeStyle = '#318ed943';
      ctx.lineWidth = .75;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function network(ctx, cities, w, h, t, highlight) {
  const cx = w / 2, cy = h / 2;
  cities.forEach(({ x, y, mx, my }, i) => {
    const active = i === highlight;
    const line = ctx.createLinearGradient(x, y, cx, cy);
    line.addColorStop(0, active ? '#83fcff' : '#3ec9ffb0');
    line.addColorStop(1, '#007aff55');
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, cx, cy);
    ctx.strokeStyle = line;
    ctx.lineWidth = active ? 1.7 : 1;
    ctx.stroke();
    const phase = (t * .32 + i * .37) % 1;
    const u = phase, v = 1 - u;
    const px = v * v * x + 2 * u * v * mx + u * u * cx;
    const py = v * v * y + 2 * u * v * my + u * u * cy;
    glow(ctx, px, py, active ? 16 : 8, '#009cffce');
    dot(ctx, px, py, active ? 2.8 : 1.65, '#b8f4ff');
    glow(ctx, x, y, active ? 32 : 15, active ? '#10d6ffcc' : '#217affca');
    ctx.beginPath();
    ctx.arc(x, y, (active ? 10 : 6) + phase * 10, 0, tau);
    ctx.globalAlpha = 1 - phase;
    ctx.strokeStyle = '#54d6ff';
    ctx.stroke();
    ctx.globalAlpha = 1;
    dot(ctx, x, y, active ? 5 : 3.6, active ? '#fff' : '#60dcff');
  });
}

function planet(ctx, globe, cx, cy, r, t, longitude, highlight, hover) {
  const angle = t * .68;
  const a = 1.46 * r, b = .29 * r;
  function orbit(front) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-.36);
    ctx.beginPath();
    ctx.ellipse(0, 0, a, b, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
    ctx.lineWidth = front ? 1.3 : 1;
    ctx.strokeStyle = front ? '#9beeff' : '#1ebeffb5';
    ctx.shadowColor = '#19d8ff';
    ctx.shadowBlur = front ? 7 : 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if ((Math.sin(angle) >= 0) === front) {
      const x = a * Math.cos(angle), y = b * Math.sin(angle);
      glow(ctx, x, y, 18, '#00d9ff');
      dot(ctx, x, y, 4.7, '#02ebff');
      dot(ctx, x, y, 2, 'white');
    }
    ctx.restore();
  }
  orbit(false);
  const halo = ctx.createRadialGradient(cx, cy, r * .96, cx, cy, r * 1.27);
  halo.addColorStop(0, hover ? '#00d5ffdc' : '#008affad');
  halo.addColorStop(.33, '#006dfe44');
  halo.addColorStop(1, '#0056ff00');
  dot(ctx, cx, cy, r * 1.27, halo);
  ctx.drawImage(globe(longitude), cx - r, cy - r, r * 2, r * 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, tau);
  ctx.clip();
  const shine = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  shine.addColorStop(0, '#c3ffff');
  shine.addColorStop(.35, '#00baff22');
  shine.addColorStop(.78, '#00123622');
  shine.addColorStop(1, '#076eff66');
  ctx.fillStyle = shine;
  ctx.fill();
  glow(ctx, cx - r * .65, cy - r * .75, r * .58, '#74f6ffb8');
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, tau);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#65d6ffbf';
  ctx.stroke();
  if (highlight >= 0) {
    const [, , lon, lat] = locations[highlight];
    const d = radians(lon - longitude), phi = radians(lat), el = radians(13);
    const depth = Math.cos(phi) * Math.cos(d);
    if (depth * Math.cos(el) + Math.sin(phi) * Math.sin(el) > 0) {
      const x = Math.sin(d) * Math.cos(phi), y = depth * Math.sin(el) - Math.sin(phi) * Math.cos(el);
      const tilt = radians(-12);
      const px = cx + r * (Math.cos(tilt) * x - Math.sin(tilt) * y);
      const py = cy + r * (Math.sin(tilt) * x + Math.cos(tilt) * y);
      glow(ctx, px, py, 15, '#0ff');
      dot(ctx, px, py, 3.2, '#fff');
    }
  }
  orbit(true);
}

export async function mountGlobe(footer) {
  const sky = footer.querySelector('.biz-sky');
  const canvas = sky.querySelector('canvas');
  const land = await readLand();
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const texture = globeTexture(land);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let w, h, r, scale, globe, stars, background, routes;
  let frame = 0, previous = 0, elapsed = .28, visible = false;
  let longitude = 119, drag, velocity = 0, hovered = -1, selected = -1;
  let pointer = null, paused = reduced.matches;
  const earth = document.createElement('button');
  earth.type = 'button';
  earth.className = 'biz-earth';
  sky.append(earth);
  function playback() {
    const label = paused || selected >= 0 ? '恢复地球自转' : '暂停地球自转';
    earth.setAttribute('aria-label', label);
    earth.title = label + '，左右拖动旋转地球';
  }
  playback();
  const buttons = locations.map(([name, zone, lon], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'biz-city';
    button.dataset.side = lon > 0 ? 'east' : 'west';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span>${name} <time></time></span>`;
    const clock = new Intl.DateTimeFormat('zh-CN', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const time = button.querySelector('time');
    function updateTime() {
      time.textContent = clock.format(new Date());
      button.setAttribute('aria-label', `${name}，当地时间 ${time.textContent}，定位到地球`);
    }
    updateTime();
    button.addEventListener('pointerenter', () => { hovered = i; updateTime(); wake(); });
    button.addEventListener('focus', () => { hovered = i; updateTime(); wake(); });
    button.addEventListener('pointerleave', () => { hovered = -1; wake(); });
    button.addEventListener('blur', () => { hovered = -1; wake(); });
    button.addEventListener('click', () => {
      selectCity(selected === i ? -1 : i);
      updateTime();
    });
    sky.append(button);
    return { button, updateTime };
  });
  function selectCity(i) {
    selected = i;
    velocity = 0;
    buttons.forEach(({ button }, j) => button.setAttribute('aria-pressed', String(j === i)));
    playback();
    wake();
  }

  function resize() {
    w = sky.clientWidth;
    h = sky.clientHeight;
    if (!w || !h) return;
    scale = Math.min(window.devicePixelRatio || 1, 2);
    r = Math.min(h * .39, w * .207);
    const back = buffer(Math.round(w * scale), Math.round(h * scale));
    back.scale(scale, scale);
    background = back.canvas;
    routes = backdrop(back, land, w, h, r);
    globe = sphere(texture, Math.min(480, Math.ceil(r * Math.max(scale, 1.5) * 2)));
    sky.style.setProperty('--diameter', r * 2 + 'px');
    buttons.forEach(({ button }, i) => {
      button.style.left = routes[i].x + 'px';
      button.style.top = routes[i].y + 'px';
    });
    stars = Array.from({ length: Math.floor(w * h / 2900) }, () => ({
      x: Math.random() * w, y: Math.random() * h, phase: Math.random() * tau,
    }));
    // Replacing the backing buffer clears it. Paint at the new size before
    // the next composite, and keep the previous frame while off screen.
    if (visible && !document.hidden) {
      cancelAnimationFrame(frame);
      previous = 0;
      draw(performance.now());
    }
  }

  function wake() {
    if (visible && !document.hidden && w && h && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || !w || !h) return;
    const dt = previous ? Math.min(.06, (now - previous) / 1000) : 0;
    const animate = !reduced.matches && !paused;
    if (!paused && dt && dt < 1 / 34 && !drag) return wake();
    previous = now;
    if (animate) elapsed += dt;
    const pointed = pointer && Math.hypot(pointer.x - w / 2, pointer.y - h / 2) < r;
    let settling = false;
    if (!drag) {
      if (selected >= 0) {
        const remaining = delta(locations[selected][2], longitude);
        settling = !reduced.matches && Math.abs(remaining) > .1;
        longitude += settling ? remaining * (1 - Math.exp(-dt * 5)) : remaining;
      } else if (!paused) {
        longitude += dt * ((pointed ? 1 : 3.2) + velocity);
        velocity *= Math.exp(-dt * 3.6);
      }
    }
    if (canvas.width !== background.width || canvas.height !== background.height) {
      canvas.width = background.width;
      canvas.height = background.height;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(background, 0, 0);
    ctx.scale(scale, scale);
    if (pointer) glow(ctx, pointer.x, pointer.y, Math.min(160, w * .22), '#147fff43');
    for (const star of stars) {
      const near = pointer ? Math.max(0, 1 - Math.hypot(pointer.x - star.x, pointer.y - star.y) / 105) : 0;
      ctx.globalAlpha = .34 + .19 * Math.sin(elapsed * 1.4 + star.phase) + near * .43;
      dot(ctx, star.x, star.y, .48 + star.phase * .11 + near * 1.2, '#8fd8ff');
      if (near) {
        ctx.strokeStyle = 'rgba(102,210,255,' + near * .7 + ')';
        ctx.lineWidth = .8;
        ctx.beginPath();
        ctx.moveTo(pointer.x, pointer.y);
        ctx.lineTo(star.x, star.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    flightPaths(ctx, w, h, r, elapsed);
    network(ctx, routes, w, h, elapsed, hovered >= 0 ? hovered : selected);
    planet(ctx, globe, w / 2, h / 2, r, elapsed, longitude, selected, pointed);
    if (!canvas.hasAttribute('data-ready')) canvas.setAttribute('data-ready', '');
    if (animate || settling || (!paused && selected < 0)) wake();
  }

  // Pointer capture keeps a drag stable across city buttons. Vertical swipes stay native.
  footer.addEventListener('pointermove', event => {
    const bounds = sky.getBoundingClientRect();
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    wake();
  });
  footer.addEventListener('pointerleave', () => { pointer = null; wake(); });
  let moved = false;
  earth.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    drag = { start: event.clientX, x: event.clientX, t: event.timeStamp };
    earth.setPointerCapture(event.pointerId);
  });
  earth.addEventListener('pointermove', event => {
    if (!drag || !event.isPrimary) return;
    if (!moved && Math.abs(event.clientX - drag.start) < 4) return;
    if (!moved) selectCity(-1);
    moved = true;
    const dx = (drag.x - event.clientX) * 70 / r;
    longitude += dx;
    velocity = Math.min(240, Math.max(-240, 1000 * dx / Math.max(8, event.timeStamp - drag.t)));
    drag.x = event.clientX;
    drag.t = event.timeStamp;
    wake();
  });
  earth.addEventListener('lostpointercapture', event => {
    if (paused || reduced.matches || (drag && event.timeStamp - drag.t > 80)) velocity = 0;
    drag = null;
    wake();
  });
  earth.addEventListener('pointercancel', () => {
    drag = null;
    velocity = 0;
    wake();
  });
  earth.addEventListener('click', event => {
    if (moved && event.detail) return;
    paused = selected < 0 && !paused;
    selectCity(-1);
  });
  earth.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selectCity(-1);
    longitude += event.key === 'ArrowRight' ? 15 : -15;
  });
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    velocity = 0;
    playback();
    wake();
  });

  let clockTimer;
  function sync() {
    clearTimeout(clockTimer);
    previous = 0;
    if (visible && !document.hidden) {
      buttons.forEach(item => item.updateTime());
      clockTimer = setTimeout(sync, 60000 - Date.now() % 60000);
      wake();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer = null;
    }
  }
  new ResizeObserver(resize).observe(sky);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    footer.toggleAttribute('data-visible', entry.intersectionRatio > .16);
    footer.toggleAttribute('data-aligned', entry.intersectionRatio > .91);
    sync();
  }, { threshold: [0, .16, .91, 1] }).observe(footer);
  document.addEventListener('visibilitychange', sync);
}

