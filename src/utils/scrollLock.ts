let activeScrollLocks = 0;

/**
 * Reference-counted scroll lock for html/body so overlapping overlays
 * (e.g. mobile drawer + Presentation Mode) never permanently trap page scroll.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  activeScrollLocks += 1;
  if (activeScrollLocks === 1) {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeScrollLocks = Math.max(0, activeScrollLocks - 1);
    if (activeScrollLocks === 0) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  };
}
