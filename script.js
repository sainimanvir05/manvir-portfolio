// Light / dark toggle
const root = document.documentElement;
document.getElementById('themeToggle').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
});


// Highlight the nav link for the section in view, with a pill that slides to it
const navLinks = document.querySelectorAll('.nav a');
const navPill = document.querySelector('.nav-pill');
function movePill() {
  const a = document.querySelector('.nav a.active');
  if (!navPill) return;
  if (!a) { navPill.classList.remove('on'); return; }
  navPill.style.width = a.offsetWidth + 'px';
  navPill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
  navPill.classList.add('on');
}
window.addEventListener('resize', movePill);
document.fonts && document.fonts.ready.then(movePill);
// Above the first section (the hero), no link is highlighted
new IntersectionObserver(([e]) => {
  if (e.isIntersecting) { navLinks.forEach((a) => a.classList.remove('active')); movePill(); }
}, { rootMargin: '-40% 0px -55% 0px' }).observe(document.querySelector('.hero'));
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
    movePill();
  });
}, { rootMargin: '-40% 0px -55% 0px' });
['about', 'skills', 'experience', 'education', 'projects', 'contact'].forEach((id) => observer.observe(document.getElementById(id)));

document.getElementById('year').textContent = new Date().getFullYear();

// Living background: flowing signal lines that drift on their own, bend away from
// the cursor and glow orange near it; a click sends a ripple through them.
(() => {
  const canvas = document.getElementById('bg');
  const hudX = document.getElementById('hudX');
  const hudY = document.getElementById('hudY');
  const ctx = canvas.getContext('2d');
  const ROW = 30;      // space between lines
  const STEP = 14;     // horizontal sample spacing
  const RADIUS = 220;  // cursor reach

  let w = 0, h = 0, dpr = 1;
  let colors = {};
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  const pings = [];

  function readColors() {
    const s = getComputedStyle(root);
    colors = {
      line: s.getPropertyValue('--dot').trim(),
      accent: s.getPropertyValue('--accent').trim(),
      dark: root.dataset.theme !== 'light',
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function glow(x, y, r, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colors.accent);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function draw(now) {
    const t = now / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    for (let i = pings.length - 1; i >= 0; i--) if (now - pings[i].start > 1600) pings.splice(i, 1);

    ctx.clearRect(0, 0, w, h);

    // Two slow aurora glows drifting around the page
    const a = colors.dark ? 0.11 : 0.07;
    glow(w * (0.75 + 0.15 * Math.sin(t * 0.13)), h * (0.25 + 0.2 * Math.cos(t * 0.11)), Math.max(w, h) * 0.55, a);
    glow(w * (0.2 + 0.15 * Math.cos(t * 0.09)), h * (0.85 + 0.15 * Math.sin(t * 0.12)), Math.max(w, h) * 0.45, a * 0.7);

    // The lines, built once and stroked twice (base colour, then orange near the cursor)
    const path = new Path2D();
    const scroll = window.scrollY * 0.15;
    const rows = Math.ceil(h / ROW) + 2;
    for (let r = -1; r < rows; r++) {
      const base = r * ROW - (scroll % ROW);
      const k = r + Math.floor(scroll / ROW);
      for (let x = -STEP; x <= w + STEP; x += STEP) {
        let y = base
          + Math.sin(x * 0.004 + t * 0.5 + k * 0.32) * 14
          + Math.sin(x * 0.011 - t * 0.8 + k * 0.17) * 5;

        // Bend away from the cursor
        const dx = x - mouse.x, dy = y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < RADIUS) {
          const f = 1 - d / RADIUS;
          y += (dy >= 0 ? 1 : -1) * f * f * 26;
        }
        // Ripples from clicks
        for (const p of pings) {
          const age = (now - p.start) / 1600;
          const pd = Math.hypot(x - p.x, y - p.y);
          const band = 1 - Math.abs(pd - age * 700) / 60;
          if (band > 0) y += Math.sin(band * Math.PI) * 18 * (1 - age);
        }
        if (x === -STEP) path.moveTo(x, y); else path.lineTo(x, y);
      }
    }

    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.line;
    ctx.stroke(path);

    if (mouse.active) {
      const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, RADIUS * 1.3);
      g.addColorStop(0, colors.accent);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = g;
      ctx.stroke(path);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  readColors();
  resize();
  window.addEventListener('resize', resize);
  new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!mouse.active) { mouse.x = e.clientX; mouse.y = e.clientY; }
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    mouse.active = true;
    hudX.textContent = String(Math.round(e.clientX)).padStart(4, '0');
    hudY.textContent = String(Math.round(e.clientY + window.scrollY)).padStart(4, '0');
  });
  document.addEventListener('mouseleave', () => {
    mouse.tx = mouse.ty = mouse.x = mouse.y = -9999;
    mouse.active = false;
  });
  window.addEventListener('pointerdown', (e) => {
    pings.push({ x: e.clientX, y: e.clientY, start: performance.now() });
  });
  requestAnimationFrame(draw);
})();

// Scroll reveal + stat count-up
(() => {
  if (!('IntersectionObserver' in window)) return;

  const targets = document.querySelectorAll(
    '.hero-text, .section-label, .section-body > *, .xp-item, .hex-board > div, .class-grid li, .project'
  );
  targets.forEach((el) => {
    el.classList.add('reveal');
    // Stagger siblings slightly
    const i = Array.prototype.indexOf.call(el.parentElement.children, el);
    el.style.transitionDelay = Math.min(i, 4) * 60 + 'ms';
  });

  const countUp = (el) => {
    const end = parseFloat(el.dataset.count);
    const from = parseFloat(el.dataset.from || 0);
    const decimals = parseInt(el.dataset.decimals || 0, 10);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 1100);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (from + (end - from) * eased).toFixed(decimals);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const scramble = (el) => {
    const final = el.textContent;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&';
    let frame = 0;
    const id = setInterval(() => {
      el.textContent = final.split('').map((c, i) => (frame / 3 > i ? c : chars[Math.floor(Math.random() * chars.length)])).join('');
      if (++frame > final.length * 3 + 6) { clearInterval(id); el.textContent = final; }
    }, 45);
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      setTimeout(() => { entry.target.style.transitionDelay = ''; }, 1000);
      if (entry.target.classList.contains('stats')) {
        entry.target.querySelectorAll('[data-count]').forEach(countUp);
        entry.target.querySelectorAll('[data-scramble]').forEach(scramble);
      }
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  targets.forEach((el) => io.observe(el));
})();

// Header name: decodes from random characters on load and on hover
(() => {
  const el = document.querySelector('.logo-name');
  if (!el) return;
  const text = el.dataset.text;
  // Lock the width so the scrambled letters don't nudge the menu around
  el.style.display = 'inline-block';
  const lockWidth = () => { el.style.width = ''; el.style.width = el.offsetWidth + 'px'; };
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&@*';
  let timer = null;
  const decode = () => {
    if (timer) return;
    lockWidth();
    let frame = 0;
    timer = setInterval(() => {
      el.textContent = text.split('').map((c, i) => {
        if (c === ' ' || frame / 2 > i) return c;
        return chars[Math.floor(Math.random() * chars.length)];
      }).join('');
      if (++frame > text.length * 2 + 2) { clearInterval(timer); timer = null; el.textContent = text; }
    }, 40);
  };
  // Run once the real font has loaded, so the width lock matches the final text
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(decode);
  el.closest('.logo').addEventListener('mouseenter', decode);
})();

// Greeting loader: Hello in the four languages I speak, then the curtain lifts
(() => {
  const loader = document.getElementById('loader');
  if (!loader || !root.classList.contains('is-loading')) return;
  const word = loader.querySelector('.loader-word');
  const words = ['Hello', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ', 'नमस्ते', 'آداب', 'Hello'];
  let i = 0;
  const next = () => {
    i++;
    if (i < words.length) {
      word.textContent = words[i];
      setTimeout(next, i === words.length - 1 ? 420 : 260);
    } else {
      loader.classList.add('out');
      setTimeout(() => { root.classList.remove('is-loading'); loader.remove(); }, 900);
    }
  };
  setTimeout(next, 600);
  try { sessionStorage.setItem('greeted', '1'); } catch (e) {}
})();

// Giant name band: drifts sideways and speeds up / flips with your scroll
(() => {
  const track = document.querySelector('.name-track');
  if (!track) return;
  track.innerHTML += track.innerHTML; // two copies for a seamless loop
  let x = 0, dir = -1, boost = 0, lastY = window.scrollY, last = performance.now();
  const step = (now) => {
    const dt = Math.min(64, now - last); last = now;
    const half = track.scrollWidth / 2;
    x += dir * (0.045 + boost) * dt;
    boost *= 0.92;
    if (x <= -half) x += half;
    if (x > 0) x -= half;
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
    requestAnimationFrame(step);
  };
  window.addEventListener('scroll', () => {
    const y = window.scrollY, d = y - lastY; lastY = y;
    if (d !== 0) dir = d > 0 ? -1 : 1;
    boost = Math.min(1.2, boost + Math.abs(d) * 0.004);
  }, { passive: true });
  requestAnimationFrame(step);
})();

// Spotlight follows the cursor
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  root.style.setProperty('--mx', e.clientX + 'px');
  root.style.setProperty('--my', e.clientY + 'px');
}, { passive: true });

// Magnetic buttons: pulled a little toward the cursor while hovered
document.querySelectorAll('[data-magnetic]').forEach((el) => {
  const strength = parseFloat(el.dataset.magnetic) || 0.35;
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    el.style.transition = 'transform 0.15s ease-out';
    el.style.transform = 'translate(' + dx * strength + 'px,' + dy * strength + 'px)';
  });
  el.addEventListener('pointerleave', () => {
    el.style.transition = '';
    el.style.transform = '';
  });
});

// Putting green: every hole is a new random course. Pull back anywhere on the green, let go to putt.
(() => {
  const box = document.getElementById('putt');
  if (!box) return;
  const cv = box.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const holeEl = document.getElementById('puttHole');
  const nameEl = document.getElementById('puttName');
  const parEl = document.getElementById('puttPar');
  const strokesEl = document.getElementById('puttStrokes');
  const msgEl = document.getElementById('puttMsg');
  const R = 7, CUP = 11;
  let W = 0, H = 0, dpr = 1;
  // ball and cup live in pixels; the course (obstacles) lives in fractions of the green
  let ball = { x: 0, y: 0, vx: 0, vy: 0, s: 1 }, from = { x: 0, y: 0 }, hole = { x: 0, y: 0 };
  let obs = [], par = 2, lastCourse = -1;
  let holeNo = 1, strokes = 0, aim = null, state = 'ready', visible = false, raf = 0, last = 0, t = 0, msgTimer = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const coin = () => Math.random() < 0.5;

  // Course templates. Each returns a tee, a cup and obstacles, laid out left to right
  // (some get mirrored), with random positions so no two holes play the same.
  const courses = [
    { name: 'Straight Shot', par: 2, make: () => ({
      tee: [0.08, rnd(0.3, 0.7)], cup: [rnd(0.78, 0.9), rnd(0.25, 0.75)],
      obs: [{ type: 'sand', x: rnd(0.4, 0.6), y: rnd(0.25, 0.75), rx: 0.07, ry: 0.24, rot: rnd(-0.5, 0.5) }] }) },
    { name: 'The Pond', par: 2, make: () => {
      const top = coin();
      return { tee: [0.08, top ? 0.75 : 0.25], cup: [rnd(0.82, 0.9), rnd(0.3, 0.7)],
        obs: [{ type: 'water', x: rnd(0.42, 0.55), y: top ? 0.28 : 0.72, rx: 0.12, ry: 0.36, rot: rnd(-0.3, 0.3) },
              { type: 'sand', x: 0.7, y: rnd(0.2, 0.8), rx: 0.04, ry: 0.16, rot: 0 }] }; } },
    { name: 'The Wall', par: 3, make: () => {
      const gapTop = coin();
      return { tee: [0.08, rnd(0.3, 0.7)], cup: [rnd(0.75, 0.9), rnd(0.3, 0.7)],
        obs: [{ type: 'wall', x: rnd(0.42, 0.55), y: gapTop ? 0.4 : 0, w: 0.016, h: 0.6 }] }; } },
    { name: 'Zig Zag', par: 3, make: () => {
      const up = coin();
      return { tee: [0.07, 0.5], cup: [0.9, rnd(0.3, 0.7)],
        obs: [{ type: 'wall', x: 0.32, y: up ? 0 : 0.42, w: 0.016, h: 0.58 },
              { type: 'wall', x: 0.62, y: up ? 0.42 : 0, w: 0.016, h: 0.58 }] }; } },
    { name: 'Dogleg', par: 3, make: () => {
      const top = coin();
      return { tee: [0.08, top ? 0.8 : 0.2], cup: [0.88, top ? 0.22 : 0.78],
        obs: [{ type: 'wall', x: rnd(0.18, 0.28), y: 0.47, w: 0.52, h: 0.06 },
              { type: 'sand', x: 0.9, y: top ? 0.75 : 0.25, rx: 0.05, ry: 0.18, rot: 0 }] }; } },
    { name: 'The Narrows', par: 2, make: () => {
      const mid = rnd(0.42, 0.58);
      return { tee: [0.08, rnd(0.3, 0.7)], cup: [rnd(0.8, 0.9), rnd(0.3, 0.7)],
        obs: [{ type: 'water', x: 0.5, y: mid - 0.46, rx: 0.13, ry: 0.36, rot: 0 },
              { type: 'water', x: 0.5, y: mid + 0.46, rx: 0.13, ry: 0.36, rot: 0 }] }; } },
    { name: 'Pinball', par: 2, make: () => {
      const o = [];
      for (let i = 0; i < 6; i++) o.push({ type: 'wall', x: rnd(0.24, 0.72), y: rnd(0.06, 0.82), w: 0.12 * H / W, h: 0.12 });
      return { tee: [0.08, rnd(0.3, 0.7)], cup: [rnd(0.82, 0.9), rnd(0.25, 0.75)], obs: o }; } },
    { name: 'Beach Day', par: 2, make: () => ({
      tee: [0.08, rnd(0.3, 0.7)], cup: [rnd(0.8, 0.9), rnd(0.25, 0.75)],
      obs: [0.3, 0.5, 0.68].map((x) => ({ type: 'sand', x: x + rnd(-0.04, 0.04), y: rnd(0.15, 0.85), rx: 0.05, ry: 0.2, rot: rnd(-0.8, 0.8) })) }) },
    { name: 'Moat', par: 3, make: () => {
      const cx = rnd(0.72, 0.8), cy = rnd(0.35, 0.65), side = coin();
      return { tee: [0.08, rnd(0.3, 0.7)], cup: [cx, cy],
        obs: [{ type: 'water', x: cx - 0.1, y: cy, rx: 0.025, ry: 0.32, rot: 0 },
              { type: 'wall', x: cx - 0.02, y: side ? cy - 0.36 : cy + 0.3, w: 0.1, h: 0.05 },
              { type: 'sand', x: 0.42, y: rnd(0.2, 0.8), rx: 0.06, ry: 0.2, rot: rnd(-0.5, 0.5) }] }; } },
  ];

  // how far a point (px) is inside an obstacle; > 0 means overlapping
  const overlap = (o, x, y, pad) => {
    if (o.type === 'wall') {
      const cx = Math.max(o.x * W, Math.min(x, (o.x + o.w) * W));
      const cy = Math.max(o.y * H, Math.min(y, (o.y + o.h) * H));
      return pad - Math.hypot(x - cx, y - cy);
    }
    const c = Math.cos(-o.rot), s = Math.sin(-o.rot);
    const dx = x - o.x * W, dy = y - o.y * H;
    const lx = (dx * c - dy * s) / (o.rx * W + pad), ly = (dx * s + dy * c) / (o.ry * H + pad);
    return 1 - Math.hypot(lx, ly);
  };
  const newHole = () => {
    let i;
    do { i = Math.floor(Math.random() * courses.length); } while (i === lastCourse);
    lastCourse = i;
    const course = courses[i], flip = coin();
    for (let tries = 0; tries < 30; tries++) {
      const c = course.make();
      if (flip) {
        c.tee[0] = 1 - c.tee[0]; c.cup[0] = 1 - c.cup[0];
        c.obs.forEach((o) => { o.x = o.type === 'wall' ? 1 - o.x - o.w : 1 - o.x; if (o.rot) o.rot = -o.rot; });
      }
      obs = c.obs;
      ball = { x: c.tee[0] * W, y: c.tee[1] * H, vx: 0, vy: 0, s: 1 };
      hole = { x: c.cup[0] * W, y: c.cup[1] * H };
      if (!obs.some((o) => overlap(o, ball.x, ball.y, R + 12) > 0 || overlap(o, hole.x, hole.y, CUP + 12) > 0)) break;
    }
    // last resort: drop anything still sitting on the tee or cup
    obs = obs.filter((o) => overlap(o, ball.x, ball.y, R + 12) <= 0 && overlap(o, hole.x, hole.y, CUP + 12) <= 0);
    par = course.par;
    nameEl.textContent = course.name;
    updateHud();
  };
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const oldW = W, oldH = H;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    if (!oldW) newHole();
    else {
      const sx = W / oldW, sy = H / oldH;
      ball.x *= sx; ball.y *= sy; hole.x *= sx; hole.y *= sy; from.x *= sx; from.y *= sy;
    }
    draw();
  };
  const say = (text, ms) => {
    msgEl.textContent = text;
    msgEl.classList.add('show');
    clearTimeout(msgTimer);
    if (ms) msgTimer = setTimeout(() => msgEl.classList.remove('show'), ms);
  };
  const updateHud = () => { holeEl.textContent = holeNo; parEl.textContent = par; strokesEl.textContent = strokes; };
  const verdict = (n) => {
    if (n === 1) return 'Hole in one!';
    const d = n - par;
    return d <= -1 ? 'Birdie!' : d === 0 ? 'Par. Solid.' : d === 1 ? 'Bogey. It happens.' : d === 2 ? 'Double bogey…' : 'Got there eventually.';
  };

  const collide = () => {
    let surface = 1;
    for (const o of obs) {
      if (o.type === 'wall') {
        const x0 = o.x * W, y0 = o.y * H, x1 = x0 + o.w * W, y1 = y0 + o.h * H;
        const cx = Math.max(x0, Math.min(ball.x, x1)), cy = Math.max(y0, Math.min(ball.y, y1));
        let nx = ball.x - cx, ny = ball.y - cy, d = Math.hypot(nx, ny);
        if (d >= R) continue;
        if (d === 0) { // centre ended up inside: push out the nearest side
          const m = [ball.x - x0, x1 - ball.x, ball.y - y0, y1 - ball.y], k = m.indexOf(Math.min(...m));
          nx = [-1, 1, 0, 0][k]; ny = [0, 0, -1, 1][k]; d = 0;
          ball.x = k === 0 ? x0 - R : k === 1 ? x1 + R : ball.x;
          ball.y = k === 2 ? y0 - R : k === 3 ? y1 + R : ball.y;
        } else {
          nx /= d; ny /= d;
          ball.x = cx + nx * R; ball.y = cy + ny * R;
        }
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) { ball.vx -= 1.75 * dot * nx; ball.vy -= 1.75 * dot * ny; }
      } else if (overlap(o, ball.x, ball.y, 0) > 0) {
        if (o.type === 'water') return 'water';
        surface = 0.86;
      }
    }
    return surface;
  };

  const step = (k) => {
    if (state === 'sinking' || state === 'splash') {
      if (state === 'sinking') { ball.x += (hole.x - ball.x) * 0.3 * k; ball.y += (hole.y - ball.y) * 0.3 * k; }
      ball.s = Math.max(0, ball.s - 0.08 * k);
      if (ball.s > 0) return;
      if (state === 'sinking') {
        state = 'holed';
        say(verdict(strokes), 0);
        setTimeout(() => { holeNo++; strokes = 0; newHole(); state = 'ready'; msgEl.classList.remove('show'); }, 1800);
      } else {
        state = 'wait';
        setTimeout(() => { ball = { x: from.x, y: from.y, vx: 0, vy: 0, s: 1 }; state = 'ready'; }, 700);
      }
      return;
    }
    if (state !== 'rolling') return;
    // small sub-steps so a fast ball can't skip through a thin wall
    const n = Math.max(1, Math.ceil(Math.hypot(ball.vx, ball.vy) * k / 3));
    let surface = 1;
    for (let i = 0; i < n; i++) {
      ball.x += ball.vx * k / n; ball.y += ball.vy * k / n;
      if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx) * 0.7; }
      if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx) * 0.7; }
      if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy) * 0.7; }
      if (ball.y > H - R) { ball.y = H - R; ball.vy = -Math.abs(ball.vy) * 0.7; }
      surface = collide();
      if (surface === 'water') {
        strokes++; updateHud();
        state = 'splash'; ball.vx = ball.vy = 0;
        say('Splash! +1 stroke', 1300);
        return;
      }
    }
    const f = Math.pow(surface < 1 ? 0.86 : 0.984, k);
    ball.vx *= f; ball.vy *= f;
    const dx = hole.x - ball.x, dy = hole.y - ball.y, d = Math.hypot(dx, dy);
    const sp = Math.hypot(ball.vx, ball.vy);
    if (d < CUP) {
      if (sp < 7) { state = 'sinking'; return; }
      // too fast: it lips out and gets knocked off line
      ball.vx = ball.vx * 0.75 - dy / d * sp * 0.25;
      ball.vy = ball.vy * 0.75 + dx / d * sp * 0.25;
    } else if (d < CUP + 10 && sp < 2.5) {
      ball.vx += dx / d * 0.25 * k; ball.vy += dy / d * 0.25 * k;
    }
    if (sp < 0.06) {
      ball.vx = ball.vy = 0; state = 'ready';
      if (strokes >= par + 4) say('Take a breath. Try again.', 1600);
    }
  };

  const draw = () => {
    const light = root.dataset.theme === 'light';
    const accent = getComputedStyle(root).getPropertyValue('--accent').trim();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // mowing stripes
    const band = 46;
    for (let x = 0, i = 0; x < W; x += band, i++) {
      ctx.fillStyle = light ? (i % 2 ? '#5aa364' : '#4f9858') : (i % 2 ? '#24573a' : '#1f4e33');
      ctx.fillRect(x, 0, band, H);
    }
    // hazards first, walls on top
    for (const o of obs) {
      if (o.type === 'wall') continue;
      ctx.save();
      ctx.translate(o.x * W, o.y * H); ctx.rotate(o.rot || 0);
      ctx.beginPath(); ctx.ellipse(0, 0, o.rx * W, o.ry * H, 0, 0, Math.PI * 2);
      if (o.type === 'sand') {
        ctx.fillStyle = light ? '#e6d4a1' : '#c9b37a'; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.fillStyle = light ? '#3b8fd0' : '#1d5f93'; ctx.fill();
        ctx.strokeStyle = light ? 'rgba(255,255,255,0.55)' : 'rgba(150,205,240,0.45)'; ctx.lineWidth = 2; ctx.stroke();
        // a couple of drifting ripples
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
        for (let j = 0; j < 2; j++) {
          const p = ((t / 2400 + j * 0.5) % 1);
          ctx.globalAlpha = 1 - p;
          ctx.beginPath(); ctx.ellipse(0, 0, o.rx * W * p * 0.8, o.ry * H * p * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    for (const o of obs) {
      if (o.type !== 'wall') continue;
      const x = o.x * W, y = o.y * H, w = o.w * W, h = o.h * H;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x + 3, y + 4, w, h);
      ctx.fillStyle = light ? '#9a7349' : '#7a5a39'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w, Math.min(3, h));
    }
    // cup
    ctx.fillStyle = '#0d1f14';
    ctx.beginPath(); ctx.arc(hole.x, hole.y, CUP, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    // aim guide
    if (aim && state === 'ready') {
      const px = aim.sx - aim.x, py = aim.sy - aim.y, len = Math.hypot(px, py);
      const pow = Math.min(len, 140) / 140;
      if (len > 4) {
        const ux = px / len, uy = py / len;
        ctx.setLineDash([4, 6]); ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ball.x + ux * 12, ball.y + uy * 12);
        ctx.lineTo(ball.x + ux * (14 + pow * 110), ball.y + uy * (14 + pow * 110)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, R + 6, -Math.PI / 2, -Math.PI / 2 + pow * Math.PI * 2); ctx.stroke();
      }
    }
    // ball
    if (ball.s > 0) {
      const r = R * ball.s;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(ball.x + 2, ball.y + 3, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbfbf8';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // flag (lifted out while the ball drops)
    const lift = state === 'sinking' || state === 'holed' ? 14 : 0;
    const top = hole.y - 58 - lift;
    ctx.strokeStyle = light ? '#f4f4f0' : '#e8e8e4'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hole.x, hole.y - lift); ctx.lineTo(hole.x, top); ctx.stroke();
    const wave = Math.sin(t / 260) * 3;
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(hole.x + 1, top);
    ctx.quadraticCurveTo(hole.x + 13, top + 4 + wave, hole.x + 26, top + 8 + wave * 0.5);
    ctx.quadraticCurveTo(hole.x + 13, top + 12 + wave, hole.x + 1, top + 17);
    ctx.fill();
    // first-time hint
    if (holeNo === 1 && strokes === 0 && !aim) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '500 13px Geist, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Pull back anywhere on the green, let go to putt', W / 2, H - 14);
    }
  };

  const frame = (now) => {
    const k = Math.min(3, (now - last) / 16.67); last = now; t = now;
    step(k); draw();
    raf = visible ? requestAnimationFrame(frame) : 0;
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    if (state !== 'ready') return;
    const p = pos(e);
    aim = { sx: p.x, sy: p.y, x: p.x, y: p.y };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => { if (aim) { const p = pos(e); aim.x = p.x; aim.y = p.y; } });
  const release = () => {
    if (!aim) return;
    const px = aim.sx - aim.x, py = aim.sy - aim.y, len = Math.hypot(px, py);
    aim = null;
    if (len < 8 || state !== 'ready') return;
    const pow = Math.min(len, 140) / 140, max = Math.max(12, Math.min(20, W / 45));
    from = { x: ball.x, y: ball.y };
    ball.vx = px / len * pow * max; ball.vy = py / len * pow * max;
    strokes++; updateHud(); state = 'rolling';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', () => { aim = null; });

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }).observe(cv);
  new ResizeObserver(resize).observe(cv);
})();

// Snowboard mode: the cursor becomes a little snowboarder carving lines through falling snow
(() => {
  const btn = document.getElementById('snowToggle');
  if (!btn || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'snow-layer';
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, raf = 0, on = false, last = 0;
  let mx = 0, my = 0, rx = 0, ry = 0, seen = false, tilt = 0, face = 1;
  const trail = [], puffs = [], flakes = [];

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  };
  const seed = () => {
    flakes.length = 0;
    if (calm) return;
    const n = Math.round(Math.min(90, W * H / 16000));
    for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 1.8, v: 0.3 + Math.random() * 0.7, p: Math.random() * 6.28 });
  };
  const spray = (x, y, n, dir) => {
    for (let i = 0; i < n; i++) {
      const a = dir == null ? Math.random() * 6.28 : dir + (Math.random() - 0.5) * 1.2;
      const s = 0.6 + Math.random() * 2.2;
      puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.8, life: 1, r: 1 + Math.random() * 1.8 });
    }
  };

  const rider = (c, ink, accent) => {
    c.lineCap = 'round'; c.lineJoin = 'round';
    // board
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(-17, -3); c.quadraticCurveTo(-21, -3, -20, 1); c.quadraticCurveTo(-19, 3, -15, 3);
    c.lineTo(15, 3); c.quadraticCurveTo(19, 3, 20, 1); c.quadraticCurveTo(21, -3, 17, -3); c.closePath();
    c.fill();
    // legs, body, arms
    c.strokeStyle = ink; c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-7, -3); c.lineTo(-8, -10); c.lineTo(-1, -15);
    c.moveTo(7, -3); c.lineTo(5, -10); c.lineTo(-1, -15);
    c.moveTo(-1, -15); c.lineTo(1, -25);
    c.moveTo(0, -23); c.lineTo(-11, -19);
    c.moveTo(0, -23); c.lineTo(12, -21);
    c.stroke();
    // head + beanie
    c.fillStyle = ink;
    c.beginPath(); c.arc(2, -30, 4.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = accent;
    c.beginPath(); c.arc(2, -31, 4.6, Math.PI * 1.05, Math.PI * 1.95); c.fill();
    c.beginPath(); c.arc(1, -36.5, 1.6, 0, Math.PI * 2); c.fill();
  };

  const frame = (now) => {
    const k = Math.min(3, (now - last) / 16.67); last = now;
    const cs = getComputedStyle(root);
    const snow = cs.getPropertyValue('--snow').trim();
    const ink = cs.getPropertyValue('--text').trim();
    const accent = cs.getPropertyValue('--accent').trim();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = snow;
    for (const f of flakes) {
      f.y += f.v * k; f.p += 0.02 * k; f.x += Math.sin(f.p) * 0.3 * k;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      ctx.globalAlpha = 0.35 + f.r * 0.2;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!seen) { raf = requestAnimationFrame(frame); return; }

    // the rider eases toward the pointer, so turns feel like carving
    const px = rx, py = ry;
    rx += (mx - rx) * Math.min(1, 0.35 * k); ry += (my - ry) * Math.min(1, 0.35 * k);
    const vx = rx - px, vy = ry - py, sp = Math.hypot(vx, vy);
    if (Math.abs(vx) > 1.2) face = vx > 0 ? 1 : -1;
    const want = sp > 0.5 ? Math.max(-0.6, Math.min(0.6, Math.atan2(vy, Math.abs(vx)) * 0.7)) : 0;
    tilt += (want - tilt) * Math.min(1, 0.15 * k);
    if (sp > 0.8) trail.push({ x: rx, y: ry + 2, t: now });
    if (sp > 9 && Math.random() < 0.6) spray(rx - face * 16, ry, 2, face > 0 ? Math.PI : 0);
    while (trail.length && now - trail[0].t > 1400) trail.shift();

    // carve line
    ctx.strokeStyle = snow; ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = 1 - (now - trail[i].t) / 1400;
      ctx.globalAlpha = a * 0.75; ctx.lineWidth = 1 + a * 3;
      ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
    }
    // spray
    ctx.fillStyle = snow;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.08 * k; p.life -= 0.03 * k;
      if (p.life <= 0) { puffs.splice(i, 1); continue; }
      ctx.globalAlpha = p.life; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(rx, ry); ctx.rotate(tilt * face); ctx.scale(face, 1);
    rider(ctx, ink, accent);
    ctx.restore();
    raf = requestAnimationFrame(frame);
  };

  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { rx = mx; ry = my; seen = true; }
  };
  const leave = (e) => { if (!e.relatedTarget) { seen = false; trail.length = 0; } };
  const click = (e) => spray(e.clientX, e.clientY, 16);

  const set = (v) => {
    on = v;
    root.classList.toggle('snow-mode', on);
    btn.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem('snow', on ? '1' : '0'); } catch (e) {}
    if (on) {
      document.body.appendChild(cv); resize(); seed();
      addEventListener('pointermove', move, { passive: true });
      addEventListener('pointerdown', click, { passive: true });
      document.addEventListener('mouseout', leave);
      addEventListener('resize', onResize);
      last = performance.now(); raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf); raf = 0; cv.remove();
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', click);
      document.removeEventListener('mouseout', leave);
      removeEventListener('resize', onResize);
      trail.length = puffs.length = 0; seen = false;
    }
  };
  const onResize = () => { resize(); seed(); };
  btn.hidden = false;
  btn.addEventListener('click', () => set(!on));
  let saved = null;
  try { saved = localStorage.getItem('snow'); } catch (e) {}
  if (saved === '1') set(true);
})();

// Spot the phish: six emails, phish or legit? Then the red flags light up with why.
(() => {
  const game = document.getElementById('phishGame');
  if (!game) return;
  const F = (n, html) => '<span class="flag" data-n="' + n + '">' + html + '</span>';
  const L = (url, html) => '<a class="ph-link" href="#" data-url="' + url + '">' + html + '</a>';

  const emails = [
    { phish: true, name: 'IT Service Desk', addr: F(1, 'it-support@acme-helpdesk.net'), time: '8:02 AM',
      subject: F(2, 'URGENT: Your password expires in 2 hours'),
      body: '<p>' + F(3, 'Dear user,') + '</p><p>Our records show your Acme password expires today. To avoid losing access to email and files, confirm your current password now.</p><p>' + L('http://acme-sso.account-verify.net/login.php', F(4, 'https://login.acme.com/reset')) + '</p><p>IT Service Desk</p>',
      notes: ['The sender is acme-helpdesk.net, not acme.com. Anyone can register a look-alike domain.',
              'Countdown pressure. Real IT teams give days of notice, not hours.',
              'Generic greeting. Your own IT team knows your name.',
              'The link text says login.acme.com, but hovering shows it really goes to acme-sso.account-verify.net.'] },
    { phish: false, name: 'Jordan Lee', addr: 'jordan.lee@acme.com', time: '9:15 AM',
      subject: "Notes from Tuesday's sprint review",
      body: '<p>Hi all,</p><p>Thanks for the good discussion yesterday. I put the notes and action items in the team folder: ' + L('https://docs.acme.com/team/sprint-14', 'Sprint 14 notes') + '.</p><p>Shout if I missed anything.<br>Jordan</p>',
      notes: ['Sent from an acme.com address by someone on your team.',
              'Hover the link: it goes to docs.acme.com, the same place it says.',
              'No pressure, and no ask for passwords, money or secrecy.'] },
    { phish: true, name: 'Facilities Team', addr: F(1, 'facilities-noreply@acme-badges.co'), time: '10:41 AM',
      subject: F(2, 'Your building badge expires tonight'),
      body: '<p>Hi,</p><p>Your badge access expires at midnight for a routine security refresh.</p><p>' + F(3, 'Scan the QR code on the attached pass to reactivate your badge before you lose building access.') + '</p><p>' + F(4, 'Please do this from your personal phone, not a work device.') + '</p><p>Facilities</p>',
      attach: F(5, 'badge_renewal_qr.png'),
      notes: ['The domain is acme-badges.co, not acme.com. Facilities would email from your real company domain.',
              'A fake deadline pushes you to scan before you think it through.',
              "QR codes hide the destination until you scan with your camera, which is exactly why attackers love them.",
              'Asking for a personal device is a tell: it skips whatever security your work phone has.',
              'A badge system would never need a QR code emailed to you to keep working.'] },
    { phish: true, name: 'Sarah Chen', addr: F(1, 'sarah.chen.ceo@gmail.com'), time: '11:07 AM',
      subject: 'Quick favor',
      body: '<p>Are you at your desk? ' + F(2, 'I need you to handle something for me quickly.') + "</p><p>I'm stuck in back-to-back meetings. Please " + F(3, 'buy five $200 gift cards') + " for a client thank-you and send me the codes. I'll pay you back today.</p><p>" + F(4, "Keep this between us for now, it's a surprise.") + '</p><p>Sent from my iPhone</p>',
      notes: ['Your CEO emailing from a personal Gmail account is a classic impersonation move.',
              'Rushed and vague, so you start helping before asking questions.',
              'Gift cards are basically untraceable cash. No real exec asks for them over email.',
              "Asking for secrecy stops you from checking with anyone."] },
    { phish: false, name: 'Acme HR', addr: 'hr@acme.com', time: '12:30 PM',
      subject: 'Reminder: benefits open enrollment closes end of month',
      body: "<p>Hi everyone,</p><p>Open enrollment for next year's benefits runs through the end of the month. If you're keeping your current plan, you don't need to do anything.</p><p>To review or change plans, sign in through the usual employee portal at " + L('https://acme.com/benefits', 'acme.com/benefits') + '.</p><p>Questions? Stop by HR on the 3rd floor or reply to this email.</p>',
      notes: ['A real acme.com sender, and the link really goes to acme.com.',
              "There's a deadline, but it's weeks away and nothing bad happens if you ignore it.",
              'It points you to the portal you already use and offers an in-person option.'] },
    { phish: true, name: 'Payroll Team', addr: F(1, 'payroll@acme-hr.com'), time: '1:48 PM',
      subject: F(2, "Confidential: this year's bonus structure"),
      body: '<p>Hello,</p><p>Attached are the updated bonus and salary adjustments for your department. ' + F(3, 'This document is confidential and should not be forwarded.') + '</p><p>You will need to ' + F(4, 'sign in with your Acme email and password to view it') + '.</p>',
      attach: F(5, 'Bonus_Structure.html'),
      notes: ['acme-hr.com is not acme.com. Close enough to fool a quick glance.',
              'Money and secrets are bait. Everyone wants to peek at bonuses.',
              '"Don\'t forward this" keeps you from asking anyone if it\'s real.',
              'Needing your password to open a document is a huge red flag.',
              'An .html attachment usually opens a fake login page right in your browser.'] },
    { phish: true, name: 'Acme IT', addr: 'it@' + F(1, 'acrne.com'), time: '2:20 PM',
      subject: 'New VPN client required by Friday',
      body: "<p>Hi,</p><p>We're rolling out a new VPN client for remote access. " + F(2, 'Please install the attached update') + ' before Friday or remote access will stop working.</p><p>Thanks,<br>Acme IT</p>',
      attach: F(3, 'AcmeVPN_Update.zip'),
      notes: ['Look closely: acrne.com. An "r" next to an "n" looks like an "m" in most fonts.',
              'IT pushes software through managed tools, not email attachments.',
              'A zipped installer sent by email is one of the most common ways malware gets in.'] },
    { phish: false, name: 'Acme Expenses', addr: 'expenses@acme.com', time: '3:05 PM',
      subject: 'Your expense report #4471 was approved',
      body: '<p>Your expense report for "Client visit, Pittsburgh" ($182.40) was approved by your manager.</p><p>Reimbursement will be included in your next paycheck. You can view the details any time in ' + L('https://acme.com/expenses/4471', 'Expenses') + '.</p>',
      notes: ['It matches something you actually did: you submitted this report.',
              'Sent from acme.com and the link stays on acme.com.',
              "It doesn't ask you to do anything at all. It's just letting you know."] },
  ];

  const ROUNDS = 6;
  let deck = [], i = 0, score = 0, results = [], found = new Set();
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const newDeck = () => {
    const legit = shuffle(emails.filter((e) => !e.phish)).slice(0, 2);
    const phish = shuffle(emails.filter((e) => e.phish)).slice(0, ROUNDS - 2);
    return shuffle(legit.concat(phish));
  };

  const dots = () => {
    let out = '';
    for (let k = 0; k < ROUNDS; k++) {
      const r = results[k];
      const cls = k === i ? 'is-now' : r === true ? 'is-good' : r === false ? 'is-bad' : '';
      out += '<span class="ph-dot ' + cls + '"></span>';
    }
    return out;
  };

  const render = () => {
    const e = deck[i];
    found = new Set();
    game.innerHTML =
      '<div class="ph-bar">' +
        '<div class="ph-progress" aria-hidden="true">' + dots() + '</div>' +
        '<span class="ph-score-tag">Score <b>' + score + '</b>/' + ROUNDS + '</span>' +
      '</div>' +
      '<article class="ph-mail">' +
        '<div class="ph-chrome"><i></i><i></i><i></i><span>Inbox</span></div>' +
        '<header class="ph-head">' +
          '<span class="ph-avatar" aria-hidden="true">' + e.name.charAt(0) + '</span>' +
          '<div class="ph-from"><strong>' + e.name + '</strong><span>&lt;' + e.addr + '&gt;</span><small>to me</small></div>' +
          '<time>' + e.time + '</time>' +
        '</header>' +
        '<h4 class="ph-subject">' + e.subject + '</h4>' +
        '<div class="ph-body">' + e.body + '</div>' +
        (e.attach ? '<p class="ph-attach"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6"/></svg>' + e.attach + '</p>' : '') +
        '<div class="ph-status" aria-live="polite">' +
          '<span class="ph-found">🔍 <b data-found>0</b> details checked</span>' +
          '<span class="ph-url-peek" data-peek>Hover or tap anything that looks off</span>' +
        '</div>' +
      '</article>' +
      '<div class="ph-actions">' +
        '<button class="ph-btn is-phish" type="button" data-pick="phish"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3v18M5 4h11l-2.3 3.5L16 11H5"/></svg>Phish</button>' +
        '<button class="ph-btn is-legit" type="button" data-pick="legit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>Legit</button>' +
      '</div>';
  };

  const markFound = (key) => {
    if (found.has(key)) return;
    found.add(key);
    const b = game.querySelector('[data-found]');
    if (b) b.textContent = found.size;
  };

  const reveal = (pick) => {
    const e = deck[i];
    const right = (pick === 'phish') === e.phish;
    if (right) score++;
    results[i] = right;
    game.querySelector('.ph-score-tag b').textContent = score;
    game.querySelector('.ph-progress').innerHTML = dots();
    game.querySelector('.ph-mail').classList.add('revealed', e.phish ? 'is-phish' : 'is-legit');
    const last = i === ROUNDS - 1;
    const notes = e.notes.map((n, k) => '<li' + (e.phish ? ' data-n="' + (k + 1) + '"' : '') + '>' + n + '</li>').join('');
    game.querySelector('.ph-actions').outerHTML =
      '<div class="ph-result ' + (right ? 'good' : 'bad') + '">' +
        '<p class="ph-verdict">' + (right ? 'Nice catch. ' : 'Not quite. ') + '<span>' + (e.phish ? "It's a phish." : "It's legit.") + '</span></p>' +
        '<ol class="ph-notes' + (e.phish ? '' : ' is-ok') + '">' + notes + '</ol>' +
        '<button class="ph-btn ph-next" type="button" data-next>' + (last ? 'See my score →' : 'Next email →') + '</button>' +
      '</div>';
    game.querySelector('[data-next]').focus({ preventScroll: true });
  };

  const finish = () => {
    const msg = score === ROUNDS ? "Perfect score. Nothing's getting past you."
      : score >= ROUNDS - 2 ? 'Sharp eye. A couple slipped by, but the phishers would struggle.'
      : score >= 2 ? 'The phishers would like a word. Hover first, click later.'
      : 'Your inbox is in danger. Maybe give it another go?';
    game.innerHTML =
      '<div class="ph-end">' +
        '<p class="ph-score"><b>' + score + '</b>/' + ROUNDS + '</p>' +
        '<p class="ph-msg">' + msg + '</p>' +
        '<p class="ph-fact">Most breaches still start with someone clicking. That\'s the part of security I test for a living.</p>' +
        '<button class="ph-btn ph-next" type="button" data-restart>Play again ↻</button>' +
      '</div>';
  };

  const start = () => { deck = newDeck(); i = 0; score = 0; results = []; render(); };

  game.addEventListener('click', (ev) => {
    const flag = ev.target.closest('.flag');
    if (flag && !game.querySelector('.ph-mail').classList.contains('revealed')) markFound('f' + flag.dataset.n);
    const link = ev.target.closest('.ph-link');
    if (link) {
      ev.preventDefault();
      markFound('f' + (link.querySelector('.flag') ? link.querySelector('.flag').dataset.n : 'link'));
      const st = game.querySelector('[data-peek]');
      if (st) st.innerHTML = 'Good thing this is a demo. It really points to <code>' + link.dataset.url + '</code>';
      return;
    }
    const pick = ev.target.closest('[data-pick]');
    if (pick) return reveal(pick.dataset.pick);
    if (ev.target.closest('[data-next]')) {
      if (i === ROUNDS - 1) finish(); else { i++; render(); }
      game.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (ev.target.closest('[data-restart]')) start();
  });
  const showUrl = (ev) => {
    const flag = ev.target.closest('.flag');
    if (flag && !game.querySelector('.ph-mail').classList.contains('revealed')) markFound('f' + flag.dataset.n);
    const link = ev.target.closest('.ph-link');
    const st = game.querySelector('[data-peek]');
    if (link && st) {
      markFound('f' + (link.querySelector('.flag') ? link.querySelector('.flag').dataset.n : 'link'));
      st.innerHTML = '<span>Goes to</span> <code>' + link.dataset.url + '</code>';
    }
  };
  game.addEventListener('mouseover', showUrl);
  game.addEventListener('focusin', showUrl);

  start();
})();

// Password crack timer: rough estimate, runs only in the browser
(() => {
  const box = document.getElementById('crack');
  if (!box) return;
  const input = box.querySelector('input');
  const time = box.querySelector('.pw-time');
  const label = box.querySelector('.pw-label');
  const bar = box.querySelector('.pw-bar i');
  const tips = box.querySelector('.pw-tips');
  const common = ['password', 'passw0rd', '123456', '12345678', '123456789', 'qwerty', 'qwerty123', 'letmein', 'iloveyou', 'admin', 'welcome', 'monkey', 'dragon', 'football', 'baseball', 'abc123', '111111', 'sunshine', 'princess', 'master', 'login', 'starwars', 'whatever', 'shadow', 'superman', 'pennstate', 'wearepennstate', 'nittanylions', 'golf', 'snowboard', 'manvir', 'summer', 'winter', 'spring', 'autumn', 'fall', 'hello', 'secret', 'computer', 'soccer', 'hockey', 'basketball'];
  const seqs = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const hasSeq = (p) => {
    const s = p.toLowerCase();
    for (const q of seqs) for (let i = 0; i + 4 <= q.length; i++) if (s.includes(q.slice(i, i + 4))) return true;
    return false;
  };
  const human = (sec) => {
    if (sec < 1) return 'Instantly';
    const units = [['second', 60], ['minute', 60], ['hour', 24], ['day', 30.4], ['month', 12]];
    let v = sec;
    for (const [u, n] of units) { if (v < n) return Math.round(v) + ' ' + u + (Math.round(v) === 1 ? '' : 's'); v /= n; }
    if (v < 1000) return Math.round(v) + ' year' + (Math.round(v) === 1 ? '' : 's');
    if (v > 1.4e10) return 'Longer than the universe has existed';
    const big = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    for (const [n, w] of big) if (v >= n) return Math.round(v / n) + ' ' + w + ' years';
  };
  const rate = (bits) => bits < 28 ? ['Very weak', '#ff4d4d', 'is-bad']
    : bits < 40 ? ['Weak', '#ff8a3d', 'is-bad']
    : bits < 60 ? ['Okay', '#f5c542', 'is-mid']
    : bits < 80 ? ['Strong', '#2fbf71', 'is-good']
    : ['Very strong', '#2fbf71', 'is-good'];

  const update = () => {
    const p = input.value;
    if (!p) {
      time.textContent = '—'; label.textContent = 'Type something to test'; label.style.color = '';
      bar.style.width = '0'; tips.innerHTML = ''; box.className = 'toy pw'; return;
    }
    const lower = /[a-z]/.test(p), upper = /[A-Z]/.test(p), digit = /\d/.test(p), sym = /[^a-zA-Z0-9]/.test(p);
    const pool = (lower ? 26 : 0) + (upper ? 26 : 0) + (digit ? 10 : 0) + (sym ? 33 : 0);
    let bits = p.length * Math.log2(pool);
    const base = p.toLowerCase().replace(/[\d!@#$%^&*.]+$/, '');
    const isCommon = common.includes(p.toLowerCase()) || common.includes(base);
    if (isCommon) bits = Math.min(bits, 12);
    if (/(.)\1{2,}/.test(p)) bits -= 8;
    if (hasSeq(p)) bits -= 10;
    bits = Math.max(0, bits);
    const seconds = Math.pow(2, bits) / 2 / 1e10;
    const [word, color, cls] = rate(bits);
    time.textContent = human(seconds);
    label.textContent = word; label.style.color = color;
    bar.style.width = Math.min(100, Math.max(4, bits / 100 * 100)) + '%';
    bar.style.background = color;
    box.className = 'toy pw ' + cls;
    const t = [];
    if (isCommon) t.push("That one's on every attacker's list of common passwords.");
    if (p.length < 12) t.push('Make it longer. Length beats everything else.');
    if (hasSeq(p)) t.push('Skip keyboard runs and sequences like "1234" or "qwer".');
    if (!(upper && lower && digit && sym) && p.length < 16) t.push('Mix in ' + [!upper && 'capitals', !digit && 'numbers', !sym && 'symbols'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' or $1') + '.');
    if (!t.length) t.push('Nice. A long passphrase like this plus a password manager is the move.');
    tips.innerHTML = t.slice(0, 2).map((x) => '<li>' + x + '</li>').join('');
  };
  input.addEventListener('input', update);
  box.querySelector('.pw-eye').addEventListener('click', (e) => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-pressed', String(show));
    e.currentTarget.textContent = show ? 'Hide' : 'Show';
  });
  update();
})();

// Self-destruct: the page crumbles, falls, then puts itself back together
(() => {
  const btn = document.getElementById('selfDestruct');
  if (!btn) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy = false;
  const overlay = document.createElement('div');
  overlay.className = 'sd-overlay';
  overlay.setAttribute('aria-live', 'assertive');

  const pieces = () => {
    const sel = '.topbar, .hero-text > *, .name-band, .section-label, .about-lead, .otc-head, .otc-photo, .skills-head, .hex-board > div, .stack-head, .xp-item, .edu-degree, .projects-empty, .ph-bar, .ph-mail, .ph-actions, .ph-result, .toy, .vb, .play-sub, .cta-title, .cta-sub, .cta-row > *, .putt-head, .putt-green, .footer > *, .hud';
    const all = [...document.querySelectorAll(sel)];
    const vh = innerHeight;
    return all.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -40 || r.top > vh + 40 || r.width === 0) return false;
      return !all.some((o) => o !== el && o.contains(el));
    });
  };

  const say = (html) => { overlay.innerHTML = html; };
  btn.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    document.documentElement.appendChild(overlay);
    overlay.className = 'sd-overlay show';
    const steps = [3, 2, 1];
    let i = 0;
    const step = () => {
      say('<b>Self-destruct in</b><span>' + steps[i] + '</span>');
      if (!calm) document.body.classList.add('sd-shake');
      i++;
      if (i < steps.length) { setTimeout(step, 800); return; }
      setTimeout(() => {
        overlay.className = 'sd-overlay';
        document.body.classList.remove('sd-shake');
        boom();
      }, 800);
    };
    step();
  });

  const boom = () => {
    const els = pieces();
    // It only runs when someone presses the button, so it plays even with reduced motion on (minus the shake)
    const st = els.map((el) => ({ el, x: 0, y: 0, r: 0, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 2, vr: (Math.random() - 0.5) * 9, delay: Math.random() * 220 }));
    els.forEach((el) => { el.style.transition = 'none'; el.style.willChange = 'transform'; });
    document.documentElement.classList.add('sd-falling');
    const t0 = performance.now();
    let lastT = t0;
    const fall = (now) => {
      const k = Math.min(3, (now - lastT) / 16.67); lastT = now;
      for (const p of st) {
        if (now - t0 < p.delay) continue;
        p.vy += 0.55 * k; p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k;
        p.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) rotate(' + p.r + 'deg)';
      }
      if (now - t0 < 2200) requestAnimationFrame(fall);
      else {
        overlay.className = 'sd-overlay show';
        say('<b>Oops.</b><span class="small">Rebuilding…</span>');
        setTimeout(() => {
          st.forEach((p, i) => {
            p.el.style.transition = 'transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) ' + (i * 25) + 'ms';
            p.el.style.transform = '';
          });
          overlay.className = 'sd-overlay';
          setTimeout(() => {
            els.forEach((el) => { el.style.transition = ''; el.style.willChange = ''; });
            document.documentElement.classList.remove('sd-falling');
            finish();
          }, 900 + els.length * 25);
        }, 1100);
      }
    };
    requestAnimationFrame(fall);
  };
  const finish = () => {
    overlay.remove();
    busy = false;
    btn.textContent = 'Seriously, do not press';
  };
})();

// Beach volleyball: you vs the computer, first to 7
(() => {
  const box = document.getElementById('volley');
  if (!box) return;
  const cv = box.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const overlay = box.querySelector('.vb-overlay');
  const oTitle = overlay.querySelector('.vb-title');
  const oHelp = overlay.querySelector('.vb-help');
  const oBtn = overlay.querySelector('button');
  // the court is drawn in a fixed 800x360 space and scaled to fit
  const VW = 800, VH = 360, GROUND = 322, NET_X = 400, NET_TOP = 200, NET_W = 8, BR = 13, PR = 31, WIN = 7;
  const G = 0.3, PG = 0.85, JUMP = 13.5, MAXV = 14.5;
  let W = 0, dpr = 1, scale = 1, raf = 0, last = 0, visible = false;
  const mk = (x, min, max, speed) => ({ x, y: GROUND, vx: 0, vy: 0, min, max, speed, home: x });
  const you = mk(200, PR, NET_X - NET_W / 2 - PR, 6.4);
  const cpu = mk(600, NET_X + NET_W / 2 + PR, VW - PR, 5.4);
  const ball = { x: 200, y: 90, vx: 0, vy: 0, a: 0 };
  const keys = { left: false, right: false, jump: false };
  let score = [0, 0], state = 'idle', server = 0, msg = '', msgUntil = 0, cpuJumpCool = 0;

  const resize = () => {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; scale = W / VW;
    cv.width = W * dpr; cv.height = W * (VH / VW) * dpr;
    draw();
  };

  const serve = () => {
    you.x = you.home; cpu.x = cpu.home;
    for (const p of [you, cpu]) { p.y = GROUND; p.vx = p.vy = 0; }
    ball.x = server === 0 ? you.home - 6 : cpu.home + 6;
    ball.y = 70; ball.vx = 0; ball.vy = 0;
  };
  const show = (title, help, btn) => {
    oTitle.textContent = title; oHelp.innerHTML = help; oBtn.textContent = btn;
    overlay.hidden = false;
  };
  const start = () => {
    if (state === 'over' || state === 'idle') { score = [0, 0]; server = 0; serve(); }
    state = 'play'; overlay.hidden = true;
    box.classList.add('active');
    loop();
  };
  const pause = () => {
    if (state !== 'play') return;
    state = 'paused';
    keys.left = keys.right = keys.jump = false;
    box.classList.remove('active');
    show('Paused', 'Score ' + score[0] + ' – ' + score[1], 'Resume');
  };
  oBtn.addEventListener('click', (e) => { e.stopPropagation(); start(); });
  cv.addEventListener('click', () => { if (state !== 'play') start(); });
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) pause(); });

  // keyboard: only grabbed while a game is running, so the page scrolls normally otherwise
  const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
  addEventListener('keydown', (e) => {
    if (state !== 'play' || !map[e.key]) return;
    e.preventDefault(); keys[map[e.key]] = true;
  });
  addEventListener('keyup', (e) => { if (map[e.key]) keys[map[e.key]] = false; });
  // touch buttons
  box.querySelectorAll('[data-vb]').forEach((b) => {
    const k = b.dataset.vb;
    const on = (e) => { e.preventDefault(); if (state !== 'play') start(); keys[k] = true; b.classList.add('down'); };
    const off = () => { keys[k] = false; b.classList.remove('down'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
  });

  const movePlayer = (p, k) => {
    p.x = Math.max(p.min, Math.min(p.max, p.x + p.vx * k));
    p.vy += PG * k; p.y += p.vy * k;
    if (p.y > GROUND) { p.y = GROUND; p.vy = 0; }
  };
  const brain = (k) => {
    let tx = cpu.home;
    if (ball.x > NET_X - 60 || ball.vx > 0) {
      // where will the ball come down to head height?
      let bx = ball.x, by = ball.y, vx = ball.vx, vy = ball.vy;
      for (let i = 0; i < 160 && !(vy > 0 && by > GROUND - 75); i++) {
        vy += G; bx += vx; by += vy;
        if (bx < BR) { bx = BR; vx = -vx; }
        if (bx > VW - BR) { bx = VW - BR; vx = -vx; }
      }
      if (bx > NET_X) tx = bx + 16; // stand just behind it so the hit goes back over the net
    }
    const dx = tx - cpu.x;
    cpu.vx = Math.abs(dx) < 5 ? 0 : Math.sign(dx) * cpu.speed;
    cpuJumpCool -= k;
    const close = Math.abs(ball.x - cpu.x) < 50 && ball.x > NET_X && ball.y > NET_TOP - 70 && ball.y < GROUND - 80 && ball.vy > -1;
    if (close && cpu.y >= GROUND && cpuJumpCool <= 0 && Math.random() < 0.18) { cpu.vy = -JUMP; cpuJumpCool = 40; }
  };
  const bump = (p) => {
    const cx = p.x, cy = p.y - 40;
    const dx = ball.x - cx, dy = ball.y - cy, d = Math.hypot(dx, dy);
    if (d >= PR + BR || d === 0) return;
    const nx = dx / d, ny = dy / d;
    ball.x = cx + nx * (PR + BR); ball.y = cy + ny * (PR + BR);
    const rvx = ball.vx - p.vx, rvy = ball.vy - p.vy, dot = rvx * nx + rvy * ny;
    if (dot < 0) { ball.vx = rvx - 2 * dot * nx + p.vx * 0.55; ball.vy = rvy - 2 * dot * ny + p.vy * 0.55; }
    if (ny < 0.5 && ball.vy > -6) ball.vy = -6 - Math.random() * 2.5;
    const sp = Math.hypot(ball.vx, ball.vy), want = Math.min(MAXV, Math.max(9.5, sp));
    ball.vx *= want / sp; ball.vy *= want / sp;
  };
  const netHit = () => {
    const x0 = NET_X - NET_W / 2, x1 = NET_X + NET_W / 2;
    const cx = Math.max(x0, Math.min(ball.x, x1)), cy = Math.max(NET_TOP, Math.min(ball.y, GROUND));
    let nx = ball.x - cx, ny = ball.y - cy; const d = Math.hypot(nx, ny);
    if (d >= BR) return;
    if (d === 0) { nx = ball.x < NET_X ? -1 : 1; ny = 0; } else { nx /= d; ny /= d; }
    ball.x = cx + nx * BR; ball.y = cy + ny * BR;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) { ball.vx -= 1.8 * dot * nx; ball.vy -= 1.8 * dot * ny; }
  };
  const point = (winner) => {
    score[winner]++;
    server = winner;
    if (score[winner] >= WIN) {
      state = 'over';
      box.classList.remove('active');
      show(winner === 0 ? 'You win! 🏐' : 'CPU wins this one', 'Final score ' + score[0] + ' – ' + score[1], 'Play again');
      return;
    }
    state = 'point';
    msg = winner === 0 ? 'Your point!' : 'CPU point';
    msgUntil = performance.now() + 1100;
  };

  const step = (k, now) => {
    if (state === 'point') {
      if (now > msgUntil) { serve(); state = 'play'; }
      return;
    }
    if (state !== 'play') return;
    you.vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    you.vx *= you.speed;
    if (keys.jump && you.y >= GROUND) you.vy = -JUMP;
    brain(k);
    movePlayer(you, k); movePlayer(cpu, k);
    // sub-steps keep a fast ball from tunnelling through heads or the net
    const n = Math.max(1, Math.ceil(Math.hypot(ball.vx, ball.vy) * k / 5));
    for (let i = 0; i < n; i++) {
      ball.vy += G * k / n;
      ball.x += ball.vx * k / n; ball.y += ball.vy * k / n;
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * 0.9; }
      if (ball.x > VW - BR) { ball.x = VW - BR; ball.vx = -Math.abs(ball.vx) * 0.9; }
      bump(you); bump(cpu); netHit();
      if (ball.y + BR >= GROUND) { ball.y = GROUND - BR; point(ball.x < NET_X ? 1 : 0); return; }
    }
    ball.a += ball.vx * 0.04 * k;
  };

  // ---------- drawing ----------
  const person = (p, shirt, hair, mine) => {
    const x = p.x, y = p.y, air = p.y < GROUND - 1;
    const skin = '#c68b5e';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x, GROUND + 3, 20 - (GROUND - y) * 0.06, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 8, y); ctx.lineTo(x - 6, y - 24);
    ctx.moveTo(x + 8, y); ctx.lineTo(x + 6, y - 24);
    ctx.stroke();
    ctx.fillStyle = '#23232a';
    ctx.beginPath(); ctx.roundRect(x - 12, y - 30, 24, 10, 4); ctx.fill();
    ctx.fillStyle = shirt;
    ctx.beginPath(); ctx.roundRect(x - 13, y - 55, 26, 30, 9); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.5;
    ctx.beginPath();
    if (air) { ctx.moveTo(x - 10, y - 50); ctx.lineTo(x - 18, y - 80); ctx.moveTo(x + 10, y - 50); ctx.lineTo(x + 18, y - 80); }
    else { ctx.moveTo(x - 11, y - 50); ctx.lineTo(x - 3, y - 30); ctx.moveTo(x + 11, y - 50); ctx.lineTo(x + 3, y - 30); }
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x, y - 67, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hair;
    if (mine) { // curly top
      for (const [hx, hy, r] of [[-8, -73, 5], [-3, -77, 5.5], [3, -77, 5.5], [8, -73, 5], [0, -79, 5]]) { ctx.beginPath(); ctx.arc(x + hx, y + hy, r, 0, Math.PI * 2); ctx.fill(); }
    } else { // cap
      ctx.beginPath(); ctx.arc(x, y - 70, 11.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(x - 15, y - 71, 12, 3.5);
    }
  };
  const draw = (now = 0) => {
    if (!W) return;
    const light = root.dataset.theme === 'light';
    const accent = getComputedStyle(root).getPropertyValue('--accent').trim();
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, light ? '#8fd0ff' : '#121a30'); sky.addColorStop(1, light ? '#e6f6ff' : '#3b2536');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, GROUND);
    ctx.fillStyle = light ? '#ffd166' : '#f3e3c4';
    ctx.beginPath(); ctx.arc(light ? 690 : 110, light ? 64 : 58, light ? 26 : 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light ? '#4aa9de' : '#1c3554'; ctx.fillRect(0, GROUND - 34, VW, 34);
    ctx.fillStyle = light ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 9; i++) ctx.fillRect(((i * 97 + now / 40) % (VW + 60)) - 60, GROUND - 22 + (i % 3) * 7, 34, 2);
    ctx.fillStyle = light ? '#f1d9a1' : '#c4a26a'; ctx.fillRect(0, GROUND, VW, VH - GROUND);
    // net
    ctx.fillStyle = light ? '#ffffff' : '#ececf0';
    ctx.fillRect(NET_X - 2, NET_TOP - 4, 4, GROUND - NET_TOP + 4);
    ctx.strokeStyle = light ? 'rgba(40,40,50,0.35)' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    for (let y = NET_TOP + 8; y < NET_TOP + 70; y += 8) { ctx.beginPath(); ctx.moveTo(NET_X - NET_W / 2, y); ctx.lineTo(NET_X + NET_W / 2, y); ctx.stroke(); }
    ctx.fillStyle = accent; ctx.fillRect(NET_X - NET_W / 2 - 1, NET_TOP - 4, NET_W + 2, 6);
    // ball shadow, players, ball
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    const sh = Math.max(4, 13 - (GROUND - ball.y) * 0.03);
    ctx.beginPath(); ctx.ellipse(ball.x, GROUND + 3, sh, 3, 0, 0, Math.PI * 2); ctx.fill();
    person(you, accent, '#1a1410', true);
    person(cpu, '#3a7bd5', '#1f4f99', false);
    ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(ball.a);
    ctx.fillStyle = '#fff7df'; ctx.beginPath(); ctx.arc(0, 0, BR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2a33a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, BR, -0.6, 1.4); ctx.stroke();
    ctx.strokeStyle = '#3a7bd5';
    ctx.beginPath(); ctx.arc(-BR * 0.9, -BR * 0.2, BR, -0.9, 0.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, BR, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // score
    ctx.textAlign = 'center';
    ctx.fillStyle = light ? 'rgba(20,20,30,0.75)' : 'rgba(255,255,255,0.85)';
    ctx.font = '600 34px Geist, system-ui, sans-serif';
    ctx.fillText(score[0], NET_X - 46, 48); ctx.fillText(score[1], NET_X + 46, 48);
    ctx.font = '500 11px "Geist Mono", monospace';
    ctx.fillStyle = light ? 'rgba(20,20,30,0.5)' : 'rgba(255,255,255,0.5)';
    ctx.fillText('YOU', NET_X - 46, 64); ctx.fillText('CPU', NET_X + 46, 64);
    if (state === 'point') {
      ctx.font = '600 22px Geist, system-ui, sans-serif';
      ctx.fillStyle = light ? '#14141a' : '#ffffff';
      ctx.fillText(msg, NET_X, 128);
    }
  };

  const frame = (now) => {
    const k = Math.min(2.5, (now - last) / 16.67); last = now;
    step(k, now); draw(now);
    raf = visible && (state === 'play' || state === 'point') ? requestAnimationFrame(frame) : 0;
  };
  const loop = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (!visible) pause(); }).observe(cv);
  new ResizeObserver(resize).observe(cv);
  new MutationObserver(() => draw()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  serve();
  show('Beach volleyball', 'You vs the computer, first to 7.<br><kbd>←</kbd> <kbd>→</kbd> to move, <kbd>↑</kbd> or <kbd>Space</kbd> to jump.', 'Play');
})();

// Phone menu
(() => {
  const btn = document.getElementById('menuBtn');
  const nav = document.getElementById('mobileNav');
  const setOpen = (open) => {
    nav.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  btn.addEventListener('click', () => setOpen(nav.hidden));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
})();

// Copy email to clipboard
(() => {
  const toast = document.getElementById('toast');
  let timer;
  const show = (msg) => {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 1800);
  };
  document.querySelectorAll('.copy-email').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.email;
      try {
        await navigator.clipboard.writeText(email);
        show('Email copied ✓');
      } catch (e) {
        window.location.href = 'mailto:' + email;
      }
    });
  });
})();
