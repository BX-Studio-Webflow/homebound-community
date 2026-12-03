import '$styles/gallery.css';

import { initCityFindHome } from '$utils/city-find-home';
import {
  CHANGE_EVENT,
  type CtGalleryChangeDetail,
  HERO_SELECTOR,
  initCityHero,
} from '$utils/city-hero';
import { initComingSoonCards } from '$utils/coming-soon-cards';
import { type GalleryConfig, GalleryController } from '$utils/gallery';

/**
 * City pages: clicking the hero image opens the full-screen gallery slideshow, populated from the
 * cover photo plus the CMS thumbnails in `[dev-target="ct-gallery"]`.
 *
 * The hero carousel (city-hero.ts) and this lightbox share one position: the lightbox opens on the
 * photo the hero is showing, and every move in the lightbox moves the hero, so closing it leaves the
 * hero, dots and thumbnail strip on the last photo viewed.
 */

// Hero carousel, plural label and custom select. Runs first so `window.ctHeroGallery` and the hero's
// `data-ct-slide` exist before the cover is captured below.
initCityHero();

/**
 * The cover photo (hero slide 0). The hero swaps its own `src` as the carousel moves, so capture it
 * once at load, before the user can navigate. If the carousel has already moved, the cover can't be
 * recovered and the lightbox falls back to the gallery images only (index = galleryIndex).
 */
const cover = captureCover();

function captureCover(): HTMLImageElement | null {
  const hero = document.querySelector<HTMLImageElement>(HERO_SELECTOR);
  if (!hero?.src) return null;
  const slide = hero.dataset.ctSlide;
  if (slide !== undefined && slide !== '0') return null;

  const img = document.createElement('img');
  // The hero shows a responsive variant (`…-p-1080.webp`); the lightbox wants the original.
  img.src = hero.src.replace(/-p-\d+(\.[a-z0-9]+)$/i, '$1');
  img.alt = hero.alt;
  return img;
}

/** Current hero slide, from the shared state or the hero image's `data-ct-slide`. */
function heroSlide(): number {
  const api = window.ctHeroGallery;
  if (api && Number.isFinite(api.slide)) return api.slide;
  const n = Number(document.querySelector<HTMLElement>(HERO_SELECTOR)?.dataset.ctSlide);
  return Number.isFinite(n) ? n : 0;
}

/** Lightbox index ↔ hero slide. With the cover as item 0 they're equal; without it, item 0 is gallery image 0 (slide 1). */
const toLightboxIndex = (slide: number): number => (cover ? slide : Math.max(0, slide - 1));
const toHeroSlide = (index: number): number => (cover ? index : index + 1);

const galleryConfigs: GalleryConfig[] = [
  {
    triggerSelector: HERO_SELECTOR,
    imageSelector: 'img[dev-target="ct-gallery-thumb"]',
    containerSelector: '[dev-target="ct-gallery"]',
    getCover: () => cover,
    getStartIndex: () => toLightboxIndex(heroSlide()),
    onSlideChange: (index) => {
      const slide = toHeroSlide(index);
      const detail: CtGalleryChangeDetail = { slide, galleryIndex: slide - 1, source: 'lightbox' };
      document.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail }));
    },
  },
];

galleryConfigs.forEach((config) => {
  const element = document.querySelector<HTMLElement>(config.triggerSelector);
  if (!element) {
    console.error(`GalleryController: element not found — ${config.triggerSelector}`);
    return;
  }

  // Signal that the hero image is clickable.
  element.style.cursor = 'pointer';
});

// Find Home section (filters, pagination, map, help card) and the Coming Soon modal.
initCityFindHome();
initComingSoonCards();

window.Webflow ||= [];
window.Webflow.push(() => {
  const galleryController = new GalleryController(galleryConfigs);
  galleryController.init();

  // Follow the hero while the lightbox is open. Our own events (`source: 'lightbox'`) are ignored
  // so the two never loop.
  document.addEventListener(CHANGE_EVENT, (e) => {
    const d = (e as CustomEvent<CtGalleryChangeDetail>).detail ?? {};
    if (d.source !== 'hero' || !galleryController.isOpen()) return;

    const slide =
      typeof d.slide === 'number'
        ? d.slide
        : typeof d.galleryIndex === 'number'
          ? d.galleryIndex + 1
          : null;
    if (slide !== null) galleryController.goTo(toLightboxIndex(slide));
  });
});
