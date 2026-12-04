// Light / dark toggle
const root = document.documentElement;
document.getElementById('themeToggle').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
});

// Local time in Easton, PA
const clock = document.getElementById('clock');
const fmt = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' });
const tick = () => { clock.textContent = fmt.format(new Date()); };
tick();
setInterval(tick, 15000);

// Highlight the nav link for the section in view
const navLinks = document.querySelectorAll('.nav a');
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
['about', 'skills', 'experience', 'projects', 'contact'].forEach((id) => observer.observe(document.getElementById(id)));

document.getElementById('year').textContent = new Date().getFullYear();

// Interactive dot-matrix background: dots near the cursor light up and push away,
// faint crosshair lines track the cursor, and clicks send out a ping ripple.
(() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const hudX = document.getElementById('hudX');
  const hudY = document.getElementById('hudY');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GAP = 24;
  const RADIUS = 160;
  const PUSH = 10;

  let w = 0, h = 0, dpr = 1;
  let colors = {};
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  const pings = [];
  let rafId = null;

  function readColors() {
    const s = getComputedStyle(root);
    colors = { dot: s.getPropertyValue('--dot').trim(), accent: s.getPropertyValue('--accent').trim() };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestDraw();
  }

  function draw(now) {
    rafId = null;
    mouse.x += (mouse.tx - mouse.x) * 0.2;
    mouse.y += (mouse.ty - mouse.y) * 0.2;

    for (let i = pings.length - 1; i >= 0; i--) {
      if (now - pings[i].start > 1200) pings.splice(i, 1);
    }

    ctx.clearRect(0, 0, w, h);

    // Crosshair through the cursor
    if (mouse.active) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = colors.accent;
      ctx.fillRect(0, Math.round(mouse.y), w, 1);
      ctx.fillRect(Math.round(mouse.x), 0, 1, h);
    }

    // Dots drift with scroll for a little depth
    const offsetY = -((window.scrollY * 0.3) % GAP);
    for (let y = offsetY; y < h + GAP; y += GAP) {
      for (let x = GAP / 2; x < w; x += GAP) {
        const dx = x - mouse.x;
        const dy = y - mouse.y;
        const d = Math.hypot(dx, dy) || 1;
        let t = d < RADIUS ? 1 - d / RADIUS : 0;
        t *= t;

        // Ping ripple: a ring that expands from each click
        for (const p of pings) {
          const age = (now - p.start) / 1200;
          const ring = age * 520;
          const pd = Math.hypot(x - p.x, y - p.y);
          const band = 1 - Math.abs(pd - ring) / 40;
          if (band > 0) t = Math.max(t, band * (1 - age));
        }

        const px = x + (dx / d) * t * PUSH;
        const py = y + (dy / d) * t * PUSH;
        const size = 1.5 + t * 2;

        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.dot;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
        if (t > 0.02) {
          ctx.globalAlpha = Math.min(1, t * 1.4);
          ctx.fillStyle = colors.accent;
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
        }
      }
    }
    ctx.globalAlpha = 1;

    const settling = Math.abs(mouse.tx - mouse.x) > 0.3 || Math.abs(mouse.ty - mouse.y) > 0.3;
    if (settling || pings.length) requestDraw();
  }

  function requestDraw() {
    if (!rafId) rafId = requestAnimationFrame(draw);
  }

  readColors();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', requestDraw, { passive: true });

  // Redraw in the new colors when the theme changes
  new MutationObserver(() => { readColors(); requestDraw(); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  if (reduceMotion) return;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!mouse.active) { mouse.x = e.clientX; mouse.y = e.clientY; }
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    mouse.active = true;
    hudX.textContent = String(Math.round(e.clientX)).padStart(4, '0');
    hudY.textContent = String(Math.round(e.clientY + window.scrollY)).padStart(4, '0');
    requestDraw();
  });

  document.addEventListener('mouseleave', () => {
    mouse.tx = mouse.ty = -9999;
    mouse.x = mouse.y = -9999;
    mouse.active = false;
    requestDraw();
  });

  window.addEventListener('pointerdown', (e) => {
    pings.push({ x: e.clientX, y: e.clientY, start: performance.now() });
    requestDraw();
  });
})();

// Scroll reveal + stat count-up
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) return;

  const targets = document.querySelectorAll(
    '.hero-text, .portrait, .stats, .section-label, .section-body > *, .log > li, .project'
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
