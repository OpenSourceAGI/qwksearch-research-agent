/**
 * @fileoverview Shared id / event for the homepage (and `/features`) enterprise
 * conversion box. The box stays collapsed until something asks it to open —
 * usually the footer "Enterprise" link — then scrolls into view.
 */

/** Section `id` and URL hash fragment for the ClosingCta enterprise box. */
export const ENTERPRISE_SECTION_ID = 'enterprise';

/** Dispatched on `window` when a CTA wants the enterprise box open. */
export const OPEN_ENTERPRISE_EVENT = 'qwksearch:open-enterprise';

/** Footer / in-page URL that points at the enterprise conversion box. */
export const ENTERPRISE_SECTION_HREF = `/#${ENTERPRISE_SECTION_ID}`;

/**
 * Mark the enterprise box as the target (hash) and tell listeners to expand
 * and scroll to it. Safe to call from a footer click while the features slab
 * is still lazy-loaded — HomeScrollStack listens and mounts it first.
 */
export function openEnterpriseSignup(): void {
  if (typeof window === 'undefined') return;

  const { pathname, search } = window.location;
  const next = `${pathname}${search}#${ENTERPRISE_SECTION_ID}`;
  if (`${pathname}${search}${window.location.hash}` !== next) {
    window.history.replaceState(null, '', next);
  }

  window.dispatchEvent(new CustomEvent(OPEN_ENTERPRISE_EVENT));
}

/** True when the current URL hash is the enterprise section. */
export function isEnterpriseSignupHash(hash = typeof window !== 'undefined' ? window.location.hash : ''): boolean {
  return hash.replace(/^#/, '') === ENTERPRISE_SECTION_ID;
}
