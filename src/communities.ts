import '$styles/explore-tabs.css';
import '$styles/gallery.css';
import '$styles/lot-map.css';

import { initCityHero } from '$utils/city-hero';
import { initCommunityHero } from '$utils/community-hero';
import { initCommunityPage } from '$utils/community-page';
import { ExploreTabsController } from '$utils/explore-tabs';
import { initHeroLightbox } from '$utils/hero-lightbox';
import { lotMapConfigFromLocation, LotMapController } from '$utils/lot-map';

/**
 * Community template V2 (`/communities/[slug]`): hero carousel, hero → full-screen gallery,
 * "Schedule a tour with …" label, page behaviours (lists, breadcrumb, stats, office, sticky nav,
 * accordion, lot CTA), Explore tabs and the lot map.
 *
 * The Swiper carousels (Explore, Available Homes, Amenities) stay in Webflow page code.
 */

// Hero carousel + plural label (no custom select on the Community hero). Runs first so
// `window.ctHeroGallery` exists before the lightbox captures the cover.
initCityHero();
const startLightbox = initHeroLightbox();

initCommunityHero();
initCommunityPage();

window.Webflow ||= [];
window.Webflow.push(() => {
  startLightbox?.();

  const exploreTabsController = new ExploreTabsController();
  exploreTabsController.init();

  const lotMapController = new LotMapController(lotMapConfigFromLocation());
  void lotMapController.init();
});
