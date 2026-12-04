// Light / dark toggle
const root = document.documentElement;
document.getElementById('themeToggle').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
});

// Local time in Easton, PA
const clock = document.getElementById('clock');
const fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const tick = () => { clock.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 15000);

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
  const ctx = canvas.getContext('2d');
  const hudX = document.getElementById('hudX');
  const hudY = document.getElementById('hudY');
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
    '.hero-text, .portrait, .stats, .section-label, .section-body > *, .xp-item, .class-grid li, .project'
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

// Tech stack rows: loop the icons sideways (without JS they just wrap)
(() => {
  document.querySelectorAll('.stack-row').forEach((row) => {
    const items = Array.from(row.children);
    const track = document.createElement('div');
    track.className = 'stack-track';
    items.forEach((li) => track.appendChild(li));
    row.appendChild(track);
    row.classList.add('marquee');

    const addCopy = () => items.forEach((li) => {
      const copy = li.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.appendChild(copy);
    });
    // The animation slides the track by half its width, so the track is built from an
    // even number of copies, and each half must be wider than the screen to hide the seam.
    let copies = 1;
    addCopy(); copies++;
    while (track.scrollWidth / 2 < row.clientWidth && copies < 8) { addCopy(); addCopy(); copies += 2; }
    // Same speed for every row, whatever its length (about 2.5s per tile)
    track.style.setProperty('--dur', items.length * (copies / 2) * 2.5 + 's');
  });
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
