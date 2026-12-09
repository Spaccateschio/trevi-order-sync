// Regole pure dell'anteprima «Notifiche sul telefono»: nessuna lettura, nessuna scrittura, nessun invio.

export type PushRole = "amministratore" | "operatore" | "trasportatore";
/** Ciclo di vita dell'ordine deciso da Andrea (inserito → in preparazione → preparato → consegnato), più la richiesta di modifica. */
export type PushType = "ordine_inserito" | "ordine_in_preparazione" | "ordine_preparato" | "ordine_consegnato" | "richiesta_modifica";
/** Condizione del telefono, indipendente dalla scelta dell'utente. */
export type PushDeviceCondition = "non_supportato" | "bloccato" | "non_installata" | "pronto";
export type PushStatus = "non_supportato" | "bloccato" | "non_installata" | "spento" | "attivo";

export const PUSH_TYPES: readonly PushType[] = ["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_consegnato", "richiesta_modifica"];

/** Chi può ricevere ogni tipo di avviso: è anche il default (acceso) per quei ruoli. */
const ROLES_BY_TYPE: Record<PushType, readonly PushRole[]> = {
  ordine_inserito: ["amministratore", "operatore"],
  ordine_in_preparazione: ["amministratore", "operatore"],
  ordine_preparato: ["amministratore", "trasportatore"],
  ordine_consegnato: ["amministratore"],
  richiesta_modifica: ["amministratore"],
};

export const PUSH_TYPE_LABEL: Record<PushType, string> = {
  ordine_inserito: "Inserito",
  ordine_in_preparazione: "In preparazione",
  ordine_preparato: "Preparato",
  ordine_consegnato: "Consegnato (preso in carico)",
  richiesta_modifica: "Richiesta di modifica",
};

/** Testo dell'avviso: tipo di evento, a cui segue il numero d'ordine. */
const PUSH_EVENT_TEXT: Record<PushType, string> = {
  ordine_inserito: "Ordine inserito",
  ordine_in_preparazione: "Ordine in preparazione",
  ordine_preparato: "Ordine preparato",
  ordine_consegnato: "Ordine consegnato",
  richiesta_modifica: "Richiesta di modifica",
};

/** Con più ruoli basta che uno lo consenta. */
export function allowedPushTypes(roles: readonly PushRole[]): PushType[] {
  return PUSH_TYPES.filter((type) => ROLES_BY_TYPE[type].some((role) => roles.includes(role)));
}

/** Tipi effettivamente attivi: quelli consentiti dal ruolo, meno quelli spenti dalla persona. */
export function enabledPushTypes(roles: readonly PushRole[], switchedOff: readonly PushType[]): PushType[] {
  return allowedPushTypes(roles).filter((type) => !switchedOff.includes(type));
}

export function pushStatus(condition: PushDeviceCondition, enabled: boolean): PushStatus {
  if (condition !== "pronto") return condition;
  return enabled ? "attivo" : "spento";
}

export type PushMessage = { title: string; body: string };

/** Titolo = cliente; testo = tipo di evento + numero d'ordine. Mai importi, mai la nota del cliente. */
export function pushMessage(type: PushType, order: { number: string; customer: string }): PushMessage {
  return { title: order.customer, body: `${PUSH_EVENT_TEXT[type]} ${order.number}` };
}
