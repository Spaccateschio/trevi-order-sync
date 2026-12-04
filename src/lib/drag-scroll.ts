/**
 * Scorrimento trascinando con il mouse (il dito scorre già da solo): serve nelle strisce senza barra visibile.
 * Sola presentazione: non cambia dati e non tocca i comandi, salvo annullare il clic che chiude un trascinamento.
 */
type Axis = "x" | "y";
const attached = new WeakSet<HTMLElement>();
const THRESHOLD = 5;

function attach(node: HTMLElement, axis: Axis) {
  if (attached.has(node)) return;
  attached.add(node);
  node.addEventListener("pointerdown", (down) => {
    if (down.pointerType !== "mouse" || down.button !== 0) return;
    const target = down.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    const room = axis === "x" ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight;
    if (room <= 0) return;
    const start = axis === "x" ? down.clientX : down.clientY;
    const from = axis === "x" ? node.scrollLeft : node.scrollTop;
    let moved = false;
    const move = (event: PointerEvent) => {
      const delta = (axis === "x" ? event.clientX : event.clientY) - start;
      if (!moved && Math.abs(delta) < THRESHOLD) return;
      if (!moved) {
        moved = true;
        node.style.userSelect = "none";
        window.getSelection()?.removeAllRanges();
      }
      if (axis === "x") node.scrollLeft = from - delta;
      else node.scrollTop = from - delta;
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (!moved) return;
      node.style.userSelect = "";
      // Il rilascio dopo un trascinamento non deve premere il comando sotto il puntatore.
      const swallow = (click: MouseEvent) => { click.preventDefault(); click.stopPropagation(); };
      node.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => node.removeEventListener("click", swallow, { capture: true }), 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  });
}

/** Ref stabili: `ref={dragScrollX}` su una striscia orizzontale, `ref={dragScrollY}` su un elenco verticale. */
export const dragScrollX = (node: HTMLElement | null) => { if (node) attach(node, "x"); };
export const dragScrollY = (node: HTMLElement | null) => { if (node) attach(node, "y"); };
