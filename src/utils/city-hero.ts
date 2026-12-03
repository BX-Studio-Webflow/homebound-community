/**
 * City / Hero V2: photo carousel + thumbnail strip with progress dots (Figma 4247:6558), agent row
 * fallback, "Floor plan(s)" plural, and the custom "I'm interested in" select (Figma 4113:2663).
 * Ported from the Webflow "City / Hero" code embed.
 *
 * Native state classes: `ct_gallery-item is-active`, `ct_hero-ctrl is-disabled`, `ct_hero-dot is-active`,
 * `ct_hero-agent is-hidden`, `ct_select-*` (registered in the City / Find Home style holder).
 *
 * Shared state with the full-screen gallery (cities.ts): {@link CtHeroGallery} on `window.ctHeroGallery`
 * plus the document event `ct-gallery:change` ({@link CtGalleryChangeDetail}). The hero image carries
 * `data-ct-slide` / `data-ct-gallery-index`. Slide 0 = Hero Image (cover); slide n = n-th Hero Gallery
 * image (galleryIndex = n - 1, -1 for the cover).
 */

/** Shared carousel state exposed on `window.ctHeroGallery`. */
export interface CtHeroGallery {
  /** Current hero slide: 0 = cover (Hero Image), n = n-th Hero Gallery image. */
  slide: number;
  /** Index into `img[dev-target="ct-gallery-thumb"]` (= slide - 1, -1 for the cover). */
  galleryIndex: number;
  /** Total slides, cover included. */
  count: number;
  /** Move the hero without re-emitting `ct-gallery:change`. */
  go: (slide: number) => void;
}

export interface CtGalleryChangeDetail {
  slide?: number;
  galleryIndex?: number;
  src?: string;
  source?: 'hero' | 'lightbox' | string;
}

/** Fired by the hero (`source: 'hero'`) and by the lightbox (`source: 'lightbox'`) on every photo change. */
export const CHANGE_EVENT = 'ct-gallery:change';
export const HERO_SELECTOR = '[dev-target="ct-hero-image"]';

declare global {
  interface Window {
    ctHeroGallery?: CtHeroGallery;
    __ctHeroInit?: boolean;
  }
}

const MAX_DOTS = 5;

const isActivation = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';
const onKey =
  (fn: () => void) =>
  (e: KeyboardEvent): void => {
    if (isActivation(e)) {
      e.preventDefault();
      fn();
    }
  };

/* ─── Carousel ──────────────────────────────────────────────────────────── */

interface Slide {
  src: string;
  alt: string;
}

function initCarousel(): void {
  const TAG = '[ct-hero]';
  const page = document.querySelector<HTMLElement>('.ct_page');
  if (!page || getComputedStyle(page).display === 'none') return;
  const hero = page.querySelector<HTMLImageElement>(HERO_SELECTOR);
  if (!hero) {
    console.error(TAG, 'hero image not found');
    return;
  }

  /* Agent row: hide when the city has no Sales Agent (e.g. Denver) */
  const agentRow = page.querySelector<HTMLElement>('.ct_hero-agent');
  if (agentRow) {
    const nameEl = agentRow.querySelector('.ct_hero-agent-name > div:last-child');
    if (!nameEl || !(nameEl.textContent ?? '').trim()) agentRow.classList.add('is-hidden');
  } else console.error(TAG, 'agent row not found');

  /* Thumbnail strip: the CMS list (Hero Gallery) sits outside the component; move it into the track.
     No-op once the list is dragged into the hero Slot in the Designer. */
  const track = page.querySelector<HTMLElement>('.ct_hero-thumbs');
  const galleryList = page.querySelector<HTMLElement>('[dev-target="ct-gallery"]');
  if (!track) console.error(TAG, 'thumbnail track (.ct_hero-thumbs) not found');
  else if (galleryList && !track.contains(galleryList)) track.appendChild(galleryList);
  const listEl = track?.querySelector<HTMLElement>('.ct_gallery-list') ?? null;

  const controls = page.querySelector<HTMLElement>('.ct_hero-arrows');
  const prev = page.querySelector<HTMLElement>('[dev-target="ct-hero-prev"]');
  const next = page.querySelector<HTMLElement>('[dev-target="ct-hero-next"]');
  const dotsEl = page.querySelector<HTMLElement>('.ct_hero-dots');
  if (!dotsEl) console.error(TAG, 'progress dots (.ct_hero-dots) not found');
  const items = Array.from(page.querySelectorAll<HTMLElement>('.ct_gallery-item'));

  // slide 0 = Hero Image, then each Hero Gallery image
  const slides: Slide[] = [];
  if (hero.getAttribute('src'))
    slides.push({ src: hero.currentSrc || hero.src, alt: hero.getAttribute('alt') ?? '' });
  const itemSlide = items.map((item) => {
    const img = item.querySelector('img');
    if (!img || !img.getAttribute('src')) return -1;
    slides.push({ src: img.src, alt: img.getAttribute('alt') ?? '' });
    return slides.length - 1;
  });

  if (slides.length < 2) {
    if (controls) controls.style.display = 'none';
    if (track) track.style.display = 'none';
    return;
  }

  // Progress dots: at most 5, as a window that follows the current photo (each dot is a real photo)
  const dots: HTMLElement[] = [];
  if (dotsEl) {
    dotsEl.innerHTML = '';
    dotsEl.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < Math.min(slides.length, MAX_DOTS); i++) {
      const dot = document.createElement('div');
      dot.className = 'ct_hero-dot';
      dotsEl.appendChild(dot);
      dots.push(dot);
    }
  }
  const dotStart = (n: number): number =>
    Math.max(0, Math.min(slides.length - dots.length, n - Math.floor(dots.length / 2)));

  let current = 0;
  const cache: Record<string, HTMLImageElement> = {};
  // Shared state: cities.ts (full-screen gallery) reads api.slide when it opens and calls
  // api.go(slide) / dispatches "ct-gallery:change" with source "lightbox" when the user moves in it.
  const api: CtHeroGallery = {
    slide: 0,
    galleryIndex: -1,
    count: slides.length,
    go: (slide) => show(slide, 'external'),
  };
  window.ctHeroGallery = api;
  document.addEventListener(CHANGE_EVENT, (e) => {
    const d = (e as CustomEvent<CtGalleryChangeDetail>).detail ?? {};
    if (d.source === 'hero') return;
    const target =
      typeof d.slide === 'number'
        ? d.slide
        : typeof d.galleryIndex === 'number'
          ? d.galleryIndex + 1
          : null;
    if (target !== null && target !== current) show(target, 'external');
  });

  function preload(n: number): void {
    const s = slides[n];
    if (s && !cache[s.src]) {
      cache[s.src] = new Image();
      cache[s.src].src = s.src;
    }
  }
  function scrollStrip(item: HTMLElement | undefined): void {
    if (!listEl || !track || !item) return;
    const max = Math.max(0, listEl.scrollWidth - track.clientWidth);
    const x = Math.min(
      max,
      Math.max(0, item.offsetLeft - (track.clientWidth - item.offsetWidth) / 2)
    );
    listEl.style.transform = 'translateX(' + -x + 'px)';
  }
  function show(n: number, source?: 'hero' | 'external'): void {
    current = Math.max(0, Math.min(slides.length - 1, n));
    const s = slides[current];
    hero!.removeAttribute('srcset');
    hero!.removeAttribute('sizes');
    hero!.src = s.src;
    hero!.alt = s.alt;
    let activeItem: HTMLElement | undefined;
    items.forEach((item, k) => {
      const on = itemSlide[k] === current;
      item.classList.toggle('is-active', on);
      item.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) activeItem = item;
    });
    scrollStrip(activeItem ?? items[0]);
    const ds = dotStart(current);
    dots.forEach((d, k) => {
      d.classList.toggle('is-active', ds + k === current);
      d.dataset.ctSlide = String(ds + k);
    });
    hero!.setAttribute('data-ct-slide', String(current));
    hero!.setAttribute('data-ct-gallery-index', String(current - 1));
    api.slide = current;
    api.galleryIndex = current - 1;
    if (source !== 'external') {
      const detail: CtGalleryChangeDetail = {
        slide: current,
        galleryIndex: current - 1,
        src: s.src,
        source: source ?? 'hero',
      };
      document.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail }));
    }
    if (controls)
      controls.setAttribute('aria-label', 'Photo ' + (current + 1) + ' of ' + slides.length);
    if (prev) {
      prev.classList.toggle('is-disabled', current === 0);
      prev.setAttribute('aria-disabled', current === 0 ? 'true' : 'false');
    }
    if (next) {
      const last = current === slides.length - 1;
      next.classList.toggle('is-disabled', last);
      next.setAttribute('aria-disabled', last ? 'true' : 'false');
    }
    preload(current + 1);
    preload(current - 1);
  }
  const step = (d: number) => (): void => show(current + d);

  if (prev) {
    prev.addEventListener('click', step(-1));
    prev.addEventListener('keydown', onKey(step(-1)));
  } else console.error(TAG, 'prev button not found');
  if (next) {
    next.addEventListener('click', step(1));
    next.addEventListener('keydown', onKey(step(1)));
  } else console.error(TAG, 'next button not found');
  if (dotsEl)
    dotsEl.addEventListener('click', (e) => {
      const d = (e.target as HTMLElement).closest<HTMLElement>('.ct_hero-dot');
      const slide = Number(d?.dataset.ctSlide);
      if (d && Number.isFinite(slide)) {
        e.stopPropagation();
        show(slide);
      }
    });

  items.forEach((item, k) => {
    if (itemSlide[k] < 0) return;
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      show(itemSlide[k]);
    });
    item.addEventListener(
      'keydown',
      onKey(() => show(itemSlide[k]))
    );
  });

  show(0);
}

/* ─── "Floor plan(s)" plural ────────────────────────────────────────────── */

function initPlural(): void {
  const TAG = '[ct-plural]';
  const label = document.querySelector<HTMLElement>('[dev-target="ct-hero-stat-label"]');
  if (!label) {
    console.error(TAG, 'floor plans label not found');
    return;
  }
  const num = document.querySelector<HTMLElement>('[dev-target="ct-hero-stat-number"]');
  if (!num) {
    console.error(TAG, 'floor plans number not found');
    return;
  }
  const update = (): void => {
    const n = parseInt((num.textContent ?? '').replace(/[^\d]/g, ''), 10);
    label.textContent = n === 1 ? 'Floor plan' : 'Floor plans';
  };
  update();
  new MutationObserver(update).observe(num, {
    childList: true,
    characterData: true,
    subtree: true,
  });
}

/* ─── "I'm interested in…" custom select (Figma Select Menu 4131:3282) ──── */

const CARET =
  '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor"/></svg>';
const CHECK =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.3 6.5 11.2 12.5 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Custom menu at every breakpoint (per design review). The native `<select>` stays in the form for submission. */
function initSelect(): void {
  const TAG = '[ct-select]';
  const select = document.querySelector<HTMLSelectElement>('.ct_page select.ct_hero-select');
  if (!select) {
    console.error(TAG, 'hero select (.ct_hero-select) not found');
    return;
  }
  const d = (tag: string, cls: string): HTMLElement => {
    const n = document.createElement(tag);
    n.className = cls;
    return n;
  };

  const wrap = d('div', 'ct_select');
  const trigger = d('div', 'ct_select-trigger');
  const valueEl = d('div', 'ct_select-value');
  const caret = d('div', 'ct_select-caret');
  const menu = d('div', 'ct_select-menu');
  const opts: HTMLElement[] = [];
  let active = -1;

  function sync(): void {
    const o = select!.options[select!.selectedIndex];
    const empty = !o || !o.value;
    valueEl.textContent = o ? o.text : '';
    valueEl.classList.toggle('is-placeholder', empty);
    opts.forEach((row) => {
      const on = row.dataset.value === select!.value && !empty;
      row.classList.toggle('is-selected', on);
      row.setAttribute('aria-selected', on ? 'true' : 'false');
      const check = row.querySelector('.ct_select-check');
      if (check) check.innerHTML = on ? CHECK : '';
    });
  }
  function focusOpt(i: number): void {
    active = Math.max(0, Math.min(opts.length - 1, i));
    opts[active]?.focus();
  }
  function setOpen(on: boolean): void {
    menu.classList.toggle('is-open', on);
    trigger.classList.toggle('is-open', on);
    caret.classList.toggle('is-open', on);
    trigger.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) {
      active = Math.max(
        0,
        opts.findIndex((r) => r.classList.contains('is-selected'))
      );
      focusOpt(active);
    }
  }
  function choose(row: HTMLElement): void {
    select!.value = row.dataset.value ?? '';
    select!.dispatchEvent(new Event('change', { bubbles: true }));
    sync();
    setOpen(false);
    trigger.focus();
  }

  select.parentNode?.insertBefore(wrap, select);
  wrap.appendChild(select);
  select.classList.add('ct_select-native');
  select.setAttribute('tabindex', '-1');
  select.setAttribute('aria-hidden', 'true');
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('tabindex', '0');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', select.getAttribute('aria-label') ?? 'I’m interested in');
  caret.innerHTML = CARET;
  trigger.appendChild(valueEl);
  trigger.appendChild(caret);
  menu.setAttribute('role', 'listbox');
  Array.from(select.options).forEach((o) => {
    if (!o.value) return;
    const row = d('div', 'ct_select-opt');
    row.dataset.value = o.value;
    row.setAttribute('role', 'option');
    row.setAttribute('tabindex', '-1');
    const l = d('div', 'ct_select-opt-label');
    l.textContent = o.text;
    row.appendChild(l);
    row.appendChild(d('div', 'ct_select-check'));
    row.addEventListener('click', () => choose(row));
    menu.appendChild(row);
    opts.push(row);
  });
  wrap.appendChild(trigger);
  wrap.appendChild(menu);
  trigger.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
  trigger.addEventListener('keydown', (e) => {
    if (isActivation(e) || e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
    }
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusOpt(active + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusOpt(active - 1);
    } else if (isActivation(e)) {
      e.preventDefault();
      if (opts[active]) choose(opts[active]);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      if (e.key === 'Escape') trigger.focus();
    }
  });
  select.addEventListener('change', sync);
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target as Node) && menu.classList.contains('is-open')) setOpen(false);
  });
  select.form?.addEventListener('reset', () => {
    setTimeout(sync, 0);
  });
  sync();
}

export interface CityHeroOptions {
  /** Build the custom "I'm interested in" select (City hero only; the Community hero has none). */
  select?: boolean;
}

function init(options: CityHeroOptions): void {
  if (window.__ctHeroInit) return;
  // A legacy inline embed already owns the carousel; never run two.
  if (window.ctHeroGallery) return;
  window.__ctHeroInit = true;
  initCarousel();
  initPlural();
  if (options.select) initSelect();
}

/**
 * Boots the hero carousel, plural label and (optionally) the custom select. Runs synchronously
 * when the DOM is ready, so `window.ctHeroGallery` exists before anything that follows it.
 */
export function initCityHero(options: CityHeroOptions = {}): void {
  const run = (): void => init(options);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
}
