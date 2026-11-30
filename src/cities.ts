import '$styles/gallery.css';

import { type GalleryConfig, GalleryController } from '$utils/gallery';

/**
 * City pages: clicking the hero image opens the full-screen gallery slideshow,
 * populated from the CMS thumbnails in `[dev-target="ct-gallery"]`.
 */
const galleryConfigs: GalleryConfig[] = [
  {
    triggerSelector: '[dev-target="ct-hero-image"]',
    imageSelector: 'img[dev-target="ct-gallery-thumb"]',
    containerSelector: '[dev-target="ct-gallery"]',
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
  console.log(element);
});

window.Webflow ||= [];
window.Webflow.push(() => {
  const galleryController = new GalleryController(galleryConfigs);
  galleryController.init();
});
