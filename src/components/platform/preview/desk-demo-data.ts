import type { CalendarItem } from "./calendar-rules";
import type { StickyNote } from "./sticky-notes-rules";

/** «Oggi» dell'anteprima, uguale a quello dei numeri finti. */
export const DEMO_TODAY = "2026-12-16";

/** Post-it e scadenze inventati: servono solo a mostrare la scrivania. */
export const DEMO_NOTES: StickyNote[] = [
  { id: "n1", title: "Chiamare il legale", body: "Far leggere il testo del consenso e l'informativa prima del lancio.", color: "giallo", dueDate: "2026-12-18", pageKey: "pannello", everywhere: true, x: 0.04, y: 0.15, z: 1, doneAt: null },
  { id: "n2", title: "Richieste Vendo", body: "Due aspettano da lunedì: rispondere entro domani.", color: "rosa", dueDate: "2026-12-17", pageKey: "pannello", everywhere: false, x: 0.3, y: 0.55, z: 2, doneAt: null },
  { id: "n3", title: "Idea", body: "Confrontare i prezzi medi di dicembre con quelli di un anno fa.", color: "azzurro", dueDate: null, pageKey: "prezzi", everywhere: false, x: 0.12, y: 0.3, z: 3, doneAt: null },
  { id: "n4", title: "Zone scoperte", body: "Capire perché in alcune province ci sono poche aziende.", color: "verde", dueDate: null, pageKey: "pannello", everywhere: false, x: 0.58, y: 0.2, z: 4, doneAt: null },
  { id: "n5", title: "Rinnovo dominio", body: "Fatto con il commercialista.", color: "arancio", dueDate: "2026-12-10", pageKey: "pannello", everywhere: false, x: 0.8, y: 0.4, z: 5, doneAt: "2026-12-10" },
];

export const DEMO_CALENDAR: CalendarItem[] = [
  { id: "c1", title: "Controllo sincronizzazioni Danea", date: "2026-12-16", time: "15:00", kind: "da-fare", done: false },
  { id: "c2", title: "Riunione con il team interno", date: "2026-12-17", time: "09:30", kind: "promemoria", done: false },
  { id: "c3", title: "Scadenza risposta assistenza", date: "2026-12-14", time: null, kind: "scadenza", done: false },
  { id: "c4", title: "Rivedere le richieste Vendo", date: "2026-12-21", time: null, kind: "da-fare", done: false },
  { id: "c5", title: "Chiusura analisi di dicembre", date: "2026-12-31", time: null, kind: "scadenza", done: false },
  { id: "c6", title: "Verifica accessi del team", date: "2026-12-11", time: null, kind: "da-fare", done: true },
  { id: "c7", title: "Rinnovo informativa privacy", date: "2027-01-12", time: null, kind: "scadenza", done: false },
];
