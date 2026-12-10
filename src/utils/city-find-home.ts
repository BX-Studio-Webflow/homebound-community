/**
 * City / Find Home V2: filters (desktop dropdowns + mobile sheet), pagination, Leaflet map with
 * price pins, Help Card. Ported from the Webflow "City / Find Home" code embed; the embed keeps
 * only the CSS Webflow can't do natively (keyframes, `!important` hide classes).
 *
 * **Required Webflow markup** (inside `.ct_page`): `.mk_homes` root, `[dev-target="ct-city-name"]`
 * (page-level config), `[dev-target="ct-view-homes"]` / `ct-view-communities` / `ct-view-floorplans`
 * collection views, `.ct_filter[data-ct-filter]` dropdowns, `.ct_sheet` mobile sheet,
 * `[dev-target="ct-view-toggle"]`, `.mk_homes-map` + `.mk_homes-map-canvas`, `.ct_help` card.
 *
 * City and Community filters are Dallas only. Filter ranges in {@link FILTERS_BY_CITY} are
 * client-approved: don't change them.
 */

const TAG = '[ct-city]';
const PAG_TAG = '[ct-pagination]';
const PAGE_SIZE = 8;

const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const MARKERCLUSTER_JS =
  'https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js';
const CARTO_TILES =
  'https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png?key=cb1_3hbj_1_c14e5182b0d3ef51c8132700';

const ICON_CHECK =
  '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 6.2 4.9 8.5 9.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_X =
  '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 2l6 6M8 2 2 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
const ICON_CARET =
  '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor"/></svg>';
const ICON_LIST =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M6 4.5h9.75M6 9h9.75M6 13.5h9.75M2.25 4.5h.01M2.25 9h.01M2.25 13.5h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const ICON_CLOSE =
  '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

/* ─── Filter definitions (client-approved ranges) ───────────────────────── */

interface FilterConf {
  field: string;
  /** `[label, value]`; a value is `min-max` or `min-` (open-ended). */
  options: [string, string][];
}
type FilterSet = Record<string, FilterConf>;

const DEFAULT_FILTERS: FilterSet = {
  'filter-price': {
    field: 'price',
    options: [
      ['$1M - $1.3M', '1000000-1299999'],
      ['$1.3M - $1.6M', '1300000-1599999'],
      ['$1.6M+', '1600000-'],
    ],
  },
  'filter-beds': {
    field: 'beds',
    options: [
      ['4 - 5', '4-5'],
      ['5 +', '5-'],
    ],
  },
  'filter-baths': {
    field: 'baths',
    options: [
      ['3', '3-3.999'],
      ['4 +', '4-'],
    ],
  },
  'filter-sqft': {
    field: 'sqft',
    options: [
      ['3,000 - 3,250', '3000-3250'],
      ['3,350 - 3,550', '3350-3550'],
      ['3,600 +', '3600-'],
    ],
  },
  'filter-status': {
    field: 'status',
    options: [
      ['Move in Ready', 'moveinready'],
      ['Personalization Available', 'personalizationavailable'],
      ['Under Construction', 'underconstruction'],
      ['Sold', 'sold'],
    ],
  },
};

const BEDS_4_5PLUS: FilterConf = {
  field: 'beds',
  options: [
    ['4', '4-4.999'],
    ['5 +', '5-'],
  ],
};

const FILTERS_BY_CITY: Record<string, FilterSet> = {
  dallas: {
    'filter-price': {
      field: 'price',
      options: [
        ['$1M - $1.3M', '1000000-1299999'],
        ['$1.3M - $1.6M', '1300000-1599999'],
        ['$1.6M - $2M +', '1600000-1999999'],
        ['$2M +', '2000000-'],
      ],
    },
    'filter-beds': BEDS_4_5PLUS,
    'filter-baths': {
      field: 'baths',
      options: [
        ['4', '4-4.999'],
        ['5 +', '5-'],
      ],
    },
    'filter-sqft': {
      field: 'sqft',
      options: [
        ['2,600 - 3,000', '2600-3000'],
        ['3,000 - 3,500', '3000-3500'],
        ['3,500 - 4,000', '3500-4000'],
        ['4,000 +', '4000-'],
      ],
    },
    'filter-status': DEFAULT_FILTERS['filter-status'],
  },
  denver: {
    'filter-price': {
      field: 'price',
      options: [
        ['$1M - $1.2M', '1000000-1199999'],
        ['$1.2M+', '1200000-'],
      ],
    },
    'filter-beds': {
      field: 'beds',
      options: [
        ['3', '3-3.999'],
        ['4', '4-4.999'],
      ],
    },
    'filter-baths': {
      field: 'baths',
      options: [
        ['3', '3-3.999'],
        ['4', '4-4.999'],
      ],
    },
    'filter-sqft': {
      field: 'sqft',
      options: [
        ['2,300 - 2,500', '2300-2500'],
        ['2,600 - 3,000', '2600-3000'],
        ['3,000 - 3,500', '3000-3500'],
      ],
    },
    'filter-status': DEFAULT_FILTERS['filter-status'],
  },
  houston: {
    'filter-price': {
      field: 'price',
      options: [
        ['$1M - $1.3M', '1000000-1299999'],
        ['$1.3M - $1.6M', '1300000-1599999'],
        ['$1.6M - $2M+', '1600000-'],
      ],
    },
    'filter-beds': BEDS_4_5PLUS,
    'filter-baths': {
      field: 'baths',
      options: [
        ['4', '4-4.999'],
        ['5 +', '5-'],
      ],
    },
    'filter-sqft': {
      field: 'sqft',
      options: [
        ['3,600 - 4,000', '3600-4000'],
        ['4,000 +', '4000-'],
      ],
    },
    'filter-status': DEFAULT_FILTERS['filter-status'],
  },
  tampa: {
    'filter-price': DEFAULT_FILTERS['filter-price'],
    'filter-beds': BEDS_4_5PLUS,
    'filter-baths': DEFAULT_FILTERS['filter-baths'],
    'filter-sqft': DEFAULT_FILTERS['filter-sqft'],
    'filter-status': DEFAULT_FILTERS['filter-status'],
  },
  stpetersburg: {
    'filter-price': DEFAULT_FILTERS['filter-price'],
    'filter-beds': BEDS_4_5PLUS,
    'filter-baths': DEFAULT_FILTERS['filter-baths'],
    'filter-sqft': {
      field: 'sqft',
      options: [
        ['2,800 - 3,000', '2800-2999'],
        ['3,000 - 3,250', '3000-3249'],
        ['3,250 +', '3250-'],
      ],
    },
    'filter-status': DEFAULT_FILTERS['filter-status'],
  },
};

const DALLAS_CITIES = ['Celina', 'Dallas', 'Flower Mound', 'Prosper'];

const STATUS_LABELS: Record<string, string> = {
  moveinready: 'Move in Ready',
  personalizationavailable: 'Personalization Available',
  underconstruction: 'Under Construction',
  sold: 'Sold',
};

const SHEET_LABELS: Record<string, string> = {
  city: 'City',
  community: 'Community',
  price: 'Price',
  beds: 'Bedrooms',
  baths: 'Bathrooms',
  status: 'Status',
  sqft: 'Sq Ft',
};
const SHEET_ORDER = ['city', 'community', 'status', 'price', 'beds', 'baths', 'sqft'];

type DefType = 'single' | 'multi' | 'seg';

interface FilterOption {
  label: string;
  value: string;
}

interface DefSpec {
  key: string;
  type: DefType;
  anyLabel?: string;
  head?: string;
  map?: string;
}

/** A filter whose Webflow elements were all found. */
interface Def extends DefSpec {
  options: FilterOption[];
  enabled: boolean;
  root: HTMLElement;
  trigger: HTMLElement;
  chips: HTMLElement;
  caret: HTMLElement | null;
  menu: HTMLElement;
}

const DEF_SPECS: DefSpec[] = [
  { key: 'city', type: 'single', anyLabel: 'All cities' },
  { key: 'community', type: 'multi' },
  { key: 'price', type: 'single', anyLabel: 'Any price', map: 'filter-price' },
  { key: 'beds', type: 'seg', head: 'Bedrooms', map: 'filter-beds' },
  { key: 'baths', type: 'seg', head: 'Bathrooms', map: 'filter-baths' },
  { key: 'status', type: 'multi', map: 'filter-status' },
  { key: 'sqft', type: 'single', anyLabel: 'Any size', map: 'filter-sqft' },
];

/* ─── Minimal Leaflet typings (window.L is declared in carto.ts) ────────── */

interface LBounds {
  extend: (latlng: [number, number]) => void;
  isValid: () => boolean;
}
interface LMap {
  fitBounds: (bounds: LBounds, options?: { padding?: [number, number]; maxZoom?: number }) => void;
  setView: (center: [number, number], zoom: number) => void;
  invalidateSize: () => void;
  on: (event: 'click', handler: () => void) => void;
}
interface LMarker {
  on: (event: 'mouseover' | 'mouseout' | 'click', handler: () => void) => void;
  getElement: () => HTMLElement | undefined;
  setZIndexOffset: (offset: number) => void;
}
interface LLayerGroup {
  addTo: (map: LMap) => void;
  addLayer: (layer: LMarker) => void;
  clearLayers: () => void;
}
interface LDivIconOptions {
  html: string;
  className: string;
  iconSize: [number, number];
}
interface Leaflet {
  map: (el: HTMLElement, options?: { zoomControl?: boolean; scrollWheelZoom?: boolean }) => LMap;
  tileLayer: (url: string, options?: { attribution?: string }) => { addTo: (map: LMap) => void };
  control: { zoom: (options: { position: string }) => { addTo: (map: LMap) => void } };
  latLngBounds: (latlngs: never[]) => LBounds;
  marker: (
    latlng: [number, number],
    options: { icon: unknown; keyboard?: boolean; title?: string }
  ) => LMarker;
  divIcon: (options: LDivIconOptions) => unknown;
  layerGroup: () => LLayerGroup;
  markerClusterGroup?: (options: {
    showCoverageOnHover: boolean;
    spiderfyOnMaxZoom: boolean;
    maxClusterRadius: number;
    iconCreateFunction: (cluster: { getChildCount: () => number }) => unknown;
  }) => LLayerGroup;
}

declare global {
  interface Window {
    /** Shared Leaflet loader promise (also used by the Markets page embed). */
    __mkLeafletLoad?: Promise<void>;
    __ctClusterLoad?: Promise<unknown>;
    __ctCityInit?: boolean;
  }
}

const getLeaflet = (): Leaflet | undefined => window.L as unknown as Leaflet | undefined;

/* ─── Helpers ───────────────────────────────────────────────────────────── */

function textOf(scope: ParentNode, sel: string): string {
  const node = scope.querySelector(sel);
  return node ? (node.textContent ?? '').trim() : '';
}

function norm(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cityPart(loc: string): string {
  return loc.split(',')[0].trim();
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string | null
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function parseNumber(text: string): number | undefined {
  const m = text
    .toLowerCase()
    .replace(/,/g, '')
    .match(/([0-9]*\.?[0-9]+)\s*([mk])?/);
  if (!m) return undefined;
  let n = parseFloat(m[1]);
  if (m[2] === 'm') n *= 1e6;
  if (m[2] === 'k') n *= 1e3;
  return n;
}

function parseRange(value: string): { min: number; max: number | undefined } {
  const parts = value.split('-');
  return { min: parseFloat(parts[0]), max: parts[1] ? parseFloat(parts[1]) : undefined };
}

function shortPrice(text: string): string {
  const n = parseNumber(text);
  if (!n) return text || 'Home';
  if (n >= 1e6) return '$' + (Math.round(n / 1e4) / 100).toString().replace(/\.?0+$/, '') + 'M';
  return '$' + Math.round(n / 1e3) + 'K';
}

function validCoords(lat: number, lng: number): boolean {
  return isFinite(lat) && isFinite(lng) && !(lat === 0 && lng === 0);
}

function isActivation(e: KeyboardEvent): boolean {
  return e.key === 'Enter' || e.key === ' ';
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function loadLeaflet(): Promise<void> {
  if (!window.__mkLeafletLoad) {
    window.__mkLeafletLoad = getLeaflet()
      ? Promise.resolve()
      : new Promise((resolve, reject) => {
          const css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = LEAFLET_CSS;
          document.head.appendChild(css);
          loadScript(LEAFLET_JS).then(resolve, reject);
        });
  }
  return window.__mkLeafletLoad.then(() => {
    const L = getLeaflet();
    if (!L || L.markerClusterGroup) return;
    if (!window.__ctClusterLoad) window.__ctClusterLoad = loadScript(MARKERCLUSTER_JS);
    return window.__ctClusterLoad.then(
      () => undefined,
      () => {
        console.error(TAG, 'markercluster failed to load; pins will not cluster');
      }
    );
  });
}

interface AgentInfo {
  label: string;
  name: string;
  phone: string;
  photo: string;
}

interface Pin {
  item: HTMLElement;
  card: HTMLElement | null;
  lat: number;
  lng: number;
  price: string;
  href: string;
}

/* ─── Init ──────────────────────────────────────────────────────────────── */

function init(): void {
  if (window.__ctCityInit) return;
  const page = document.querySelector<HTMLElement>('.ct_page');
  const root = page?.querySelector<HTMLElement>('.mk_homes');
  if (!page || !root) {
    console.error(TAG, '.ct_page / .mk_homes not found');
    return;
  }
  if (getComputedStyle(page).display === 'none') return;
  window.__ctCityInit = true;

  const cityLabel = textOf(page, '[dev-target="ct-city-name"]');
  const cityName = norm(cityLabel);
  if (!cityName) console.error(TAG, 'city name not found');
  if (cityLabel) {
    page.querySelectorAll<HTMLElement>('[data-ct-title]').forEach((t) => {
      t.textContent = t.getAttribute('data-ct-title') + ' in ' + cityLabel;
    });
  }
  const helpTitle = root.querySelector<HTMLElement>('[dev-target="ct-help-title"]');
  if (helpTitle && cityLabel) helpTitle.textContent = 'Questions about a ' + cityLabel + ' home?';
  ['communities', 'floorplans'].forEach((v) => {
    const view = root.querySelector('[dev-target="ct-view-' + v + '"]');
    if (view) view.classList.add('ct-is-hidden');
  });

  function inCity(item: HTMLElement): boolean {
    if (!cityName) return true;
    return norm(textOf(item, '[dev-target="ct-item-city"]')) === cityName;
  }
  function getHomes(): HTMLElement[] {
    return Array.from(
      root!.querySelectorAll<HTMLElement>('[dev-target="ct-view-homes"] .w-dyn-item')
    );
  }
  function getCommunities(): HTMLElement[] {
    return Array.from(
      root!.querySelectorAll<HTMLElement>('[dev-target="ct-view-communities"] .w-dyn-item')
    ).filter(inCity);
  }

  /* Account executive per city (Dallas multi-city market) */
  const aeByLocation: Record<string, AgentInfo> = {};
  getCommunities().forEach((item) => {
    const data = item.querySelector<HTMLElement>('[dev-target="ct-ae-data"]');
    if (!data) return;
    const name = textOf(data, '[dev-target="ct-ae-name"]');
    if (!name) return;
    const loc = cityPart(textOf(data, '[dev-target="ct-uc-location"]'));
    const key = norm(loc);
    if (!key || aeByLocation[key]) return;
    const img = data.querySelector<HTMLImageElement>('[dev-target="ct-ae-photo"]');
    aeByLocation[key] = {
      label: loc,
      name,
      phone: textOf(data, '[dev-target="ct-ae-phone"]'),
      photo: img ? (img.getAttribute('src') ?? '') : '',
    };
  });
  const communityMode = Object.keys(aeByLocation).length > 0;

  const agent = {
    name: root.querySelector<HTMLElement>('[dev-target="ct-agent-name"]'),
    names: root.querySelectorAll<HTMLElement>('[dev-target="ct-agent-name"]'),
    phone: root.querySelector<HTMLElement>('[dev-target="ct-agent-phone"]'),
    link: root.querySelector<HTMLElement>('[dev-target="ct-agent-link"]'),
    photo: root.querySelector<HTMLImageElement>('[dev-target="ct-agent-photo"]'),
  };
  const defaultAgent = {
    name: agent.name?.textContent ?? '',
    phone: agent.phone?.textContent ?? '',
    href: agent.link?.getAttribute('href') ?? '',
    photo: agent.photo?.getAttribute('src') ?? '',
    srcset: agent.photo?.getAttribute('srcset') ?? '',
  };
  const agentWrap = root.querySelector<HTMLElement>('.ct_help');
  if (!agentWrap) console.error(TAG, 'help card (.ct_help) not found');

  function setNames(n: string): void {
    agent.names.forEach((x) => {
      x.textContent = n;
    });
  }
  function setAgent(ae: AgentInfo | null): void {
    if (!agent.name) return;
    if (!ae) {
      setNames(defaultAgent.name);
      if (agent.phone) agent.phone.textContent = defaultAgent.phone;
      if (agent.link && defaultAgent.href) agent.link.setAttribute('href', defaultAgent.href);
      if (agent.photo && defaultAgent.photo) {
        agent.photo.setAttribute('src', defaultAgent.photo);
        if (defaultAgent.srcset) agent.photo.setAttribute('srcset', defaultAgent.srcset);
      }
      return;
    }
    setNames(ae.name);
    if (agent.phone) agent.phone.textContent = ae.phone;
    if (agent.link && ae.phone)
      agent.link.setAttribute('href', 'tel:' + ae.phone.replace(/[^0-9+]/g, ''));
    if (agent.photo && ae.photo) {
      agent.photo.removeAttribute('srcset');
      agent.photo.setAttribute('src', ae.photo);
    }
  }
  function updateAgent(): void {
    if (!communityMode || !agentWrap) return;
    const c = state.city && state.city[0];
    const ae = c ? aeByLocation[norm(c)] : null;
    if (ae) setAgent(ae);
    agentWrap.classList.toggle('is-hidden', !ae);
    syncInlineHelp();
  }

  const FILTERS = FILTERS_BY_CITY[cityName] || DEFAULT_FILTERS;

  function homeLocation(item: HTMLElement): string {
    if (communityMode) {
      const uc = cityPart(textOf(item, '[dev-target="ct-item-uc-location"]'));
      return uc || cityLabel;
    }
    return textOf(item, '[fs-list-field="cities"]');
  }
  function rawStatus(item: HTMLElement): string {
    const n = item.querySelector<HTMLElement>('[fs-list-field="status"]');
    if (!n) return '';
    return n.getAttribute('data-ct-status') || (n.textContent ?? '').trim();
  }
  /** Pending and Under Contract count as Sold. */
  function statusKey(item: HTMLElement): string {
    const s = norm(rawStatus(item));
    if (s.indexOf('sold') > -1 || s.indexOf('pending') > -1 || s.indexOf('undercontract') > -1)
      return 'sold';
    return s;
  }
  function itemValue(item: HTMLElement, field: string): string | number | undefined {
    if (field === 'city') return norm(homeLocation(item));
    if (field === 'community') return textOf(item, '[dev-target="community"]'); // referenced Community name
    if (field === 'status') return statusKey(item);
    return parseNumber(textOf(item, '[fs-list-field="' + field + '"]'));
  }
  function statusLabel(item: HTMLElement): string {
    return STATUS_LABELS[statusKey(item)] || rawStatus(item);
  }
  function relabelCards(): void {
    getHomes().forEach((item) => {
      const n = item.querySelector<HTMLElement>('.mk_hcard-status');
      if (!n || n.hasAttribute('data-ct-status')) return;
      n.setAttribute('data-ct-status', (n.textContent ?? '').trim());
      n.textContent = statusLabel(item);
      n.classList.toggle('is-sold', statusKey(item) === 'sold');
    });
  }

  /* Filter setup */
  let homesInCity = getHomes().filter(inCity);
  const fixedCities = cityName === 'dallas' ? DALLAS_CITIES : null;
  const defs: Def[] = [];
  DEF_SPECS.forEach((spec) => {
    let options: FilterOption[] = [];
    let enabled: boolean | undefined;
    if (spec.map) {
      const conf = FILTERS[spec.map];
      options = conf ? conf.options.map((o) => ({ label: o[0], value: o[1] })) : [];
    } else if (spec.key === 'community') {
      // options = the city's Community items (CMS order), not House Neighborhood
      const seen: Record<string, boolean> = {};
      getCommunities().forEach((c) => {
        const t = textOf(c, '[dev-target="community-title"]');
        if (t && !seen[t]) {
          seen[t] = true;
          options.push({ label: t, value: t });
        }
      });
    } else if (spec.key === 'city') {
      let list = fixedCities;
      if (!list && communityMode) {
        const o: Record<string, boolean> = {};
        homesInCity.forEach((it) => {
          const n = homeLocation(it);
          if (n) o[n] = true;
        });
        Object.keys(aeByLocation).forEach((k) => {
          o[aeByLocation[k].label] = true;
        });
        list = Object.keys(o).sort();
      }
      options = (list || []).map((n) => ({ label: n, value: norm(n) }));
      enabled = !!fixedCities || communityMode;
    }
    if (enabled === undefined) enabled = options.length > 0;
    if ((spec.key === 'city' || spec.key === 'community') && cityName !== 'dallas') enabled = false;

    const defRoot = root.querySelector<HTMLElement>(
      '.ct_filter[data-ct-filter="' + spec.key + '"]'
    );
    if (!defRoot) {
      console.error(TAG, 'filter not found:', spec.key);
      return;
    }
    const trigger = defRoot.querySelector<HTMLElement>('.ct_filter-trigger');
    const chips = defRoot.querySelector<HTMLElement>('.ct_filter-chips');
    const caret = defRoot.querySelector<HTMLElement>('.ct_filter-caret');
    const menu = defRoot.querySelector<HTMLElement>('.ct_filter-menu');
    if (caret) caret.innerHTML = ICON_CARET;
    if (menu && spec.type === 'seg') menu.classList.add('is-rooms');
    defRoot.classList.toggle('is-hidden', !enabled);
    if (!trigger || !chips || !menu) {
      console.error(TAG, 'filter parts missing (.ct_filter-trigger / -chips / -menu):', spec.key);
      return;
    }
    if (enabled)
      defs.push({ ...spec, options, enabled, root: defRoot, trigger, chips, caret, menu });
  });

  let state: Record<string, string[]> = {}; // key -> selected values
  const selected = (key: string): string[] => state[key] || [];

  function passes(item: HTMLElement, d: Def, values: string[] | null): boolean {
    if (!values || !values.length) return true;
    const v = itemValue(item, d.key);
    if (d.key === 'city' || d.key === 'community' || d.key === 'status')
      return values.indexOf(v as string) > -1;
    if (typeof v !== 'number') return false;
    return values.some((val) => {
      const r = parseRange(val);
      return v >= r.min && (r.max === undefined || v <= r.max);
    });
  }
  function matchesAll(
    item: HTMLElement,
    exceptKey: string | null,
    extra: string[] | null
  ): boolean {
    return defs.every((d) => passes(item, d, d.key === exceptKey ? extra : selected(d.key)));
  }
  function countFor(d: Def, values: string[]): number {
    return homesInCity.filter((it) => matchesAll(it, d.key, values)).length;
  }
  function totalCount(): number {
    return homesInCity.filter((it) => matchesAll(it, null, null)).length;
  }
  function labelOf(d: Def, value: string): string {
    const opt = d.options.find((o) => o.value === value);
    return opt ? opt.label : value;
  }
  const homesText = (n: number): string => n + (n === 1 ? ' home' : ' homes');

  /* Desktop dropdowns */
  function renderChips(d: Def): void {
    const sel = selected(d.key);
    d.chips.innerHTML = '';
    d.trigger.classList.toggle('is-active', sel.length > 0);
    if (!sel.length) return;
    const chip = el('div', 'ct_chip');
    chip.appendChild(
      el(
        'div',
        'ct_chip-label',
        labelOf(d, sel[0]) + (sel.length > 1 ? ' +' + (sel.length - 1) : '')
      )
    );
    const x = el('div', 'ct_chip-x');
    x.innerHTML = ICON_X;
    x.setAttribute('role', 'button');
    x.setAttribute('tabindex', '0');
    x.setAttribute('aria-label', 'Clear ' + (d.head || d.key) + ' filter');
    const clear = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      setValues(d, []);
    };
    x.addEventListener('click', clear);
    x.addEventListener('keydown', (e) => {
      if (isActivation(e)) clear(e);
    });
    chip.appendChild(x);
    d.chips.appendChild(chip);
  }

  function optionRow(d: Def, opt: FilterOption, isSel: boolean, count: number | null): HTMLElement {
    const row = el('div', 'ct_fopt');
    row.setAttribute('role', d.type === 'multi' ? 'menuitemcheckbox' : 'menuitemradio');
    row.setAttribute('aria-checked', isSel ? 'true' : 'false');
    row.setAttribute('tabindex', '0');
    const disabled = !isSel && count === 0;
    if (d.type === 'multi') {
      const box = el('div', 'ct_fopt-box' + (isSel ? ' is-checked' : ''));
      if (isSel) box.innerHTML = ICON_CHECK;
      row.appendChild(box);
    } else if (isSel) row.classList.add('is-selected');
    row.appendChild(el('div', 'ct_fopt-label', opt.label));
    if (count != null) row.appendChild(el('div', 'ct_fopt-count', String(count)));
    if (d.type === 'single' && isSel) {
      const chk = el('div', 'ct_fopt-check');
      chk.innerHTML = ICON_CHECK;
      row.appendChild(chk);
    }
    if (disabled) {
      row.classList.add('is-disabled');
      row.setAttribute('aria-disabled', 'true');
    }
    const pick = (e: Event) => {
      e.preventDefault();
      if (disabled) return;
      const cur = selected(d.key).slice();
      if (d.type === 'multi') {
        const i = cur.indexOf(opt.value);
        if (i > -1) cur.splice(i, 1);
        else cur.push(opt.value);
        setValues(d, cur);
      } else {
        setValues(d, opt.value === '' || isSel ? [] : [opt.value]);
      }
    };
    row.addEventListener('click', pick);
    row.addEventListener('keydown', (e) => {
      if (isActivation(e)) pick(e);
    });
    return row;
  }

  function renderMenu(d: Def): void {
    const sel = selected(d.key);
    d.menu.innerHTML = '';
    if (d.type === 'seg') {
      d.menu.appendChild(el('div', 'ct_fmenu-head', d.head));
      const rowEl = el('div', 'ct_fseg-row');
      [{ label: 'Any', value: '' } as FilterOption].concat(d.options).forEach((opt) => {
        const isSel = opt.value === '' ? !sel.length : sel.indexOf(opt.value) > -1;
        const count = opt.value === '' ? null : countFor(d, [opt.value]);
        const seg = el('div', 'ct_fseg' + (isSel ? ' is-selected' : ''), opt.label);
        seg.setAttribute('role', 'radio');
        seg.setAttribute('aria-checked', isSel ? 'true' : 'false');
        seg.setAttribute('tabindex', '0');
        const disabled = !isSel && count === 0;
        if (disabled) {
          seg.classList.add('is-disabled');
          seg.setAttribute('aria-disabled', 'true');
        }
        const pick = (e: Event) => {
          e.preventDefault();
          if (disabled) return;
          setValues(d, opt.value ? [opt.value] : []);
        };
        seg.addEventListener('click', pick);
        seg.addEventListener('keydown', (e) => {
          if (isActivation(e)) pick(e);
        });
        rowEl.appendChild(seg);
      });
      d.menu.appendChild(rowEl);
    } else {
      if (d.type === 'single')
        d.menu.appendChild(
          optionRow(d, { label: d.anyLabel || 'Any', value: '' }, !sel.length, countFor(d, []))
        );
      d.options.forEach((opt) => {
        d.menu.appendChild(
          optionRow(d, opt, sel.indexOf(opt.value) > -1, countFor(d, [opt.value]))
        );
      });
    }
    d.menu.appendChild(el('div', 'ct_fmenu-divider'));
    const foot = el('div', 'ct_fmenu-foot');
    const clear = el('div', 'ct_fmenu-clear', 'Clear');
    clear.setAttribute('role', 'button');
    clear.setAttribute('tabindex', '0');
    clear.addEventListener('click', (e) => {
      e.preventDefault();
      setValues(d, []);
    });
    foot.appendChild(clear);
    foot.appendChild(el('div', 'ct_fmenu-total', homesText(totalCount())));
    d.menu.appendChild(foot);
  }

  function renderAll(): void {
    defs.forEach((d) => {
      renderChips(d);
      renderMenu(d);
    });
    renderMobile();
  }

  /* Mobile: Filters button + badge, active chips, bottom sheet */
  const mobileMQ = window.matchMedia('(max-width: 767px)');
  const sheet = root.querySelector<HTMLElement>('.ct_sheet');
  const sheetBody = sheet?.querySelector<HTMLElement>('.ct_sheet-body') ?? null;
  const sheetShow = sheet?.querySelector<HTMLElement>('.ct_sheet-show') ?? null;
  const sheetOpenBtn = root.querySelector<HTMLElement>('[dev-target="ct-sheet-open"]');
  const sheetBadge = root.querySelector<HTMLElement>('.ct_mbtn-badge');
  const mchips = root.querySelector<HTMLElement>('.ct_mchips');
  if (!sheet || !sheetBody || !sheetOpenBtn || !mchips)
    console.error(
      TAG,
      'mobile filter elements missing (.ct_sheet / .ct_sheet-body / [ct-sheet-open] / .ct_mchips)'
    );

  function chipLabel(d: Def, value: string): string {
    const l = labelOf(d, value);
    if (d.key === 'beds') return l + ' beds';
    if (d.key === 'baths') return l + ' baths';
    return l;
  }
  function activeCount(): number {
    return defs.reduce((n, d) => n + selected(d.key).length, 0);
  }
  function mobileChip(d: Def, value: string): HTMLElement {
    const chip = el('div', 'ct_chip');
    chip.appendChild(el('div', 'ct_chip-label', chipLabel(d, value)));
    const x = el('div', 'ct_chip-x');
    x.innerHTML = ICON_X;
    x.setAttribute('role', 'button');
    x.setAttribute('tabindex', '0');
    x.setAttribute('aria-label', 'Remove ' + chipLabel(d, value));
    const remove = (e: Event) => {
      e.preventDefault();
      setValues(
        d,
        selected(d.key).filter((v) => v !== value)
      );
    };
    x.addEventListener('click', remove);
    x.addEventListener('keydown', (e) => {
      if (isActivation(e)) remove(e);
    });
    chip.appendChild(x);
    return chip;
  }
  function sheetOption(d: Def, opt: FilterOption, isSel: boolean, disabled: boolean): HTMLElement {
    const b = el(
      'div',
      'ct_sopt' + (isSel ? ' is-selected' : '') + (disabled ? ' is-disabled' : ''),
      opt.label
    );
    b.setAttribute('role', d.type === 'multi' ? 'checkbox' : 'radio');
    b.setAttribute('aria-checked', isSel ? 'true' : 'false');
    b.setAttribute('tabindex', '0');
    if (disabled) b.setAttribute('aria-disabled', 'true');
    const pick = (e: Event) => {
      e.preventDefault();
      if (disabled) return;
      if (d.type === 'multi') {
        const cur = selected(d.key).slice();
        const i = cur.indexOf(opt.value);
        if (i > -1) cur.splice(i, 1);
        else cur.push(opt.value);
        setValues(d, cur);
      } else setValues(d, opt.value ? [opt.value] : []);
    };
    b.addEventListener('click', pick);
    b.addEventListener('keydown', (e) => {
      if (isActivation(e)) pick(e);
    });
    return b;
  }
  function renderSheet(): void {
    if (!sheetBody) return;
    const scroll = sheetBody.scrollTop;
    sheetBody.innerHTML = '';
    defs
      .slice()
      .sort((a, b) => SHEET_ORDER.indexOf(a.key) - SHEET_ORDER.indexOf(b.key))
      .forEach((d) => {
        const sel = selected(d.key);
        const sec = el('div', 'ct_ssec');
        const lr = el('div', 'ct_ssec-label-row');
        lr.appendChild(el('div', 'ct_ssec-label', SHEET_LABELS[d.key] || d.key));
        const hint = d.type === 'multi' ? 'Select any' : d.type === 'seg' ? 'Minimum' : '';
        if (hint) lr.appendChild(el('div', 'ct_ssec-hint', hint));
        sec.appendChild(lr);
        const opts = el('div', 'ct_ssec-opts');
        opts.setAttribute('role', d.type === 'multi' ? 'group' : 'radiogroup');
        opts.setAttribute('aria-label', SHEET_LABELS[d.key] || d.key);
        if (d.type !== 'multi')
          opts.appendChild(
            sheetOption(
              d,
              { label: d.type === 'seg' ? 'Any' : d.anyLabel || 'Any', value: '' },
              !sel.length,
              false
            )
          );
        d.options.forEach((opt) => {
          const isSel = sel.indexOf(opt.value) > -1;
          opts.appendChild(sheetOption(d, opt, isSel, !isSel && countFor(d, [opt.value]) === 0));
        });
        sec.appendChild(opts);
        sheetBody.appendChild(sec);
      });
    sheetBody.scrollTop = scroll;
    if (sheetShow) sheetShow.textContent = 'Show ' + homesText(totalCount());
  }
  function renderMobile(): void {
    const n = activeCount();
    if (sheetBadge) {
      sheetBadge.textContent = String(n);
      sheetBadge.classList.toggle('is-hidden', n === 0);
    }
    if (mchips) {
      mchips.innerHTML = '';
      defs.forEach((d) => {
        selected(d.key).forEach((v) => {
          mchips.appendChild(mobileChip(d, v));
        });
      });
      mchips.classList.toggle('is-hidden', n === 0);
    }
    renderSheet();
  }

  let sheetReturn: Element | null = null;
  function setSheet(on: boolean): void {
    if (!sheet) return;
    sheet.classList.toggle('is-open', on);
    document.body.style.overflow = on ? 'hidden' : '';
    if (on) {
      sheetReturn = document.activeElement;
      sheet.querySelector<HTMLElement>('.ct_sheet-close')?.focus();
    } else if (sheetReturn instanceof HTMLElement) sheetReturn.focus();
  }
  function resetAll(e: Event): void {
    e.preventDefault();
    state = {};
    updateAgent();
    apply();
  }
  if (sheet) {
    sheetOpenBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      setSheet(true);
    });
    sheet.querySelectorAll('.ct_sheet-close, .ct_sheet-scrim, .ct_sheet-show').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        setSheet(false);
      });
    });
    sheet.querySelector('.ct_sheet-clear')?.addEventListener('click', resetAll);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheet.classList.contains('is-open')) setSheet(false);
    });
    mobileMQ.addEventListener('change', (e) => {
      if (!e.matches && sheet.classList.contains('is-open')) setSheet(false);
    });
  }

  /* Only one desktop menu open at a time */
  let openDef: Def | null = null;
  function setOpen(d: Def, on: boolean): void {
    d.root.classList.toggle('is-open', on);
    d.menu.classList.toggle('is-open', on);
    if (d.caret) d.caret.classList.toggle('is-open', on);
    d.trigger.classList.toggle('is-open', on);
    d.trigger.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function closeAll(): void {
    if (openDef) setOpen(openDef, false);
    openDef = null;
  }
  defs.forEach((d) => {
    const toggle = (e: Event) => {
      if ((e.target as HTMLElement).closest('.ct_chip-x')) return;
      e.preventDefault();
      const wasOpen = openDef === d;
      closeAll();
      if (!wasOpen) {
        setOpen(d, true);
        openDef = d;
      }
    };
    d.trigger.addEventListener('click', toggle);
    d.trigger.addEventListener('keydown', (e) => {
      if (isActivation(e)) toggle(e);
    });
  });
  document.addEventListener('click', (e) => {
    if (openDef && !openDef.root.contains(e.target as Node)) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openDef) {
      const t = openDef.trigger;
      closeAll();
      t.focus();
    }
  });

  function setValues(d: Def, values: string[]): void {
    state[d.key] = values;
    if (d.key === 'city') updateAgent();
    apply();
  }
  const clearAll = root.querySelector<HTMLElement>('.ct_filters-clear');
  if (clearAll) clearAll.addEventListener('click', resetAll);
  else console.error(TAG, 'clear all (.ct_filters-clear) not found');

  /* Pagination (8 per page) */
  let pageNum = 1;
  const homesView = root.querySelector<HTMLElement>('[dev-target="ct-view-homes"]');
  const pagWrap = homesView?.querySelector<HTMLElement>('[dev-target="pagination"]') ?? null;
  const pagList = pagWrap?.querySelector<HTMLElement>('[dev-target="pagination-list"]') ?? null;
  if (!pagWrap || !pagList)
    console.error(PAG_TAG, 'pagination wrapper/list not found in [dev-target="ct-view-homes"]');

  function pageButton(label: string, target: number, cls: string, aria: string, current = false) {
    return (
      '<button type="button" class="mk_pagination-btn' +
      (cls ? ' ' + cls : '') +
      '" data-page="' +
      target +
      '" aria-label="' +
      aria +
      '"' +
      (current ? ' aria-current="page"' : '') +
      '>' +
      label +
      '</button>'
    );
  }
  function renderPagination(pages: number): void {
    if (!pagWrap || !pagList) return;
    pagWrap.classList.toggle('is-hidden', pages <= 1);
    if (pages <= 1) {
      pagList.innerHTML = '';
      return;
    }
    let html = pageButton(
      '‹',
      pageNum - 1,
      'is-arrow' + (pageNum === 1 ? ' is-disabled' : ''),
      'Previous page'
    );
    let last = 0;
    for (let p = 1; p <= pages; p++) {
      if (p === 1 || p === pages || Math.abs(p - pageNum) <= 1) {
        if (last && p - last > 1) html += '<div class="mk_pagination-ellipsis">…</div>';
        html += pageButton(
          String(p),
          p,
          p === pageNum ? 'is-active' : '',
          'Page ' + p,
          p === pageNum
        );
        last = p;
      }
    }
    html += pageButton(
      '›',
      pageNum + 1,
      'is-arrow' + (pageNum === pages ? ' is-disabled' : ''),
      'Next page'
    );
    pagList.innerHTML = html;
  }

  function apply(keepPage = false): void {
    if (!keepPage) pageNum = 1;
    relabelCards();
    const matched: HTMLElement[] = [];
    getHomes().forEach((item) => {
      const here = inCity(item);
      item.classList.toggle('ct-city-hidden', !here);
      const show = matchesAll(item, null, null);
      item.classList.toggle('mk-range-hidden', !show);
      if (here && show) matched.push(item);
      else item.classList.remove('mk_page-hidden');
    });
    const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
    if (pageNum > pages) pageNum = pages;
    const start = (pageNum - 1) * PAGE_SIZE;
    matched.forEach((item, i) => {
      item.classList.toggle('mk_page-hidden', i < start || i >= start + PAGE_SIZE);
    });
    renderPagination(pages);
    renderAll();
    refreshPins();
    syncInlineHelp();
  }

  /* Help Card: on mobile a clone sits after the first visible card */
  let inlineHelp: HTMLElement | null = null;
  function syncInlineHelp(): void {
    if (!agentWrap || !homesView) return;
    const list = homesView.querySelector('.w-dyn-items');
    if (!list) return;
    if (inlineHelp) inlineHelp.remove();
    const first = getHomes().find(
      (item) =>
        !item.classList.contains('ct-city-hidden') &&
        !item.classList.contains('mk-range-hidden') &&
        !item.classList.contains('mk_page-hidden')
    );
    if (!first) return;
    inlineHelp = agentWrap.cloneNode(true) as HTMLElement;
    inlineHelp.classList.add('is-inline');
    inlineHelp.setAttribute('data-ct-inline-help', '');
    inlineHelp.querySelectorAll('[dev-target]').forEach((n) => {
      n.removeAttribute('dev-target');
    });
    first.after(inlineHelp);
  }

  if (pagList) {
    pagList.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-page]');
      if (!btn || btn.classList.contains('is-disabled')) return;
      const target = parseInt(btn.getAttribute('data-page') ?? '', 10);
      if (!target || target === pageNum) return;
      pageNum = target;
      apply(true);
      const anchor = homesView || root;
      const startY = window.pageYOffset;
      const top = Math.max(0, anchor.getBoundingClientRect().top + startY - 100);
      window.scrollTo({ top, behavior: 'smooth' });
      setTimeout(() => {
        if (Math.abs(window.pageYOffset - startY) < 2 && Math.abs(top - startY) > 2)
          window.scrollTo(0, top);
      }, 700);
    });
  }

  /* Map: Leaflet + markercluster, price pins, mobile preview card */
  let map: LMap | null = null;
  let pinLayer: LLayerGroup | null = null;
  let markersByCard = new Map<HTMLElement, LMarker>();
  let refreshTimer: number | undefined;
  let activeMarker: LMarker | null = null;
  const mapCol = root.querySelector<HTMLElement>('.mk_homes-map');

  function pinIcon(L: Leaflet, p: Pin): unknown {
    return L.divIcon({
      html: '<div class="ct_pin">' + shortPrice(p.price) + '</div>',
      className: '',
      iconSize: [0, 0],
    });
  }
  function setActive(marker: LMarker | null, on: boolean): void {
    const m = marker?.getElement();
    if (!marker || !m) return;
    const pin = m.querySelector('.ct_pin');
    if (pin) pin.classList.toggle('is-active', on);
    marker.setZIndexOffset(on ? 1000 : 0);
  }
  function homePins(): Pin[] {
    const pins: Pin[] = [];
    getHomes().forEach((item) => {
      if (item.classList.contains('ct-city-hidden') || item.classList.contains('mk-range-hidden'))
        return;
      const card = item.querySelector<HTMLElement>('[dev-target="home-card"]');
      const lat = parseFloat(textOf(item, '[dev-target="home-lat"]'));
      const lng = parseFloat(textOf(item, '[dev-target="home-long"]'));
      if (!validCoords(lat, lng)) return;
      pins.push({
        item,
        card,
        lat,
        lng,
        price: textOf(item, '[fs-list-field="price"]'),
        href: card?.getAttribute('href') ?? '',
      });
    });
    return pins;
  }

  let preview: HTMLElement | null = null;
  function closePreview(): void {
    if (preview) preview.remove();
    preview = null;
    if (activeMarker) setActive(activeMarker, false);
    activeMarker = null;
  }
  function specLine(item: HTMLElement): string {
    const parts: string[] = [];
    const b = textOf(item, '[fs-list-field="beds"]');
    const ba = textOf(item, '[fs-list-field="baths"]');
    const sq = textOf(item, '[fs-list-field="sqft"]');
    if (b) parts.push(b + ' bd');
    if (ba) parts.push(ba + ' ba');
    if (sq) parts.push(sq.replace(/\s*sq\.?\s*ft/i, '') + ' sq ft');
    return parts.join('  ·  ');
  }
  function openPreview(p: Pin, marker: LMarker): void {
    if (!mapCol) return;
    closePreview();
    activeMarker = marker;
    setActive(marker, true);
    const { item } = p;
    const img = item.querySelector<HTMLImageElement>('.mk_hcard-img');
    const agentName = (agent.name?.textContent ?? '').trim();
    preview = el('div', 'ct_mprev');
    preview.setAttribute('role', 'dialog');
    preview.setAttribute('aria-label', 'Home preview');
    const home = el('div', 'ct_mprev-home');
    const photo = el('div', 'ct_mprev-photo');
    if (img) {
      const pi = el('img', 'ct_mprev-img');
      pi.src = img.currentSrc || img.src;
      pi.alt = '';
      photo.appendChild(pi);
    }
    photo.appendChild(
      el('div', 'ct_mprev-pill' + (statusKey(item) === 'sold' ? ' is-sold' : ''), statusLabel(item))
    );
    home.appendChild(photo);
    const info = el('div', 'ct_mprev-info');
    info.appendChild(
      el(
        'div',
        'ct_mprev-eyebrow',
        textOf(item, '.mk_hcard-type') || textOf(item, '[fs-list-field="cities"]')
      )
    );
    info.appendChild(el('div', 'ct_mprev-price', p.price));
    const addr = textOf(item, '.mk_hcard-address');
    if (addr) info.appendChild(el('div', 'ct_mprev-addr', addr));
    info.appendChild(el('div', 'ct_mprev-specs', specLine(item)));
    home.appendChild(info);
    const x = el('a', 'ct_mprev-close');
    x.href = '#';
    x.setAttribute('aria-label', 'Close preview');
    x.innerHTML = ICON_CLOSE;
    x.addEventListener('click', (e) => {
      e.preventDefault();
      closePreview();
    });
    home.appendChild(x);
    preview.appendChild(home);
    preview.appendChild(el('div', 'ct_mprev-divider'));
    const actions = el('div', 'ct_mprev-actions');
    const ask = el('a', 'ct_mprev-ask', agentName ? 'Talk to ' + agentName : 'Talk to our team');
    ask.href = '#';
    ask.addEventListener('click', (e) => {
      e.preventDefault();
      const field = document.getElementById('ct-lead-name');
      const form = field?.closest('form');
      if (form && field) {
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          field.focus({ preventScroll: true });
        }, 500);
      } else console.error(TAG, 'lead form (#ct-lead-name) not found');
    });
    actions.appendChild(ask);
    const view = el('a', 'ct_mprev-view', 'View home →');
    view.href = p.href || '#';
    actions.appendChild(view);
    preview.appendChild(actions);
    mapCol.appendChild(preview);
  }

  function buildPins(): void {
    const L = getLeaflet();
    if (!map || !pinLayer || !L) return;
    closePreview();
    pinLayer.clearLayers();
    markersByCard = new Map();
    const bounds = L.latLngBounds([]);
    homePins().forEach((p) => {
      const marker = L.marker([p.lat, p.lng], {
        icon: pinIcon(L, p),
        keyboard: true,
        title: shortPrice(p.price),
      });
      marker.on('mouseover', () => {
        if (marker !== activeMarker) setActive(marker, true);
      });
      marker.on('mouseout', () => {
        if (marker !== activeMarker) setActive(marker, false);
      });
      marker.on('click', () => {
        if (mobileMQ.matches) openPreview(p, marker);
        else if (p.href && p.href !== '#') window.location.href = p.href;
      });
      pinLayer!.addLayer(marker);
      if (p.card) markersByCard.set(p.card, marker);
      bounds.extend([p.lat, p.lng]);
    });
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [60, 60], maxZoom: 13 });
    else map.setView([32.9, -96.9], 9);
  }
  function refreshPins(): void {
    if (!map) return;
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(buildPins, 80);
  }
  function syncHover(list: HTMLElement | null, cardSel: string): void {
    if (!list) return;
    list.addEventListener('mouseover', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(cardSel);
      const m = card && markersByCard.get(card);
      if (m && !(e.relatedTarget && card.contains(e.relatedTarget as Node))) setActive(m, true);
    });
    list.addEventListener('mouseout', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(cardSel);
      const m = card && markersByCard.get(card);
      if (m && m !== activeMarker && !(e.relatedTarget && card.contains(e.relatedTarget as Node)))
        setActive(m, false);
    });
  }
  function initMap(): void {
    const L = getLeaflet();
    const mapEl = root!.querySelector<HTMLElement & { _leaflet_id?: number }>(
      '.mk_homes-map-canvas'
    );
    if (!mapEl || !L || mapEl._leaflet_id) return;
    map = L.map(mapEl, { zoomControl: false, scrollWheelZoom: false });
    L.tileLayer(CARTO_TILES, { attribution: '&copy; OpenStreetMap | &copy; CARTO' }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);
    pinLayer = L.markerClusterGroup
      ? L.markerClusterGroup({
          showCoverageOnHover: false,
          spiderfyOnMaxZoom: true,
          maxClusterRadius: 45,
          iconCreateFunction: (c) =>
            L.divIcon({
              html: '<div class="ct_pin-cluster">' + c.getChildCount() + '</div>',
              className: '',
              iconSize: [0, 0],
            }),
        })
      : L.layerGroup();
    pinLayer.addTo(map);
    map.on('click', closePreview);
    buildPins();
    if ('ResizeObserver' in window)
      new ResizeObserver(() => {
        map?.invalidateSize();
      }).observe(mapEl);
    syncHover(homesView, '[dev-target="home-card"]');
  }

  /* Mobile Map / List toggle */
  const viewToggle = root.querySelector<HTMLElement>('[dev-target="ct-view-toggle"]');
  const viewIcon = viewToggle?.querySelector<HTMLElement>('.ct_mbtn-icon') ?? null;
  const viewLabel = viewIcon?.nextElementSibling ?? null;
  const ICON_MAP = viewIcon ? viewIcon.innerHTML : '';
  let mapMode = false;
  function setMapMode(on: boolean): void {
    mapMode = on;
    if (mapCol) mapCol.classList.toggle('is-open', on);
    if (homesView) homesView.classList.toggle('ct-is-hidden', on);
    if (viewLabel) viewLabel.textContent = on ? 'List' : 'Map';
    if (viewIcon) viewIcon.innerHTML = on ? ICON_LIST : ICON_MAP;
    if (viewToggle) viewToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!on) closePreview();
    if (map)
      setTimeout(() => {
        map?.invalidateSize();
        buildPins();
      }, 30);
  }
  if (viewToggle) {
    viewToggle.addEventListener('click', (e) => {
      e.preventDefault();
      setMapMode(!mapMode);
      const f = root!.querySelector('.ct_filters');
      if (f)
        window.scrollTo({
          top: Math.max(0, f.getBoundingClientRect().top + window.pageYOffset - 90),
          behavior: 'smooth',
        });
    });
  } else console.error(TAG, 'map/list toggle ([dev-target="ct-view-toggle"]) not found');
  mobileMQ.addEventListener('change', (e) => {
    if (!e.matches && mapMode) setMapMode(false);
    if (!e.matches) closePreview();
  });

  /* Start: re-apply when Finsweet List (load all) adds more homes */
  const isItem = (n: Node): boolean =>
    n.nodeType === 1 && (n as HTMLElement).classList.contains('w-dyn-item');
  const homesList = root.querySelector('[dev-target="ct-view-homes"] .w-dyn-items');
  if (homesList)
    new MutationObserver((muts) => {
      const real = muts.some(
        (m) => Array.from(m.addedNodes).some(isItem) || Array.from(m.removedNodes).some(isItem)
      );
      if (!real) return; // ignore the inline Help Card clone
      homesInCity = getHomes().filter(inCity);
      apply(true);
    }).observe(homesList, { childList: true });
  apply();
  updateAgent();
  loadLeaflet()
    .then(initMap)
    .catch(() => {
      console.error(TAG, 'failed to load Leaflet');
    });
}

/** Boots the City / Find Home section once the DOM is ready. Safe to call on any page. */
export function initCityFindHome(): void {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
