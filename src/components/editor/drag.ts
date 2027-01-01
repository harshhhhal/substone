/** Track only the initiating pointer, even if it leaves the editor. */
export function trackPointer(id: number, move: (event: PointerEvent) => void, finish?: () => void) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  window.addEventListener('pointermove', event => {
    if (event.pointerId === id) move(event);
  }, options);
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== id) return;
    controller.abort();
    finish?.();
  }, options);
  window.addEventListener('pointercancel', event => {
    if (event.pointerId === id) controller.abort();
  }, options);
  window.addEventListener('blur', () => controller.abort(), options);
  window.addEventListener('hashchange', () => controller.abort(), options);
}
