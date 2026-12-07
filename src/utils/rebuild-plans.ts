/**
 * Rebuild floor plans (Rebuild / Market component): market tabs + plan card links.
 *
 * Ported from the /rebuild-dev page footer (`[rb-plans]`). Swiper stays on the page: this file only
 * switches tabs, the same way `ExploreTabsController` does (`is-active` on the trigger, `hide` on the
 * inactive panel), and fires `rb:tab-change` on the market so the page's Swiper code can refresh.
 *
 * **Required Webflow attributes**
 *
 * | Element | Attribute |
 * |---------|-----------|
 * | Rebuild / Market root | `rb-market` |
 * | Tab headings | `rb-tab-trigger="plans"` / `"adus"` |
 * | Carousel panels | `rb-tab-panel="plans"` / `"adus"` |
 * | Rebuild / Plan Card root | `rb-plan-slug="<house plan slug>"` |
 *
 * Panels with no `.swiper-slide` hide their tab. Plan card links with no href (or `#`) go to
 * `/house-plans/<slug>`.
 */

const TAG = '[rb-plans]';
export const TAB_CHANGE_EVENT = 'rb:tab-change';

declare global {
  interface Window {
    __rbPlansInit?: boolean;
  }
}

/** Plan cards: send placeholder links to the plan page. */
function planLinks(): void {
  document.querySelectorAll<HTMLElement>('[rb-plan-slug]').forEach((card) => {
    const slug = card.getAttribute('rb-plan-slug');
    if (!slug) return;
    card.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
      const href = link.getAttribute('href');
      if (!href || href === '#') link.setAttribute('href', `/house-plans/${slug}`);
    });
  });
}

/** One market: hide empty tabs, switch tabs on click, open the first available tab. */
function marketTabs(market: HTMLElement): void {
  const triggers = Array.from(market.querySelectorAll<HTMLElement>('[rb-tab-trigger]'));
  const panels = Array.from(market.querySelectorAll<HTMLElement>('[rb-tab-panel]'));
  if (!triggers.length || !panels.length) {
    console.error(TAG, 'market is missing [rb-tab-trigger] / [rb-tab-panel]', market);
    return;
  }

  // Hide the tab of a panel with no items.
  panels.forEach((panel) => {
    if (panel.querySelector('.swiper-slide')) return;
    const key = panel.getAttribute('rb-tab-panel');
    const trigger = triggers.find((t) => t.getAttribute('rb-tab-trigger') === key);
    if (trigger) trigger.style.display = 'none';
  });

  const activate = (key: string): void => {
    triggers.forEach((t) => {
      t.classList.toggle('is-active', t.getAttribute('rb-tab-trigger') === key);
    });
    panels.forEach((p) => {
      p.classList.toggle('hide', p.getAttribute('rb-tab-panel') !== key);
    });
    market.dispatchEvent(new CustomEvent(TAB_CHANGE_EVENT, { detail: { key } }));
  };

  triggers.forEach((t) => {
    t.addEventListener('click', () => {
      activate(t.getAttribute('rb-tab-trigger') ?? '');
    });
  });

  // Initial tab: one already marked is-active in the Designer, else the first visible one.
  const visible = triggers.filter((t) => t.style.display !== 'none');
  const initial = visible.find((t) => t.classList.contains('is-active')) ?? visible[0];
  if (initial) activate(initial.getAttribute('rb-tab-trigger') ?? '');
}

function init(): void {
  if (window.__rbPlansInit) return;
  const markets = document.querySelectorAll<HTMLElement>('[rb-market]');
  if (!markets.length) {
    console.error(TAG, 'no [rb-market] blocks found');
    return;
  }
  window.__rbPlansInit = true;
  planLinks();
  markets.forEach(marketTabs);
}

/** Boots the Rebuild market tabs once the DOM is ready. */
export function initRebuildPlans(): void {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
