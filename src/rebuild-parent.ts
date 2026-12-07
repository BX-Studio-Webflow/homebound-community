import '$styles/rebuild-map.css';

import { RebuildMapController } from '$utils/rebuild-map';
import { initRebuildPlans } from '$utils/rebuild-plans';

/**
 * /rebuild page: hero map + floor-plan market tabs. Swiper (testimonials, floor-plan carousels)
 * stays in the Webflow page footer and listens for `rb:tab-change`.
 */

window.Webflow ||= [];
window.Webflow.push(() => {
  const rebuildMapController = new RebuildMapController();
  rebuildMapController.init();

  initRebuildPlans();
});
