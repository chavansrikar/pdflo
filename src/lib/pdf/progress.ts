/**
 * Cooperative yielding for long, page-by-page jobs.
 *
 * PDF work runs in the tab, so a loop that processes hundreds of pages can
 * starve rendering and make progress bars look frozen. Yielding once per page
 * lets the browser paint the new progress value and keeps cancel/scroll
 * responsive without needing a separate worker bundle.
 */
export async function yieldToBrowser(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof window.requestAnimationFrame === 'function') {
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    return;
  }
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}
