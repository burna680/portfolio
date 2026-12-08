import Collapse from 'bootstrap/js/dist/collapse';
import Dropdown from 'bootstrap/js/dist/dropdown';

// Bootstrap's small components retain keyboard navigation and Escape support.
document.querySelectorAll('[data-bs-toggle="dropdown"]').forEach((button) => new Dropdown(button));
const menu = document.querySelector('#top-nav-items');
const menuButton = document.querySelector('#navbar-toggler');
if (menu && menuButton) {
  const collapse = new Collapse(menu, { toggle: false });
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => collapse.hide()));
  menu.addEventListener('keydown', (event) => {
    if (event.target.closest('.dropdown')?.querySelector('.dropdown-menu.show')) return;
    if (event.key === 'Escape' && menu.classList.contains('show')) {
      collapse.hide();
      menuButton.focus();
    }
  });
}

const themeButton = document.querySelector('[data-theme-toggle]');
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.body.dataset.theme = theme;
  themeButton?.setAttribute('aria-pressed', String(theme === 'dark'));
}
setTheme(document.documentElement.dataset.theme);
themeButton?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  try { localStorage.setItem('portfolio-theme', theme); } catch { /* Storage can be unavailable. */ }
});

document.querySelectorAll('[data-filter-group]').forEach((section) => {
  const buttons = section.querySelectorAll('button[data-filter]');
  const cards = section.querySelectorAll('[data-categories]');
  buttons.forEach((button) => button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    buttons.forEach((candidate) => candidate.setAttribute('aria-pressed', String(candidate === button)));
    cards.forEach((card) => {
      card.hidden = filter !== 'all' && !card.dataset.categories.split(/\s+/).includes(filter);
    });
    const status = section.querySelector('[data-filter-status]');
    if (status) status.textContent = `${button.textContent.trim()}: ${[...cards].filter((card) => !card.hidden).length}`;
  }));
});

// Keep the navigation highlight in sync without a continuous scroll handler.
const navLinks = [...document.querySelectorAll('#top-navbar a[href*="#"]')];
const sections = document.querySelectorAll('main section[id]');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      navLinks.forEach((link) => {
        const active = new URL(link.href).hash === `#${entry.target.id}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-15% 0px -65% 0px' });
  sections.forEach((section) => observer.observe(section));
}
