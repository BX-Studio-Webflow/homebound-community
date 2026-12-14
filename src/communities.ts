import '$styles/explore-tabs.css';
import '$styles/gallery.css';
import '$styles/lot-map.css';

import { type HeroVideoSlideConfig, initCityHero } from '$utils/city-hero';
import { initCommunityHero } from '$utils/community-hero';
import { initCommunityPage } from '$utils/community-page';
import { ExploreTabsController } from '$utils/explore-tabs';
import { initHeroLightbox } from '$utils/hero-lightbox';
import { lotMapConfigFromLocation, LotMapController } from '$utils/lot-map';

const heroVideoConfigs: HeroVideoSlideConfig[] = [
  {
    enabled: true,
    pathname: '/communities/lakeside',
    videoUrl:
      'https://player.vimeo.com/progressive_redirect/playback/1215584523/rendition/1080p/file.mp4%20%281080p%29.mp4?loc=external&signature=f98fbf3ab3ee5efe4b1e627cbfc965dbe2f3aa71d2a4fe3eb43102fa1942de2f',
    title: 'The Villas at Lakeside video',
  },
  {
    enabled: true,
    pathname: '/communities/park-place',
    videoUrl:
      'https://player.vimeo.com/progressive_redirect/playback/1240797320/rendition/1080p/file.mp4%20%281080p%29.mp4?loc=external&signature=9e6c443abf3ece515e5e058c31a928bd347908a15d238deca63ef05f7738543b',
    title: 'The Villas at Park Place video',
  },
];

/**
 * Community template V2 (`/communities/[slug]`): hero carousel, hero → full-screen gallery,
 * "Schedule a tour with …" label, page behaviours (lists, breadcrumb, stats, office, sticky nav,
 * accordion, lot CTA), Explore tabs and the lot map.
 *
 * The Swiper carousels (Explore, Available Homes, Amenities) stay in Webflow page code.
 */

// Hero carousel + plural label. Runs first so
// `window.ctHeroGallery` exists before the lightbox captures the cover.
initCityHero(heroVideoConfigs);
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
