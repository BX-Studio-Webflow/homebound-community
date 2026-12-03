import '$styles/gallery.css';

import { initCityFindHome } from '$utils/city-find-home';
import { initCityHero } from '$utils/city-hero';
import { initComingSoonCards } from '$utils/coming-soon-cards';
import { initHeroLightbox } from '$utils/hero-lightbox';

/**
 * City template (`/cities/[slug]`): hero carousel + custom select, hero → full-screen gallery,
 * Find Home section (filters, pagination, map, help card) and the Coming Soon modal.
 */

// Hero carousel, plural label and custom select. Runs first so `window.ctHeroGallery` and the
// hero's `data-ct-slide` exist before the lightbox captures the cover.
initCityHero({ select: true });
const startLightbox = initHeroLightbox();

initCityFindHome();
initComingSoonCards();

window.Webflow ||= [];
window.Webflow.push(() => {
  startLightbox?.();
});
