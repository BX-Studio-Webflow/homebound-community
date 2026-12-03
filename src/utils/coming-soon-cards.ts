/**
 * "Coming soon" community cards: the card's `[dev-target="coming-soon-link"]` opens the
 * `[dev-target="hp-cs-modal"]` with the community's Pardot interest-list form in an iframe.
 * Ported from the Webflow "City / Find Home" code embed (`[cs-cards]`).
 *
 * The modal opens/closes through the IX3 custom events `hp-cs-open` / `hp-cs-close` when they
 * exist, and falls back to toggling `display` otherwise.
 */

const TAG = '[cs-cards]';
const CTA_TEXT = 'Join Interest List';
const ANIM_MS = 350;

/** Community name → Pardot form URL. Names are matched loosely (see {@link key}). */
const COMING_SOON_FORMS: Record<string, string> = {
  'Sherley Farms': 'https://go.homebound.com/l/1075232/2026-10-22/pgm35',
  'Westhill Park': 'https://go.homebound.com/l/1075232/2026-11-05/phw33',
};

declare global {
  interface Window {
    __csCardsInit?: boolean;
  }
}

interface Ix3 {
  emit?: (name: string) => void;
}
interface WebflowWithRequire {
  require?: (module: string) => Ix3 | undefined;
}

function key(s: string | null | undefined): string {
  return (s ?? '')
    .toLowerCase()
    .replace(/[.,#\-/_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\bsaint\b/g, 'st');
}

function ix3Emit(name: string): boolean {
  try {
    const wf = window.Webflow as unknown as WebflowWithRequire | undefined;
    const ix = wf?.require?.('ix3');
    if (ix && typeof ix.emit === 'function') {
      ix.emit(name);
      return true;
    }
  } catch {
    /* IX3 not available */
  }
  return false;
}

function init(): void {
  if (window.__csCardsInit) return; // only once per page
  window.__csCardsInit = true;

  const forms: Record<string, string> = {};
  Object.keys(COMING_SOON_FORMS).forEach((n) => {
    forms[key(n)] = COMING_SOON_FORMS[n];
  });

  const modal = document.querySelector<HTMLElement>('[dev-target="hp-cs-modal"]');
  if (!modal) {
    console.error(TAG, 'coming soon modal not found ([dev-target="hp-cs-modal"])');
    return;
  }
  const frame = modal.querySelector<HTMLElement>('[dev-target="hp-cs-frame"]');
  const closeBtn = modal.querySelector<HTMLElement>('[dev-target="hp-cs-close"]');
  if (!frame) {
    console.error(TAG, 'modal frame not found ([dev-target="hp-cs-frame"])');
    return;
  }
  if (!closeBtn) console.error(TAG, 'modal close button not found ([dev-target="hp-cs-close"])');

  function formFor(btn: HTMLElement): string {
    const card = btn.closest('.ct_ccard');
    if (!card) return '';
    const name = card.querySelector('[dev-target="community-title"]');
    return name ? forms[key(name.textContent)] || '' : '';
  }

  document
    .querySelectorAll<HTMLElement>('.ct_ccard [dev-target="coming-soon-link"]')
    .forEach((btn) => {
      if (!formFor(btn)) return;
      btn.textContent = CTA_TEXT;
      btn.setAttribute('aria-haspopup', 'dialog');
    });

  let isOpen = false;
  let lastFocus: Element | null = null;
  let prevOverflow: { html: string; body: string; pad: string } | null = null;
  let cleanupTimer: number | undefined;

  function lockScroll(on: boolean): void {
    const html = document.documentElement;
    const { body } = document;
    if (on) {
      if (prevOverflow) return;
      const scrollbar = window.innerWidth - html.clientWidth;
      prevOverflow = {
        html: html.style.overflow,
        body: body.style.overflow,
        pad: body.style.paddingRight,
      };
      if (scrollbar > 0)
        body.style.paddingRight =
          (parseFloat(getComputedStyle(body).paddingRight) || 0) + scrollbar + 'px';
      html.style.overflow = 'hidden';
      body.style.overflow = 'hidden';
    } else if (prevOverflow) {
      html.style.overflow = prevOverflow.html;
      body.style.overflow = prevOverflow.body;
      body.style.paddingRight = prevOverflow.pad;
      prevOverflow = null;
    }
  }

  function open(src: string): void {
    window.clearTimeout(cleanupTimer);
    let iframe = frame!.querySelector('iframe');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.className = 'hp_cs-modal-iframe';
      iframe.title = 'Join the interest list';
      iframe.setAttribute('allowtransparency', 'true');
      frame!.appendChild(iframe);
    }
    if (iframe.getAttribute('src') !== src) iframe.setAttribute('src', src);
    lastFocus = document.activeElement;
    isOpen = true;
    lockScroll(true);
    if (!ix3Emit('hp-cs-open')) modal!.style.display = 'flex';
    setTimeout(() => {
      if (isOpen && closeBtn) closeBtn.focus({ preventScroll: true });
    }, ANIM_MS);
  }

  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    if (!ix3Emit('hp-cs-close')) modal!.style.display = 'none';
    lockScroll(false);
    if (lastFocus instanceof HTMLElement) lastFocus.focus({ preventScroll: true });
    cleanupTimer = window.setTimeout(() => {
      frame!.querySelector('iframe')?.setAttribute('src', 'about:blank');
    }, ANIM_MS);
  }

  document.addEventListener(
    'click',
    (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>(
        '.ct_ccard [dev-target="coming-soon-link"]'
      );
      if (!btn) return;
      const src = formFor(btn);
      if (!src) return;
      e.preventDefault();
      e.stopPropagation();
      open(src);
    },
    true
  );
  if (closeBtn)
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      close();
    });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

/** Boots the coming-soon card modal once the DOM is ready. Safe to call on any page. */
export function initComingSoonCards(): void {
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
}
