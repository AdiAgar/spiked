// busy = something is animating/being dragged, so the window shouldn't clip or pass clicks through

const listeners = new Set();
let busy = 0;
export function setBusy(delta) {
  busy = Math.max(0, busy + delta);
  listeners.forEach((f) => f(busy > 0));
}
export function isBusy() { return busy > 0; }
export function onBusy(f) { listeners.add(f); return () => listeners.delete(f); }

export function dragHandler({ onStart, onMove, onEnd, onTap, threshold = 4, shouldIgnore }) {
  return (e) => {
    if (e.button !== 0) return;
    if (shouldIgnore && shouldIgnore(e)) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;
    const move = (ev) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > threshold) {
        dragging = true;
        setBusy(1);
        document.body.classList.add('dragging');
        onStart && onStart(ev);
      }
      if (dragging) { ev.preventDefault(); onMove && onMove(dx, dy, ev); }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (dragging) {
        document.body.classList.remove('dragging');
        onEnd && onEnd(ev.clientX - sx, ev.clientY - sy, ev);
        setBusy(-1);
        const stop = (ce) => { ce.stopPropagation(); ce.preventDefault(); };
        window.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
      } else {
        onTap && onTap(ev);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
}
