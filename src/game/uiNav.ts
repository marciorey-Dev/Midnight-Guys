export type NavDirection = 'up' | 'down' | 'left' | 'right';

export function getActiveNavContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const scopes = document.querySelectorAll<HTMLElement>('[data-nav-scope="active"]');
  if (scopes.length === 0) return null;
  return scopes[scopes.length - 1];
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), [tabindex="0"]'
    )
  );
  return nodes.filter((el) => {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

export function focusDefaultInActiveScope() {
  const container = getActiveNavContainer();
  if (!container) return;
  const preferred = container.querySelector<HTMLElement>('[data-default-focus="true"]:not(:disabled)');
  if (preferred) {
    preferred.focus({ preventScroll: true });
    return;
  }
  const items = getFocusableElements(container);
  if (items.length > 0) {
    items[0].focus({ preventScroll: true });
  }
}

export function moveSpatialFocus(dir: NavDirection): boolean {
  const container = getActiveNavContainer();
  if (!container) return false;
  const items = getFocusableElements(container);
  if (items.length === 0) return false;

  const active = document.activeElement as HTMLElement | null;
  const currentIdx = active ? items.indexOf(active) : -1;
  if (currentIdx < 0) {
    focusDefaultInActiveScope();
    return true;
  }

  const currRect = items[currentIdx].getBoundingClientRect();
  const cx = currRect.left + currRect.width / 2;
  const cy = currRect.top + currRect.height / 2;

  let bestEl: HTMLElement | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < items.length; i++) {
    if (i === currentIdx) continue;
    const r = items[i].getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    let primary = 0;
    let secondary = 0;
    if (dir === 'right') {
      if (dx <= 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      bestEl = items[i];
    }
  }

  if (bestEl) {
    bestEl.focus({ preventScroll: true });
    bestEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  // Fallback linear step if at boundary
  if (dir === 'down' || dir === 'right') {
    const next = items[(currentIdx + 1) % items.length];
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  } else {
    const prev = items[(currentIdx - 1 + items.length) % items.length];
    prev.focus({ preventScroll: true });
    prev.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }
}
