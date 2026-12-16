import { useSyncExternalStore } from "react";

import type { CalendarItem } from "./calendar-rules";
import { DEMO_CALENDAR, DEMO_NOTES } from "./desk-demo-data";
import type { StickyNote } from "./sticky-notes-rules";

/**
 * Scrivania dell'anteprima: post-it e calendario vivono solo in memoria nella pagina aperta.
 * Restano passando da una pagina all'altra dell'anteprima, spariscono ricaricando; nulla viene salvato o inviato.
 */
export type DeskState = { notes: StickyNote[]; items: CalendarItem[]; collected: boolean | null; seq: number };

const INITIAL: DeskState = { notes: DEMO_NOTES, items: DEMO_CALENDAR, collected: null, seq: 100 };
let state = INITIAL;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function updateDesk(change: (current: DeskState) => DeskState) {
  state = change(state);
  listeners.forEach((listener) => listener());
}

export const useDesk = () => useSyncExternalStore(subscribe, () => state, () => INITIAL);
