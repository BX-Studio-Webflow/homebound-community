/**
 * Community / Hero: submit label "Schedule a tour with <first name>" (Figma 4260:18166).
 * Ported from the Webflow "Community / Hero" code embed (`[cm-hero]`).
 */

const TAG = '[cm-hero]';

function init(): void {
  const page = document.querySelector<HTMLElement>('.ct_page');
  if (!page) return;
  const btn = page.querySelector<HTMLElement>('.ct_hero-submit');
  const nameEl = page.querySelector<HTMLElement>('.ct_hero-agent-name > div:last-child');
  if (!btn) {
    console.error(TAG, 'submit button not found');
    return;
  }
  const first = nameEl ? (nameEl.textContent ?? '').trim().split(/\s+/)[0] : '';
  const label = 'Schedule a tour' + (first ? ' with ' + first : '');
  if (btn instanceof HTMLInputElement) btn.value = label;
  else btn.textContent = label;
  btn.setAttribute('data-wait', 'Sending…');
}

/** Sets the hero form's submit label once the DOM is ready. */
export function initCommunityHero(): void {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
