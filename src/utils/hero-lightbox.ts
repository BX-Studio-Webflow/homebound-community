/**
 * Hero → full-screen gallery (City and Community templates). Clicking the hero image opens the
 * lightbox slideshow, populated from the cover photo plus the CMS thumbnails in
 * `[dev-target="ct-gallery"]`.
 *
 * The hero carousel (city-hero.ts) and this lightbox share one position: the lightbox opens on the
 * photo the hero is showing, and every move in the lightbox moves the hero, so closing it leaves the
 * hero, dots and thumbnail strip on the last photo viewed. The two talk through
 * `window.ctHeroGallery` and the `ct-gallery:change` event (see city-hero.ts).
 *
 * Call {@link initHeroLightbox} right after `initCityHero()` and before `Webflow.push` work.
 */

import { CHANGE_EVENT, type CtGalleryChangeDetail, HERO_SELECTOR } from '$utils/city-hero';
import { type GalleryConfig, GalleryController } from '$utils/gallery';

/**
 * The cover photo (hero slide 0). The hero swaps its own `src` as the carousel moves, so capture it
 * once, before the user can navigate. If the carousel has already moved, the cover can't be
 * recovered and the lightbox falls back to the gallery images only (index = galleryIndex).
 */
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

/**
 * Wires the hero image to the lightbox. Captures the cover synchronously and returns a starter to
 * call from `window.Webflow.push` (the GalleryController needs Webflow's DOM to be ready).
 * Returns `null`, after a `console.error`, when the hero image is missing.
 */
export function initHeroLightbox(): (() => void) | null {
  const hero = document.querySelector<HTMLElement>(HERO_SELECTOR);
  if (!hero) {
    console.error(`GalleryController: element not found — ${HERO_SELECTOR}`);
    return null;
  }
  // Signal that the hero image is clickable.
  hero.style.cursor = 'pointer';

  const cover = captureCover();
  const videoOffset = (): number => (window.ctHeroGallery?.hasVideo ? 1 : 0);
  /** Lightbox index ↔ hero slide. Accounts for an optional video at slide 0. */
  const toLightboxIndex = (slide: number): number => {
    const photoSlide = Math.max(0, slide - videoOffset());
    return cover ? photoSlide : Math.max(0, photoSlide - 1);
  };
  const toHeroSlide = (index: number): number => (cover ? index : index + 1) + videoOffset();

  const galleryConfigs: GalleryConfig[] = [
    {
      triggerSelector: HERO_SELECTOR,
      imageSelector: 'img[dev-target="ct-gallery-thumb"]',
      containerSelector: '[dev-target="ct-gallery"]',
      getCover: () => cover,
      getStartIndex: () => toLightboxIndex(heroSlide()),
      onSlideChange: (index) => {
        const slide = toHeroSlide(index);
        const detail: CtGalleryChangeDetail = {
          slide,
          galleryIndex: slide - 1,
          source: 'lightbox',
        };
        document.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail }));
      },
    },
  ];

  return () => {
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
  };
}
