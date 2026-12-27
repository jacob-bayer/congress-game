/** Phones show the panels as bottom sheets. Keep in step with the breakpoint in src/styles/politics/sheet.css. */
const BOTTOM_SHEET = '(max-width: 719.98px)';

/**
 * On phones, dragging the sheet's head (the handle row) down far or fast enough closes the sheet; a
 * shorter drag springs back (ux P3 #13). The × button, Escape and the backdrop still close it too.
 */
export function dragToClose(sheet: HTMLDialogElement, handle: HTMLElement) {
  handle.addEventListener('pointerdown', (down) => {
    if (!window.matchMedia(BOTTOM_SHEET).matches || down.button !== 0 || (down.target as Element).closest('button')) return;
    const startY = down.clientY;
    const startT = down.timeStamp;
    let dy = 0;
    handle.setPointerCapture(down.pointerId);
    sheet.classList.add('is-dragging');
    const move = (e: PointerEvent) => {
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const end = (e: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      sheet.classList.remove('is-dragging');
      const far = dy > Math.min(140, sheet.offsetHeight * 0.3);
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - startT) > 0.6;
      sheet.style.transform = '';
      if (e.type === 'pointerup' && (far || fast)) sheet.close();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
}
