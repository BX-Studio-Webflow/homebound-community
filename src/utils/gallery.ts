import Swiper from 'swiper';
import { Keyboard, Navigation, Pagination, Thumbs } from 'swiper/modules';

import {
  getExteriorColorSchemesForStyle,
  getHousePlanSlugFromPath,
} from '$utils/exterior-scheme-modal';

export interface GalleryConfig {
  /** Full selector for the clickable trigger region (e.g. `[dev-target="image-gallery"]`). */
  triggerSelector: string;
  /** Full selector for each gallery image in the hidden CMS list (e.g. `img[dev-target="…"]`). */
  imageSelector: string;
  /** Full selector for the CMS list wrapper to observe for late-rendered items (class or attribute). */
  containerSelector: string;
  /**
   * Optional image shown as item 0, ahead of the CMS images (e.g. the hero cover photo).
   * Resolved at click time; return `null` to open without one.
   */
  getCover?: () => HTMLImageElement | null;
  /**
   * Optional index to open at, counted across the cover (if any) plus the CMS images.
   * Resolved at click time and clamped to the available range. Defaults to 0.
   */
  getStartIndex?: () => number;
  /** Called when the lightbox opens and after every navigation, with the active index and image. */
  onSlideChange?: (index: number, img: HTMLImageElement) => void;
}

interface OpenOptions {
  cover?: HTMLImageElement | null;
  onSlideChange?: GalleryConfig['onSlideChange'];
}

/**
 * Full-screen image gallery controller.
 *
 * Supports multiple independent gallery triggers on the same page.
 * Pass a {@link GalleryConfig} array from the entry script (e.g. `index.ts`) for each
 * trigger + hidden CMS list pair. Slide / mobile lightbox behaviour is always wired.
 */
export class GalleryController {
  private static readonly MAX_GALLERY_IMAGES = 25;

  private overlay: HTMLElement | null = null;
  private swiper: Swiper | null = null;
  private thumbsSwiper: Swiper | null = null;
  /** Suppresses `onSlideChange` while {@link goTo} moves the swiper on behalf of an external source. */
  private silent = false;

  /** Per-config image cache, keyed by {@link GalleryConfig.triggerSelector} */
  private caches: Map<string, HTMLImageElement[]> = new Map();
  private observers: MutationObserver[] = [];
  constructor(private readonly configs: GalleryConfig[]) {
    this.configs = configs;
  }

  init(): void {
    this.configs.forEach((config) => {
      this.caches.set(config.triggerSelector, []);
      this.observeImages(config);
      this.bindTrigger(config);
    });

    this.bindSlideGalleries();
    this.bindMobileGallery();

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  /**
   * Seed and maintain the image cache for a single gallery config.
   * Observes the Webflow CMS wrapper so images added after page paint are captured.
   */
  private observeImages(config: GalleryConfig): void {
    const refresh = () => {
      this.caches.set(
        config.triggerSelector,
        Array.from(document.querySelectorAll<HTMLImageElement>(config.imageSelector))
      );
    };

    refresh();

    const container = document.querySelector<HTMLElement>(config.containerSelector);
    if (!container) {
      console.error(`GalleryController: container not found — ${config.containerSelector}`);
      return;
    }

    const observer = new MutationObserver(refresh);
    observer.observe(container, { childList: true, subtree: true });
    this.observers.push(observer);
  }

  /** Attach a click listener to all trigger elements for a config. */
  private bindTrigger(config: GalleryConfig): void {
    const triggers = document.querySelectorAll<HTMLElement>(config.triggerSelector);

    if (!triggers.length) return;

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const imgs = this.caches.get(config.triggerSelector) ?? [];
        const cover = config.getCover?.() ?? null;
        if (!imgs.length && !cover) {
          console.error(
            `GalleryController: No images cached for trigger ${config.triggerSelector}.`
          );
          return;
        }

        this.open(imgs, config.getStartIndex?.() ?? 0, {
          cover,
          onSlideChange: config.onSlideChange,
        });
      });
    });
  }

  /**
   * Per-slide gallery: clicking [dev-target="slide-image-wrapper"] opens a gallery
   * populated from [dev-target="slide-gallery-collection-image"] images on the slide,
   * or — for Available Homes — from the matching Explore Plans hidden list
   * (`[dev-target="slide-gallery-collection-list-wrapper"][house-plan="…"]`).
   * Images are queried at click time so no cache or MutationObserver is needed.
   */
  private bindSlideGalleries(): void {
    document.addEventListener('click', (e) => {
      const clickTarget = e.target as HTMLElement;
      if (
        clickTarget.closest('[dev-target="scheme-header"]') ||
        clickTarget.closest('[dev-target="scheme-body"]') ||
        clickTarget.closest('[dev-target="scheme-arrow"]') ||
        clickTarget.closest('[dev-target="scheme-item"]')
      ) {
        return;
      }

      const wrapper = (e.target as HTMLElement).closest('[dev-target="slide-image-wrapper"]');
      if (!wrapper) return;

      const slide = wrapper.closest('.swiper-slide');
      if (!slide) return;

      const imgs = this.resolveSlideGalleryImages(slide as HTMLElement);

      if (!imgs.length) return;

      this.open(imgs, 0);
    });
  }

  private resolveSlideGalleryImages(slide: HTMLElement): HTMLImageElement[] {
    const chooseFrom = slide.getAttribute('choose-from')?.toLowerCase();
    const shouldUseExteriorSet =
      chooseFrom === 'exterior-schema' || chooseFrom === 'exterior-scheme';

    if (shouldUseExteriorSet) {
      const exteriorImages = this.getExteriorImagesForSlide(slide);
      if (exteriorImages.length) return exteriorImages;
    }

    const inSlide = Array.from(
      slide.querySelectorAll<HTMLImageElement>('img[dev-target="slide-gallery-collection-image"]')
    );
    if (inSlide.length) return inSlide;

    return this.resolveExplorePlansGalleryByHousePlan(slide);
  }

  /**
   * Available Homes slides carry `house-plan` on the forward image but no embedded gallery list.
   * Reuse the Explore Plans tab's hidden CMS repeater for the same slug (still in DOM when tab is hidden).
   */
  private resolveExplorePlansGalleryByHousePlan(slide: HTMLElement): HTMLImageElement[] {
    const housePlanSlug =
      slide
        .querySelector<HTMLElement>('[dev-target="forward-image"]')
        ?.getAttribute('house-plan') ??
      slide.getAttribute('house-plan') ??
      '';

    if (!housePlanSlug) return [];

    const galleryWrapper = document.querySelector<HTMLElement>(
      `[dev-target="slide-gallery-collection-list-wrapper"][house-plan="${CSS.escape(housePlanSlug)}"]`
    );
    if (!galleryWrapper) return [];

    return Array.from(
      galleryWrapper.querySelectorAll<HTMLImageElement>(
        'img[dev-target="slide-gallery-collection-image"]'
      )
    );
  }

  private getExteriorImagesForSlide(slide: HTMLElement): HTMLImageElement[] {
    const planSlug = getHousePlanSlugFromPath();
    if (!planSlug) return [];

    const exteriorStyle = slide.getAttribute('exterior-style')?.toLowerCase() ?? '';
    return getExteriorColorSchemesForStyle(planSlug, exteriorStyle).map((scheme) =>
      this.createImageElement(scheme.imageUrl, `Scheme ${scheme.schemeNumber}: ${scheme.name}`)
    );
  }

  private createImageElement(url: string, tooltip = ''): HTMLImageElement {
    const img = document.createElement('img');
    img.src = url;
    img.alt = tooltip;
    img.title = tooltip;
    return img;
  }

  /**
   * Mobile gallery: clicking `[dev-target="mobile-slide-image-wrapper"]` opens a lightbox
   * with all `[dev-target="mobile-slide-image"]` images from the parent
   * `[dev-target="mobile-swiper"]`, starting at the clicked slide's index.
   */
  private bindMobileGallery(): void {
    document.addEventListener('click', (e) => {
      const wrapper = (e.target as HTMLElement).closest(
        '[dev-target="mobile-slide-image-wrapper"]'
      );
      if (!wrapper) return;

      const swiper = wrapper.closest('[dev-target="mobile-swiper"]');
      if (!swiper) return;

      const allSlides = Array.from(
        swiper.querySelectorAll<HTMLElement>('[dev-target="mobile-slide"]')
      );
      const clickedSlide = wrapper.closest('[dev-target="mobile-slide"]');
      const startIndex = clickedSlide ? allSlides.indexOf(clickedSlide as HTMLElement) : 0;

      const imgs = allSlides
        .map((slide) => slide.querySelector<HTMLImageElement>('[dev-target="mobile-slide-image"]'))
        .filter((img): img is HTMLImageElement => img !== null);

      if (!imgs.length) return;

      this.open(imgs, Math.max(0, startIndex));
    });
  }

  private open(imgs: HTMLImageElement[], startIndex: number, options: OpenOptions = {}): void {
    // The cover (if any) sits at index 0 and doesn't count toward the cap.
    const limitedImgs = imgs.slice(0, GalleryController.MAX_GALLERY_IMAGES);
    if (options.cover) limitedImgs.unshift(options.cover);
    if (!limitedImgs.length) return;

    const boundedStartIndex = Math.min(Math.max(0, startIndex), limitedImgs.length - 1);

    this.destroyOverlay();

    this.overlay = document.createElement('div');
    this.overlay.className = 'hb-gallery-overlay';
    this.overlay.innerHTML = `
      <button class="hb-gallery-close" aria-label="Close gallery">&#x2715;</button>
      <div class="hb-gallery-main-wrap">
        <div class="swiper hb-gallery-swiper">
          <div class="swiper-wrapper"></div>
          <div class="swiper-button-prev"></div>
          <div class="swiper-button-next"></div>
          <div class="swiper-pagination"></div>
        </div>
        <div class="swiper hb-gallery-thumbs">
          <div class="swiper-wrapper"></div>
        </div>
      </div>
    `;

    const mainWrapper = this.overlay.querySelector<HTMLElement>(
      '.hb-gallery-swiper .swiper-wrapper'
    )!;
    const thumbWrapper = this.overlay.querySelector<HTMLElement>(
      '.hb-gallery-thumbs .swiper-wrapper'
    )!;

    limitedImgs.forEach((img) => {
      const slide = document.createElement('div');
      slide.className = 'swiper-slide';
      const slideImg = document.createElement('img');
      slideImg.src = img.src;
      slideImg.alt = img.alt;
      slideImg.title = img.title;
      if (img.srcset) slideImg.srcset = img.srcset;
      if (img.sizes) slideImg.sizes = img.sizes;
      slide.appendChild(slideImg);
      mainWrapper.appendChild(slide);

      const thumbSlide = document.createElement('div');
      thumbSlide.className = 'swiper-slide';
      const thumbImg = document.createElement('img');
      thumbImg.src = img.src;
      thumbImg.alt = img.alt;
      thumbImg.title = img.title;
      thumbSlide.appendChild(thumbImg);
      thumbWrapper.appendChild(thumbSlide);
    });

    document.body.appendChild(this.overlay);
    document.body.style.overflow = 'hidden';

    this.overlay.querySelector('.hb-gallery-close')!.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    const mainEl = this.overlay.querySelector<HTMLElement>('.hb-gallery-swiper')!;
    const thumbsEl = this.overlay.querySelector<HTMLElement>('.hb-gallery-thumbs')!;

    this.thumbsSwiper = new Swiper(thumbsEl, {
      slidesPerView: 'auto',
      spaceBetween: 8,
      watchSlidesProgress: true,
      freeMode: true,
    });

    this.swiper = new Swiper(mainEl, {
      modules: [Navigation, Pagination, Keyboard, Thumbs],
      initialSlide: boundedStartIndex,
      loop: limitedImgs.length > 1,
      keyboard: { enabled: true },
      navigation: {
        nextEl: mainEl.querySelector<HTMLElement>('.swiper-button-next'),
        prevEl: mainEl.querySelector<HTMLElement>('.swiper-button-prev'),
      },
      pagination: {
        el: mainEl.querySelector<HTMLElement>('.swiper-pagination'),
        type: 'fraction',
      },
      thumbs: {
        swiper: this.thumbsSwiper,
      },
      on: {
        slideChange: (swiper) => {
          if (this.silent) return;
          options.onSlideChange?.(swiper.realIndex, limitedImgs[swiper.realIndex]);
        },
      },
    });

    options.onSlideChange?.(boundedStartIndex, limitedImgs[boundedStartIndex]);

    requestAnimationFrame(() => {
      this.overlay?.classList.add('is-open');
    });
  }

  /** Whether the lightbox is currently shown (false once it starts closing). */
  isOpen(): boolean {
    return this.overlay?.classList.contains('is-open') ?? false;
  }

  /**
   * Move the open lightbox to `index` on behalf of an external source (e.g. the hero carousel)
   * without firing `onSlideChange`, so the two never ping-pong.
   */
  goTo(index: number): void {
    const { swiper } = this;
    if (!swiper || swiper.destroyed || swiper.realIndex === index) return;
    this.silent = true;
    try {
      if (swiper.params.loop) swiper.slideToLoop(index, 0);
      else swiper.slideTo(index, 0);
    } finally {
      this.silent = false;
    }
  }

  private close(): void {
    if (!this.overlay) return;

    this.overlay.classList.remove('is-open');
    document.body.style.overflow = '';

    const { overlay } = this;
    const onTransitionEnd = () => {
      this.destroySwipers();
      overlay.remove();
      if (this.overlay === overlay) {
        this.overlay = null;
      }
    };

    overlay.addEventListener('transitionend', onTransitionEnd, { once: true });
  }

  private destroySwipers(): void {
    if (this.thumbsSwiper && typeof this.thumbsSwiper.destroy === 'function') {
      this.thumbsSwiper.destroy(true, true);
    }
    this.thumbsSwiper = null;

    if (this.swiper && typeof this.swiper.destroy === 'function') {
      this.swiper.destroy(true, true);
    }
    this.swiper = null;
  }

  private destroyOverlay(): void {
    this.destroySwipers();
    this.overlay?.remove();
    this.overlay = null;
    document.body.style.overflow = '';
  }

  destroy(): void {
    this.observers.forEach((o) => o.disconnect());
    this.observers = [];
    this.close();
  }
}
