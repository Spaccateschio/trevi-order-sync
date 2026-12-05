/**
 * Barra compatta dell'Inventario. Il segnaposto è in coordinate di documento e l'altezza della pagina
 * non cambia al passaggio (uno spazio prende il posto della parte richiusa), quindi lo scorrimento
 * non può rimbalzare. Con le altezze note la barra entra solo quando l'intestazione estesa è uscita
 * dallo schermo ed esce prima che lo spazio vuoto diventi visibile.
 */
export function inventoryCompactBar(current: boolean, scrollY: number, markerY: number, stickyInset: number, expandedHeight = 0, compactHeight = 0) {
  const distance = scrollY + stickyInset - markerY;
  return current ? distance > Math.max(4, expandedHeight - compactHeight) : distance > Math.max(24, expandedHeight);
}

/** Spazio che sostituisce la parte richiusa dell'intestazione: l'altezza della pagina resta la stessa. */
export function inventoryHeaderSpacer(compact: boolean, expandedHeight: number, currentHeight: number) {
  return compact ? Math.max(0, expandedHeight - currentHeight) : 0;
}
