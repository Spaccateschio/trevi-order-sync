/** Anteprima del nuovo Pannello piattaforma: solo dati finti e regole pure, nessuna lettura. */

export type PlatformPath =
  | "/piattaforma"
  | "/piattaforma/aziende"
  | "/piattaforma/richieste-vendo"
  | "/piattaforma/utenti"
  | "/piattaforma/assistenza"
  | "/piattaforma/statistiche"
  | "/piattaforma/analisi"
  | "/piattaforma/abbonamenti"
  | "/piattaforma/registro"
  | "/piattaforma/team"
  | "/piattaforma/impostazioni";

export type HomeTask = {
  key: "vendo" | "avvisi" | "assistenza" | "sincronizzazione";
  label: string;
  count: number;
  detail: string;
  action: string;
  /** null = la pagina di destinazione non esiste ancora. */
  to: PlatformPath | null;
  /** Schermata dell'anteprima da aprire al posto di una pagina che non esiste ancora. */
  view?: PreviewView;
  source: string;
};

export type PreviewView = "pannello" | "avvisi" | "assistenza" | "sincronizzazione";

export type PlatformAlert = {
  id: string;
  kind: "vendo" | "azienda" | "sincronizzazione" | "assistenza";
  title: string;
  body: string;
  when: string;
  read: boolean;
  to: PlatformPath | null;
  view: PreviewView | null;
};

export type TicketStatus = "aperta" | "in_lavorazione" | "chiusa";
export type TicketMessage = { id: string; from: "azienda" | "team"; who: string; text: string; when: string };
export type SupportTicket = { id: string; subject: string; company: string; author: string; status: TicketStatus; openedAt: string; messages: TicketMessage[] };

export type DaneaRun = { id: string; company: string; at: string; when: string; outcome: "in_corso" | "completato" | "fallito"; source: "postazione" | "manuale"; error: string | null; issues: number };
export type DaneaIssue = { id: string; company: string; productCode: string | null; field: string | null; reason: string };
export type DaneaAuthFailure = { id: string; username: string | null; reason: string; hint: string | null; when: string };
export type IncassiArrival = { id: string; company: string; lastDocument: string; lastVersion: string };

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = { aperta: "Aperta", in_lavorazione: "In lavorazione", chiusa: "Chiusa" };

export function unreadAlerts(alerts: readonly PlatformAlert[]): PlatformAlert[] {
  return alerts.filter((alert) => !alert.read);
}

/** «Letto» riguarda solo l'avviso: non cambia la richiesta o il problema a cui si riferisce. */
export function markAlertsRead(alerts: readonly PlatformAlert[], ids: readonly string[]): PlatformAlert[] {
  return alerts.map((alert) => (ids.includes(alert.id) ? { ...alert, read: true } : alert));
}

/** Una richiesta resta «da fare» finché non è chiusa. */
export function openTickets(tickets: readonly SupportTicket[]): SupportTicket[] {
  return tickets.filter((ticket) => ticket.status !== "chiusa");
}

/** Aziende il cui ULTIMO invio Danea è fallito: un invio riuscito dopo un errore chiude il problema. */
export function failedSyncCompanies(runs: readonly DaneaRun[]): string[] {
  const latest = new Map<string, DaneaRun>();
  for (const run of runs) {
    const current = latest.get(run.company);
    if (!current || run.at > current.at) latest.set(run.company, run);
  }
  return [...latest.values()].filter((run) => run.outcome === "fallito").map((run) => run.company);
}

export type HomeFigure = { key: string; label: string; value: string; sub: string; source: string; alert?: boolean };
export type HomeDay = { label: string; orders: number; today?: boolean };
export type HomeActivity = { id: string; who: string; what: string; section: string; when: string };

/** Solo ciò che richiede davvero attenzione: una riga a zero non compare. */
export function openTasks(tasks: readonly HomeTask[]): HomeTask[] {
  return tasks.filter((task) => task.count > 0);
}

/** Altezza della barra in percentuale del giorno più alto; un giorno con ordini resta sempre visibile. */
export function barHeight(orders: number, days: readonly HomeDay[]): number {
  const max = Math.max(0, ...days.map((day) => day.orders));
  if (max === 0 || orders <= 0) return 0;
  return Math.max(6, Math.round((orders / max) * 100));
}

export const PLATFORM_HOME_DEMO = {
  greeting: "Buongiorno, Andrea",
  date: "mercoledì 9 dicembre",
  tasks: [
    { key: "vendo", label: "Richieste Vendo da approvare", count: 3, detail: "La più vecchia aspetta da 2 giorni", action: "Apri richieste", to: "/piattaforma/richieste-vendo", source: "Esiste: company_sell_requests, righe con status «in_attesa» (lettura platform_sell_requests)." },
    { key: "avvisi", label: "Avvisi non letti", count: 5, detail: "2 nuove aziende, 3 eventi", action: "Apri avvisi", to: null, view: "avvisi", source: "Da creare: avvisi della piattaforma, separati da notifications (che è solo per le aziende), con «letto» per persona." },
    { key: "assistenza", label: "Richieste di assistenza aperte", count: 2, detail: "1 senza risposta da ieri", action: "Apri assistenza", to: null, view: "assistenza", source: "Da creare: richieste di assistenza con messaggi; si contano quelle non chiuse." },
    { key: "sincronizzazione", label: "Problemi di sincronizzazione", count: 1, detail: "Danea: ultimo invio di un'azienda non riuscito", action: "Vedi dettaglio", to: null, view: "sincronizzazione", source: "Esiste: danea_sync_runs, aziende il cui ultimo invio ha outcome «fallito». Incassi non entra nel numero: non ha un registro errori." },
  ] satisfies HomeTask[],
  figures: [
    { key: "ordini", label: "Ordini di oggi", value: "42", sub: "ieri 38", source: "Esiste: purchase_orders.created_at. Deciso: tutti gli ordini creati (bozze e telefonici compresi), giorno italiano (mezzanotte di Roma)." },
    { key: "aziende", label: "Aziende attive", value: "18", sub: "su 21 registrate", source: "Esiste: companies.status = «attivo»." },
    { key: "utenti", label: "Nuovi utenti", value: "4", sub: "oggi", source: "Esiste: profiles.created_at." },
    { key: "incassi", label: "Ultimo arrivo da Incassi", value: "07:12", sub: "oggi, 28 minuti fa", source: "Esiste: hub_contab_documenti.updated_at e hub_contab_versioni.applied_at (il più recente)." },
    { key: "danea", label: "Ultimo arrivo da Danea", value: "ieri 19:40", sub: "1 invio non riuscito", alert: true, source: "Esiste: danea_sync_runs.finished_at con outcome." },
  ] satisfies HomeFigure[],
  days: [
    { label: "gio", orders: 31 }, { label: "ven", orders: 44 }, { label: "sab", orders: 52 }, { label: "dom", orders: 9 },
    { label: "lun", orders: 36 }, { label: "mar", orders: 38 }, { label: "mer", orders: 42, today: true },
  ] satisfies HomeDay[],
  daysSource: "Esiste: purchase_orders.created_at raggruppato per giorno per giorno italiano; tutti gli ordini creati.",
  activities: [
    { id: "a1", who: "Andrea Amato", what: "Ha approvato la richiesta Vendo di Ortofrutta Bianchi", section: "Aziende", when: "oggi 07:05" },
    { id: "a2", who: "Giulia Rossi", what: "Ha aperto la scheda di Bar Centrale", section: "Assistenza", when: "oggi 06:48" },
    { id: "a3", who: "Andrea Amato", what: "Ha aggiunto Giulia Rossi al team interno", section: "Team interno", when: "ieri 18:20" },
    { id: "a4", who: "Giulia Rossi", what: "Ha disattivato un utente di Trattoria Roma", section: "Utenti", when: "ieri 16:02" },
    { id: "a5", who: "Andrea Amato", what: "Ha rifiutato la richiesta Vendo di Verdi Srl", section: "Aziende", when: "ieri 11:30" },
  ] satisfies HomeActivity[],
  alerts: [
    { id: "n1", kind: "vendo", title: "Nuova richiesta Vendo", body: "Ortofrutta Bianchi chiede di attivare Vendo.", when: "oggi 06:52", read: false, to: "/piattaforma/richieste-vendo", view: null },
    { id: "n2", kind: "azienda", title: "Nuova azienda registrata", body: "Bar Centrale Srl si è registrata.", when: "oggi 06:30", read: false, to: "/piattaforma/aziende", view: null },
    { id: "n3", kind: "azienda", title: "Nuova azienda registrata", body: "Trattoria Roma si è registrata.", when: "ieri 21:10", read: false, to: "/piattaforma/aziende", view: null },
    { id: "n4", kind: "sincronizzazione", title: "Invio Danea non riuscito", body: "Frutta Sud Srl: l'ultimo invio è fallito.", when: "ieri 19:40", read: false, to: null, view: "sincronizzazione" },
    { id: "n5", kind: "assistenza", title: "Nuova richiesta di assistenza", body: "Bar Centrale Srl: «Non vedo il listino del fornitore».", when: "ieri 17:15", read: false, to: null, view: "assistenza" },
    { id: "n6", kind: "vendo", title: "Nuova richiesta Vendo", body: "Verdi Srl chiede di attivare Vendo.", when: "lun 10:02", read: true, to: "/piattaforma/richieste-vendo", view: null },
    { id: "n7", kind: "assistenza", title: "Nuova risposta a una richiesta", body: "Trattoria Roma ha risposto: «Come aggiungo un collaboratore?».", when: "lun 09:15", read: true, to: null, view: "assistenza" },
  ] satisfies PlatformAlert[],
  tickets: [
    { id: "t1", subject: "Non vedo il listino del fornitore", company: "Bar Centrale Srl", author: "Marco Neri", status: "aperta", openedAt: "ieri 17:15", messages: [
      { id: "m1", from: "azienda", who: "Marco Neri", text: "Da ieri non vedo più i prezzi del mio fornitore nella Lista della spesa. Potete controllare?", when: "ieri 17:15" },
    ] },
    { id: "t2", subject: "Come aggiungo un collaboratore?", company: "Trattoria Roma", author: "Lucia Verdi", status: "in_lavorazione", openedAt: "lun 08:40", messages: [
      { id: "m2", from: "azienda", who: "Lucia Verdi", text: "Vorrei far entrare il mio magazziniere, ma non trovo dove invitarlo.", when: "lun 08:40" },
      { id: "m3", from: "team", who: "Giulia Rossi", text: "Buongiorno, si fa da Impostazioni → Persone → Invita. Mi dice se lo vede?", when: "lun 09:02" },
      { id: "m4", from: "azienda", who: "Lucia Verdi", text: "Trovato, ma l'invito non gli arriva.", when: "lun 09:15" },
    ] },
    { id: "t3", subject: "Cambio email di accesso", company: "Ortofrutta Bianchi", author: "Paolo Bianchi", status: "chiusa", openedAt: "3 dic", messages: [
      { id: "m5", from: "azienda", who: "Paolo Bianchi", text: "Devo cambiare l'email con cui entro.", when: "3 dic 11:20" },
      { id: "m6", from: "team", who: "Andrea Amato", text: "Fatto dalla sua pagina Profilo: confermi dalla nuova casella.", when: "3 dic 12:05" },
    ] },
  ] satisfies SupportTicket[],
  sync: {
    daneaRuns: [
      { id: "r1", company: "Frutta Sud Srl", at: "2026-12-08T19:40", when: "ieri 19:40", outcome: "fallito", source: "postazione", error: "File ricevuto incompleto: importazione interrotta.", issues: 0 },
      { id: "r2", company: "Frutta Sud Srl", at: "2026-12-08T07:05", when: "ieri 07:05", outcome: "completato", source: "postazione", error: null, issues: 0 },
      { id: "r3", company: "Ortofrutta Bianchi", at: "2026-12-09T06:10", when: "oggi 06:10", outcome: "completato", source: "postazione", error: null, issues: 2 },
      { id: "r4", company: "Verdi Srl", at: "2026-12-09T05:55", when: "oggi 05:55", outcome: "completato", source: "manuale", error: null, issues: 0 },
    ] satisfies DaneaRun[],
    daneaIssues: [
      { id: "i1", company: "Ortofrutta Bianchi", productCode: "0412", field: "U.M.", reason: "Unità di misura non riconosciuta: prodotto saltato." },
      { id: "i2", company: "Ortofrutta Bianchi", productCode: "0977", field: "Prezzo", reason: "Prezzo non numerico: valore ignorato." },
    ] satisfies DaneaIssue[],
    authFailures: [
      { id: "f1", username: "postazione-magazzino", reason: "Password non valida", hint: "rete 93.41.x.x", when: "ieri 19:38" },
      { id: "f2", username: null, reason: "Postazione sconosciuta", hint: null, when: "lun 22:14" },
    ] satisfies DaneaAuthFailure[],
    incassi: [
      { id: "h1", company: "Ortofrutta Bianchi", lastDocument: "oggi 07:12", lastVersion: "oggi 07:12" },
      { id: "h2", company: "Frutta Sud Srl", lastDocument: "6 dic 18:30", lastVersion: "6 dic 18:31" },
    ] satisfies IncassiArrival[],
  },
  activitiesSource: "Esiste: platform_audit_log (actor_user_id, section, action, details, created_at). Il nome di chi ha agito va ricavato da profiles: oggi il Pannello non lo mostra.",
};
