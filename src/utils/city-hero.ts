/**
 * City / Hero V2: photo carousel + thumbnail strip with progress dots (Figma 4247:6558), agent row
 * fallback and "Floor plan(s)" plural. Ported from the Webflow "City / Hero" code embed.
 *
 * Native state classes: `ct_gallery-item is-active`, `ct_hero-ctrl is-disabled`, `ct_hero-dot is-active`,
 * `ct_hero-agent is-hidden`.
 *
 * Shared state with the full-screen gallery (cities.ts): {@link CtHeroGallery} on `window.ctHeroGallery`
 * plus the document event `ct-gallery:change` ({@link CtGalleryChangeDetail}). The hero image carries
 * `data-ct-slide` / `data-ct-gallery-index`. Slide 0 = Hero Image (cover); slide n = n-th Hero Gallery
 * image (galleryIndex = n - 1, -1 for the cover).
 */

/** Shared carousel state exposed on `window.ctHeroGallery`. */
export interface CtHeroGallery {
  /** Current hero slide: 0 = cover (or video when hasVideo is true), then Hero Gallery images. */
  slide: number;
  /** Index into `img[dev-target="ct-gallery-thumb"]`. */
  galleryIndex: number;
  /** Total slides, cover (and optional video) included. */
  count: number;
  /** True when slide 0 is an injected hero video. */
  hasVideo?: boolean;
  /** Move the hero without re-emitting `ct-gallery:change`. */
  go: (slide: number) => void;
}

export interface HeroVideoSlideConfig {
  enabled: boolean;
  pathname: string;
  videoUrl: string;
  title: string;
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
  videoUrl?: string;
}

function createHeroVideo(hero: HTMLImageElement, config: HeroVideoSlideConfig): HTMLVideoElement | null {
  const parent = hero.parentElement;
  if (!parent) return null;
  if (getComputedStyle(parent).position === 'static') {
    parent.style.position = 'relative';
  }
  const video = document.createElement('video');
  video.className = 'ct_hero-video';
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.autoplay = true;
  video.setAttribute('aria-label', config.title);
  video.style.cssText =
    'position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:1;';

  const source = document.createElement('source');
  source.src = config.videoUrl;
  source.type = 'video/mp4';
  video.append(source);
  parent.append(video);
  return video;
}

function initCarousel(videoConfigs?: HeroVideoSlideConfig[]): void {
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

  const videoConfig = videoConfigs?.find(
    ({ enabled, pathname }) => enabled && pathname === window.location.pathname
  );
  const videoEl = videoConfig ? createHeroVideo(hero, videoConfig) : null;
  const videoOffset = videoEl ? 1 : 0;

  // slide 0 = optional Hero Video, then Hero Image, then each Hero Gallery image
  const slides: Slide[] = [];
  if (videoConfig && videoEl) {
    slides.push({ src: '', alt: videoConfig.title, videoUrl: videoConfig.videoUrl });
  }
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
    galleryIndex: -1 - videoOffset,
    count: slides.length,
    hasVideo: Boolean(videoEl),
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
          ? d.galleryIndex + 1 + videoOffset
          : null;
    if (target !== null && target !== current) show(target, 'external');
  });

  function preload(n: number): void {
    const s = slides[n];
    if (s && s.src && !cache[s.src]) {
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
    if (s.videoUrl && videoEl) {
      videoEl.style.display = 'block';
      void videoEl.play().catch(() => undefined);
    } else {
      if (videoEl) {
        videoEl.pause();
        videoEl.style.display = 'none';
      }
      hero!.removeAttribute('srcset');
      hero!.removeAttribute('sizes');
      hero!.src = s.src;
      hero!.alt = s.alt;
    }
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
    const galleryIndex = current - 1 - videoOffset;
    hero!.setAttribute('data-ct-slide', String(current));
    hero!.setAttribute('data-ct-gallery-index', String(galleryIndex));
    api.slide = current;
    api.galleryIndex = galleryIndex;
    if (source !== 'external') {
      const detail: CtGalleryChangeDetail = {
        slide: current,
        galleryIndex,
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

function init(videoConfigs?: HeroVideoSlideConfig[]): void {
  if (window.__ctHeroInit) return;
  // A legacy inline embed already owns the carousel; never run two.
  if (window.ctHeroGallery) return;
  window.__ctHeroInit = true;
  initCarousel(videoConfigs);
  initPlural();
}

/**
 * Boots the hero carousel and plural label. Runs synchronously when the DOM is ready, so
 * `window.ctHeroGallery` exists before anything that follows it.
 */
export function initCityHero(videoConfigs?: HeroVideoSlideConfig[]): void {
  const run = () => init(videoConfigs);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
}
