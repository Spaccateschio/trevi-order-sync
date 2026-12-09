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
  source: string;
};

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
    { key: "avvisi", label: "Avvisi non letti", count: 5, detail: "2 nuove aziende, 3 eventi", action: "Apri avvisi", to: null, source: "Non esiste: la campanella della piattaforma oggi usa dati finti; notifications è solo per le aziende." },
    { key: "assistenza", label: "Richieste di assistenza aperte", count: 2, detail: "1 senza risposta da ieri", action: "Apri assistenza", to: "/piattaforma/assistenza", source: "Non esiste: nessuna tabella di assistenza; la pagina attuale è dimostrativa." },
    { key: "sincronizzazione", label: "Problemi di sincronizzazione", count: 1, detail: "Danea: ultimo invio di un'azienda non riuscito", action: "Vedi dettaglio", to: null, source: "Esiste in parte: danea_sync_runs (outcome, error_message), danea_sync_issues, danea_auth_failures. Per Incassi non c'è un registro errori." },
  ] satisfies HomeTask[],
  figures: [
    { key: "ordini", label: "Ordini di oggi", value: "42", sub: "ieri 38", source: "Esiste: purchase_orders.created_at (oggi il conteggio usa la mezzanotte del server, non quella italiana)." },
    { key: "aziende", label: "Aziende attive", value: "18", sub: "su 21 registrate", source: "Esiste: companies.status = «attivo»." },
    { key: "utenti", label: "Nuovi utenti", value: "4", sub: "oggi", source: "Esiste: profiles.created_at." },
    { key: "incassi", label: "Ultimo arrivo da Incassi", value: "07:12", sub: "oggi, 28 minuti fa", source: "Esiste: hub_contab_documenti.updated_at e hub_contab_versioni.applied_at (il più recente)." },
    { key: "danea", label: "Ultimo arrivo da Danea", value: "ieri 19:40", sub: "1 invio non riuscito", alert: true, source: "Esiste: danea_sync_runs.finished_at con outcome." },
  ] satisfies HomeFigure[],
  days: [
    { label: "gio", orders: 31 }, { label: "ven", orders: 44 }, { label: "sab", orders: 52 }, { label: "dom", orders: 9 },
    { label: "lun", orders: 36 }, { label: "mar", orders: 38 }, { label: "mer", orders: 42, today: true },
  ] satisfies HomeDay[],
  daysSource: "Esiste: purchase_orders.created_at raggruppato per giorno (da decidere quali ordini contare: tutti o solo quelli inviati).",
  activities: [
    { id: "a1", who: "Andrea Amato", what: "Ha approvato la richiesta Vendo di Ortofrutta Bianchi", section: "Aziende", when: "oggi 07:05" },
    { id: "a2", who: "Giulia Rossi", what: "Ha aperto la scheda di Bar Centrale", section: "Assistenza", when: "oggi 06:48" },
    { id: "a3", who: "Andrea Amato", what: "Ha aggiunto Giulia Rossi al team interno", section: "Team interno", when: "ieri 18:20" },
    { id: "a4", who: "Giulia Rossi", what: "Ha disattivato un utente di Trattoria Roma", section: "Utenti", when: "ieri 16:02" },
    { id: "a5", who: "Andrea Amato", what: "Ha rifiutato la richiesta Vendo di Verdi Srl", section: "Aziende", when: "ieri 11:30" },
  ] satisfies HomeActivity[],
  activitiesSource: "Esiste: platform_audit_log (actor_user_id, section, action, details, created_at). Il nome di chi ha agito va ricavato da profiles: oggi il Pannello non lo mostra.",
};
