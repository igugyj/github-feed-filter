import type { Config } from '../types';

const CLICK_DEBOUNCE_MS = 800;
const TIMELINE_ACTION = 'timeline_more_items';
const TIMELINE_CONTAINER = '#js-progressive-timeline-item-container';

interface Target {
  form: HTMLFormElement;
  button: HTMLButtonElement;
}

let currentCfg: Config | null = null;
let currentUrl = '';
let loadedPages = 0;
let lastClickAt = 0;
let autoObserver: IntersectionObserver | null = null;
let observedForm: HTMLFormElement | null = null;
let observedButton: HTMLButtonElement | null = null;

function isHidden(el: Element): boolean {
  if (el.closest('[hidden], .gff-hide')) return true;
  const view = el.ownerDocument.defaultView;
  if (!view) return false;

  // jsdom has no layout, and GitHub hides elements with classes/attributes as
  // well as inline styles, so check computed display up the tree.
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (view.getComputedStyle(node).display === 'none') return true;
  }
  const style = view.getComputedStyle(el);
  return style.visibility === 'hidden' || style.visibility === 'collapse';
}

function isTimelineForm(form: Element): boolean {
  const action = form.getAttribute('action') || '';
  if (action.includes(TIMELINE_ACTION)) return true;
  return !!form.closest(TIMELINE_CONTAINER);
}

// Prefer the actual pagination button; some forms also contain other
// submit buttons (for example the timeline "N hidden items" control).
function findButton(form: Element): HTMLButtonElement | null {
  return (
    form.querySelector<HTMLButtonElement>('button[data-disable-with]') ??
    form.querySelector<HTMLButtonElement>('button.ajax-pagination-btn')
  );
}

function targetFromForm(form: HTMLFormElement): Target | null {
  if (isTimelineForm(form) || isHidden(form)) return null;
  const button = findButton(form);
  return button ? { form, button } : null;
}

function findBottomMostTarget(): Target | null {
  const forms = document.querySelectorAll<HTMLFormElement>('form.js-ajax-pagination');
  // The bottom-most form belongs to the list the user is scrolling through.
  // Starting several lists at once is surprising, so only this one is used.
  for (let i = forms.length - 1; i >= 0; i--) {
    const target = targetFromForm(forms[i]);
    if (target) return target;
  }
  return null;
}

// Keep observing the current form while it is still usable. This pauses
// auto-loading instead of jumping to another list when the current button is
// temporarily disabled or its form is being replaced.
function keepObservedTarget(): Target | null {
  if (!observedForm || !observedForm.isConnected) return null;
  return targetFromForm(observedForm);
}

function destroyAutoLoad(): void {
  if (autoObserver) autoObserver.disconnect();
  autoObserver = null;
  observedForm = null;
  observedButton = null;
}

function maybeAutoClick(): void {
  const cfg = currentCfg;
  if (!cfg || !cfg.autoLoad.enabled || document.hidden) return;
  if (cfg.autoLoad.maxPages > 0 && loadedPages >= cfg.autoLoad.maxPages) return;
  const btn = observedButton;
  if (!btn || !btn.isConnected || btn.disabled || isHidden(btn)) return;

  const now = Date.now();
  if (now - lastClickAt < CLICK_DEBOUNCE_MS) return; // debounce double clicks
  lastClickAt = now;
  loadedPages++;
  btn.click();
}

/**
 * Arm (or disarm) the observer for the bottom-most native Load more button.
 * `active` is the URL gate; `cutoffReached` is true when the feed time filter
 * has hidden old cards and pagination should stop.
 */
export function applyAutoLoad(cfg: Config, active: boolean, cutoffReached: boolean): void {
  currentCfg = cfg;

  const url = location.href;
  if (url !== currentUrl) {
    currentUrl = url;
    loadedPages = 0;
    lastClickAt = 0;
  }

  if (!active || !cfg.autoLoad.enabled || cutoffReached) {
    destroyAutoLoad();
    return;
  }

  const target = keepObservedTarget() ?? findBottomMostTarget();
  if (!target) {
    destroyAutoLoad();
    return;
  }

  if (target.button === observedButton && autoObserver) {
    observedForm = target.form;
    return;
  }

  if (autoObserver) autoObserver.disconnect();
  observedForm = target.form;
  observedButton = target.button;
  autoObserver = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) maybeAutoClick();
      }
    },
    { rootMargin: '240px' }
  );
  autoObserver.observe(target.button);
}

/** Reset the page counter (for example when the panel changes the limit). */
export function resetAutoLoadCount(): void {
  loadedPages = 0;
}
