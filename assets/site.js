import { matchesPublication, readFilters, writeFilters } from './filters.js';

// Keep anchors clear of the header when navigation wraps or text is enlarged.
const header = document.querySelector('.site-header');
const updateHeaderHeight = () => {
  document.documentElement.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`);
};
updateHeaderHeight();
new ResizeObserver(updateHeaderHeight).observe(header);

// Mark the nav link of the section currently being read: the last section whose
// top has passed a line just below the header, or the last one at the page bottom.
const navLinks = [...header.querySelectorAll('nav a[href^="#"]')];
const navSections = navLinks.map(link => document.getElementById(link.hash.slice(1)));
let navFrame = 0;
const updateCurrentNav = () => {
  navFrame = 0;
  const line = header.getBoundingClientRect().height + window.innerHeight * 0.25;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  let current = -1;
  navSections.forEach((section, i) => {
    if (section && section.getBoundingClientRect().top <= line) current = i;
  });
  if (atBottom) current = navSections.length - 1;
  navLinks.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
};
const scheduleNavUpdate = () => { navFrame ||= requestAnimationFrame(updateCurrentNav); };
window.addEventListener('scroll', scheduleNavUpdate, { passive: true });
window.addEventListener('resize', scheduleNavUpdate);
updateCurrentNav();

// Fade the bottom edge of a scroll window while more content lies below it,
// since overlay scrollbars give no hint that the window scrolls.
const scrollWindows = [...document.querySelectorAll('.news-scroll, .publication-scroll')];
const updateScrollHint = element => {
  element.toggleAttribute('data-more', element.scrollTop + element.clientHeight < element.scrollHeight - 2);
};
for (const element of scrollWindows) {
  updateScrollHint(element);
  element.addEventListener('scroll', () => updateScrollHint(element), { passive: true });
  new ResizeObserver(() => updateScrollHint(element)).observe(element);
  element.addEventListener('toggle', () => updateScrollHint(element), true);
}

// Filters are on/off toggles; with none active, every paper shows.
const filterPanel = document.querySelector('#publication-filters');
const buttons = [...filterPanel.querySelectorAll('button')];
const clearButton = document.querySelector('#clear-filters');
const publications = [...document.querySelectorAll('.publication')].map(element => ({
  element,
  selected: element.dataset.selected === 'true',
  tags: element.dataset.tags.split('|'),
}));
let filters = readFilters(location.search);

function applyFilters(updateURL = false) {
  let count = 0;
  for (const publication of publications) {
    const visible = matchesPublication(publication, filters);
    publication.element.hidden = !visible;
    if (visible) count++;
  }
  for (const button of buttons) {
    const active = button.dataset.filter === 'selected' ? filters.selected : filters.tags.includes(button.dataset.tag);
    button.setAttribute('aria-pressed', String(active));
  }
  const filtered = filters.selected || filters.tags.length > 0;
  document.querySelector('#publication-count').textContent = filtered ? `${count} of ${publications.length} publications` : `${publications.length} publications`;
  clearButton.hidden = !filtered;
  document.querySelector('#empty-results').hidden = count !== 0;
  scrollWindows.forEach(updateScrollHint);
  if (updateURL) {
    document.querySelector('#publications').scrollTop = 0;
    history.replaceState(null, '', writeFilters(new URL(location.href), filters));
  }
}

function clearFilters() {
  filters = { selected: false, tags: [] };
  applyFilters(true);
  buttons[0].focus();
}

filterPanel.hidden = false;
filterPanel.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.filter === 'selected') filters.selected = !filters.selected;
  else {
    const tag = button.dataset.tag;
    filters.tags = filters.tags.includes(tag) ? filters.tags.filter(t => t !== tag) : [...filters.tags, tag];
  }
  applyFilters(true);
});
clearButton.addEventListener('click', clearFilters);
document.querySelector('#reset-filters').addEventListener('click', clearFilters);
window.addEventListener('popstate', () => {
  filters = readFilters(location.search);
  applyFilters();
});
applyFilters();

// Keep disclosure controls in the shared action row while retaining native
// details/summary access when JavaScript is unavailable. Only one paper panel
// is open at a time, and the clicked paper stays put when another one closes.
const disclosureButtons = [...document.querySelectorAll('.disclosure-button')];
const panelOf = button => document.getElementById(button.getAttribute('aria-controls'));
const scrollerOf = element => element.closest('.publication-scroll');
for (const button of disclosureButtons) {
  const panel = panelOf(button);
  panel.querySelector('summary').hidden = true;
  button.hidden = false;
  button.setAttribute('aria-expanded', String(panel.open));
  button.addEventListener('click', () => {
    const opening = !panel.open;
    const top = button.getBoundingClientRect().top;
    if (opening) {
      for (const other of disclosureButtons) {
        if (other !== button) panelOf(other).open = false;
      }
    }
    panel.open = opening;
    const shift = button.getBoundingClientRect().top - top;
    const scroller = scrollerOf(button);
    if (shift && scroller && scroller.scrollHeight > scroller.clientHeight) scroller.scrollTop += shift;
    else if (shift) window.scrollBy(0, shift);
  });
  panel.addEventListener('toggle', () => {
    button.setAttribute('aria-expanded', String(panel.open));
  });
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    panel.open = false;
    button.focus();
  });
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !event.target.classList?.contains('disclosure-button')) return;
  panelOf(event.target).open = false;
});

for (const button of document.querySelectorAll('.copy-button')) {
  const label = button.querySelector('span');
  let reset;
  const flash = (text, ms) => {
    label.textContent = text;
    clearTimeout(reset);
    reset = setTimeout(() => { label.textContent = 'Copy'; }, ms);
  };
  button.hidden = false;
  button.addEventListener('click', async () => {
    const citation = document.getElementById(button.dataset.citation);
    try {
      await navigator.clipboard.writeText(citation.textContent);
      flash('Copied ✓', 2000);
    } catch {
      flash('Selected, press Ctrl/⌘+C', 5000);
      const range = document.createRange();
      range.selectNodeContents(citation);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });
}
// Keep incoming links from the former homepage useful.
const legacyAnchors = { biography: 'education', publications: 'research', projects: 'research', home: 'about',
  // Paper anchors used to be hyphenated; they are now the Zotero BibTeX keys.
  'xu-2026-ttcbf': 'xu2026ttcbf',
  'beerwerth-2026-zeroshot': 'beerwerth2026zeroshot',
  'xu-2026-safety': 'xu2026safety',
  'xu-2026-smallscale': 'xu2026smallscale',
  'xu-2025-learningbased': 'xu2025learningbased',
  'xu-2025-realtime': 'xu2025realtime',
  'mokhtarian-2024-survey': 'mokhtarian2024survey',
  'schafer-2024-educational': 'schafer2024educational',
  'scheffe-2024-limiting': 'scheffe2024limiting',
  'xu-2024-sigmarl': 'xu2024sigmarl' };
if (legacyAnchors[location.hash.slice(1)]) {
  location.replace(`${location.pathname}${location.search}#${legacyAnchors[location.hash.slice(1)]}`);
}
// A shared link to a publication should reveal it even when a filter is present.
const linkedPaper = document.getElementById(location.hash.slice(1));
if (linkedPaper?.classList.contains('publication') && linkedPaper.hidden) {
  filters = { type: 'all', tag: 'all' };
  applyFilters(true);
  linkedPaper.scrollIntoView();
}

if (linkedPaper instanceof HTMLDetailsElement) {
  linkedPaper.open = true;
}

// Award and thesis details are native disclosures that expand inline on click or Enter; Escape closes them.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const details of document.querySelectorAll('.award-details[open]')) details.open = false;
});

// Start the lab clip once, when half of it first scrolls into view; it then stops on its last frame.
const labClip = document.querySelector('.lab-clip video');
if (labClip && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    labClip.play().catch(() => {});
  }, { threshold: 0.5 });
  observer.observe(labClip);
}
