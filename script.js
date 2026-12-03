// Light / dark toggle
const root = document.documentElement;
document.getElementById('themeToggle').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
});

// "More about me" expander
const moreBtn = document.getElementById('moreBtn');
const more = document.getElementById('moreAbout');
moreBtn.addEventListener('click', () => {
  const open = moreBtn.getAttribute('aria-expanded') === 'true';
  moreBtn.setAttribute('aria-expanded', String(!open));
  more.hidden = open;
});

// Highlight the bottom-nav link for the section in view
const navLinks = document.querySelectorAll('.bottom-nav a[href^="#"]');
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
['bio', 'projects', 'contact'].forEach((id) => observer.observe(document.getElementById(id)));

document.getElementById('year').textContent = new Date().getFullYear();
