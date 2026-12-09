/**
 * Popup «i» accanto al prezzo nella Lista della Spesa: testo scelto dal fornitore,
 * predefinito se vuoto, icona spegnibile, data del listino solo se esiste.
 * Modulo puro: nessun accesso al database.
 */
import { PRICE_TIME_ZONE } from "@/lib/price-info";

export const DEFAULT_PRICE_POPUP_TEXT =
  "Prezzo indicativo, aggiornato in base al listino inviato da Danea. Può variare e non vale per consegne a molti giorni di distanza. Il prezzo definitivo è quello applicato dal fornitore alla consegna.";

export const PRICE_POPUP_MAX_LENGTH = 500;

export type PricePopupSettings = {
  /** Testo scritto dal fornitore; vuoto o assente = testo predefinito. */
  text: string | null;
  /** Il fornitore può scegliere di non mostrare l'icona. */
  showIcon: boolean;
  /** Ultimo aggiornamento reale del listino, se registrato. */
  lastPriceUpdateAt: string | null;
};

/** Testo del popup: quello del fornitore, altrimenti il predefinito. */
export function pricePopupText(text: string | null | undefined): string {
  const own = text?.trim();
  return own ? own.slice(0, PRICE_POPUP_MAX_LENGTH) : DEFAULT_PRICE_POPUP_TEXT;
}

/** L'icona si vede solo se il fornitore non l'ha spenta. */
export const showsPricePopupIcon = (settings: Pick<PricePopupSettings, "showIcon">): boolean => settings.showIcon;

/** «Listino aggiornato il 09/12/2026»: solo con una data valida, altrimenti nessuna riga. */
export function priceListUpdatedLine(at: string | null | undefined): string | null {
  if (!at) return null;
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return null;
  return `Listino aggiornato il ${d.toLocaleDateString("it-IT", { timeZone: PRICE_TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" })}`;
}
