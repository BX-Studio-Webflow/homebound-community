/**
 * Community template V2 page script. Ported from the Webflow page code embed (`[cm-page]`), minus
 * the Amenities Swiper, which stays in Webflow next to the other Swiper code.
 *
 * In order:
 * 1. Homes + Lots lists: keep only the current community's items (`data-community`).
 * 2. Breadcrumb: city crumb links to `/cities/<data-city-slug>`.
 * 3. Hero stats: fall back to counts from the page; hide empty stats and an empty bar.
 * 4. Sales office: hide the separator, empty links and an empty block; Google Maps fallback.
 * 5. Sticky nav: smooth scroll under the bar, opens the matching Explore tab, scroll-spy.
 * 6. Amenities: section id for the nav, hide placeholder images (the Swiper itself is in Webflow).
 * 7. Personalization accordion: one item open at a time.
 * 8. Lot CTA: hidden `lot` input on the hero form; disabled for Sold / Reserved lots.
 */

const TAG = '[cm-page]';

declare global {
  interface Window {
    __cmPageInit?: boolean;
  }
}

/** 1. Keep only this community's items in the slotted Homes and Lots lists. */
function filterLists(page: HTMLElement): void {
  // Native alternative: the filter "Upcoming Community equals Current Community" on both lists in
  // the Designer (the API cannot set it). Works only while the community's items are in the first 100.
  const current = (location.pathname.split('/communities/')[1] ?? '').split('/')[0];
  if (!current) return;
  ['[available-swiper]', '[dev-target="lot-list"]'].forEach((sel) => {
    const list = page.querySelector<HTMLElement>(sel);
    if (!list) return;
    const items = Array.from(list.querySelectorAll<HTMLElement>('.w-dyn-item[data-community]'));
    let kept = 0;
    items.forEach((it) => {
      if (it.getAttribute('data-community') === current) kept += 1;
      else it.remove();
    });
    if (items.length && !kept) {
      const empty = list.closest('.w-dyn-list')?.querySelector<HTMLElement>('.w-dyn-empty');
      if (empty) empty.style.display = 'block';
    }
  });
}

/** 2. Breadcrumb (Community / Breadcrumb component): city crumb → `/cities/<City Slug prop>`. */
function breadcrumb(page: HTMLElement): void {
  page.querySelectorAll<HTMLElement>('[data-city-slug]').forEach((a) => {
    const slug = (a.getAttribute('data-city-slug') ?? '').trim();
    if (slug) a.setAttribute('href', '/cities/' + slug);
  });
}

/** 3. Hero stats: page counts when the CMS number is empty; hide a stat with no number. */
function heroStats(page: HTMLElement): void {
  const stats = Array.from(page.querySelectorAll<HTMLElement>('.ct_hero-stat'));
  const homes = page.querySelectorAll('[available-swiper] .mk_hcard').length;
  const plans = page.querySelectorAll('[explore-swiper] > .w-dyn-items > .w-dyn-item').length;
  const fallback = [homes, plans, 0];
  stats.forEach((stat, i) => {
    const num = stat.querySelector<HTMLElement>('.ct_hero-stat-number');
    if (!num) return;
    const target = num.querySelector<HTMLElement>('div:last-child') ?? num;
    if (!(num.textContent ?? '').trim() && fallback[i]) target.textContent = String(fallback[i]);
    const has = !!(num.textContent ?? '').trim();
    stat.style.display = has ? '' : 'none';
    stat.classList.toggle('w-condition-invisible', !has);
  });
  const statsBar = page.querySelector<HTMLElement>('.ct_hero-stats');
  if (statsBar && !stats.some((s) => s.style.display !== 'none')) statsBar.style.display = 'none';
}

/** 4. Sales office: drop the separator / empty parts when the CMS fields are blank. */
function salesOffice(page: HTMLElement): void {
  const office = page.querySelector<HTMLElement>('.cm_hero-office');
  if (!office) return;
  const addr = office.querySelector<HTMLElement>('.cm_hero-office-text > div:first-child');
  const hrs = office.querySelector<HTMLElement>('.cm_hero-office-text > div:last-child');
  const sep = office.querySelector<HTMLElement>('.cm_hero-office-text .cm_hero-sep');
  const a = (addr?.textContent ?? '').trim();
  const h = (hrs?.textContent ?? '').trim();
  if (sep && (!a || !h)) sep.style.display = 'none';
  const dir = office.querySelector<HTMLElement>('.cm_hero-office-links > .cm_hero-office-link');
  if (dir && a && !/coming soon/i.test(a)) {
    const href = dir.getAttribute('href');
    if (!href || href === '#') {
      dir.setAttribute(
        'href',
        'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a)
      );
      dir.setAttribute('target', '_blank');
      dir.setAttribute('rel', 'noopener');
    }
  }
  office.querySelectorAll<HTMLElement>('.cm_hero-office-link').forEach((l) => {
    const href = l.getAttribute('href') ?? '';
    if (!href || href === '#' || !(l.textContent ?? '').trim()) l.style.display = 'none';
  });
  if (!a && !h && !office.querySelector('.cm_hero-office-link:not([style*="none"])'))
    office.style.display = 'none';
}

/** 5. Sticky nav: smooth scroll under the bar, open the matching Explore tab, one `is-active`. */
function stickyNav(page: HTMLElement): void {
  const bar = page.querySelector<HTMLElement>('.tab-flex');
  const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('.tab-links.is-cm-v2'));
  if (!links.length) {
    console.error(TAG, 'sticky nav links (.tab-links.is-cm-v2) not found');
    return;
  }
  const openTab = (which: string): void => {
    page.querySelector<HTMLElement>('[dev-target="explore-' + which + '-trigger"]')?.click();
  };
  const targetOf = (link: HTMLAnchorElement): HTMLElement | null => {
    const href = link.getAttribute('href') ?? '';
    return href.charAt(0) === '#' && href.length > 1
      ? document.getElementById(href.slice(1))
      : null;
  };
  const setActive = (link: HTMLAnchorElement): void => {
    links.forEach((l) => {
      l.classList.toggle('is-active', l === link);
    });
  };
  let lock = 0;
  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = targetOf(link);
      if (!target) return;
      e.preventDefault();
      const tab = link.getAttribute('data-cm-tab');
      if (tab === 'homes' || tab === 'plans') openTab(tab);
      setActive(link);
      lock = Date.now() + 900;
      const offset = (bar ? bar.offsetHeight : 0) + 8;
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.pageYOffset - offset,
        behavior: 'smooth',
      });
    });
  });
  function spy(): void {
    if (Date.now() < lock) return;
    const line = (bar ? bar.getBoundingClientRect().bottom : 0) + window.innerHeight * 0.2;
    let best: HTMLAnchorElement | null = null;
    links.forEach((link) => {
      if (link.getAttribute('data-cm-tab') === 'gallery' || link.offsetParent === null) return;
      const t = targetOf(link);
      if (!t) return;
      const r = t.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) {
        if (t.id === 'floor-plans-section') {
          const plansOn = page.querySelector('[dev-target="explore-plans-trigger"].is-active');
          const want = plansOn ? 'plans' : 'homes';
          if (link.getAttribute('data-cm-tab') !== want) return;
        }
        best = link;
      }
    });
    if (best && !(best as HTMLAnchorElement).classList.contains('is-active')) setActive(best);
  }
  window.addEventListener(
    'scroll',
    () => {
      window.requestAnimationFrame(spy);
    },
    { passive: true }
  );
  spy();
}

/** 6. Amenities: section id for the nav; hide placeholder images. The Swiper init stays in Webflow. */
function amenities(page: HTMLElement): void {
  const amen = page.querySelector<HTMLElement>('.cm_amen');
  if (!amen) return;
  // The Designer refuses the id on this element.
  if (!document.getElementById('amentities-section')) amen.id = 'amentities-section';
  amen.querySelectorAll<HTMLImageElement>('.cm_amen-img').forEach((img) => {
    const src = img.getAttribute('src');
    if (!src || /placeholder/.test(src)) img.style.display = 'none';
  });
}

/** 7. Personalization accordion: one item open at a time. */
function accordion(page: HTMLElement): void {
  const items = Array.from(page.querySelectorAll<HTMLElement>('.cm_acc-item'));
  const setItem = (item: HTMLElement, on: boolean): void => {
    item.querySelector('.cm_acc-body')?.classList.toggle('is-open', on);
    item.querySelector('.cm_acc-chevron')?.classList.toggle('is-open', on);
    item.querySelector('.cm_acc-head')?.setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  items.forEach((item) => {
    const head = item.querySelector<HTMLElement>('.cm_acc-head');
    if (!head) return;
    const toggle = (e: Event): void => {
      if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const open = item.querySelector('.cm_acc-body.is-open');
      items.forEach((o) => setItem(o, false));
      if (!open) setItem(item, true);
    };
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', toggle);
  });
}

/** 8. Lot CTA: prefill the hero form with the selected lot; disabled for Sold / Reserved lots. */
function lotCta(page: HTMLElement): void {
  const ask = page.querySelector<HTMLElement>('[data-cm-lot-ask]');
  const form = page.querySelector<HTMLFormElement>('.ct_hero-form');
  if (!ask || !form) return;
  const lotInput = document.createElement('input');
  lotInput.type = 'hidden';
  lotInput.name = 'lot';
  form.appendChild(lotInput);
  const selected = (): HTMLElement | null =>
    page.querySelector<HTMLElement>('.lot-map__card--active') ??
    page.querySelector<HTMLElement>('[dev-target="one-lot"].is-active');
  const syncAsk = (): void => {
    const card = selected();
    const blocked = /\b(sold|reserved)\b/i.test(card?.textContent ?? '');
    ask.classList.toggle('is-disabled', blocked);
    ask.setAttribute('aria-disabled', blocked ? 'true' : 'false');
  };
  new MutationObserver(syncAsk).observe(page.querySelector('.section-lots') ?? page, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });
  ask.addEventListener('click', (e) => {
    e.preventDefault();
    if (ask.classList.contains('is-disabled')) return;
    const card = selected();
    const name = card
      ? ((card.querySelector('[lot-number]') ?? card).textContent ?? '')
          .trim()
          .split('\n')[0]
          .trim()
      : '';
    lotInput.value = name;
    const field = document.getElementById('ct-lead-name');
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (field)
      setTimeout(() => {
        field.focus({ preventScroll: true });
      }, 500);
  });
  syncAsk();
}

function init(): void {
  if (window.__cmPageInit) return;
  const page = document.querySelector<HTMLElement>('.ct_page');
  if (!page) {
    console.error(TAG, '.ct_page not found');
    return;
  }
  window.__cmPageInit = true;
  filterLists(page);
  breadcrumb(page);
  heroStats(page);
  salesOffice(page);
  stickyNav(page);
  amenities(page);
  accordion(page);
  lotCta(page);
}

/** Boots the Community page behaviours once the DOM is ready. */
export function initCommunityPage(): void {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
