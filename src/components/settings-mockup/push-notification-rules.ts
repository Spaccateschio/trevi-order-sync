// Regole pure dell'anteprima «Notifiche sul telefono»: nessuna lettura, nessuna scrittura, nessun invio.

export type PushRole = "amministratore" | "operatore" | "trasportatore";
/** Cinque passi dell'ordine, più la richiesta di modifica e l'annullamento del cliente. */
export type PushType = "ordine_inserito" | "ordine_in_preparazione" | "ordine_preparato" | "ordine_in_consegna" | "ordine_consegnato" | "richiesta_modifica" | "ordine_annullato";
/** Condizione del telefono, indipendente dalla scelta dell'utente. */
export type PushDeviceCondition = "non_supportato" | "bloccato" | "non_installata" | "pronto";
export type PushStatus = "non_supportato" | "bloccato" | "non_installata" | "spento" | "attivo";

export const PUSH_TYPES: readonly PushType[] = ["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_in_consegna", "ordine_consegnato", "richiesta_modifica", "ordine_annullato"];

/** Chi può ricevere ogni tipo di avviso: è anche il default (acceso) per quei ruoli. */
const ROLES_BY_TYPE: Record<PushType, readonly PushRole[]> = {
  ordine_inserito: ["amministratore", "operatore"],
  ordine_in_preparazione: ["amministratore", "operatore"],
  ordine_preparato: ["amministratore", "trasportatore"],
  ordine_in_consegna: ["amministratore"],
  ordine_consegnato: ["amministratore"],
  richiesta_modifica: ["amministratore"],
  ordine_annullato: ["amministratore", "operatore"],
};

export const PUSH_TYPE_LABEL: Record<PushType, string> = {
  ordine_inserito: "Inserito",
  ordine_in_preparazione: "In preparazione",
  ordine_preparato: "Preparato",
  ordine_in_consegna: "In consegna",
  ordine_consegnato: "Consegnato",
  richiesta_modifica: "Richiesta di modifica",
  ordine_annullato: "Annullato",
};

/** Testo dell'avviso: tipo di evento, a cui segue il numero d'ordine. */
const PUSH_EVENT_TEXT: Record<PushType, string> = {
  ordine_inserito: "Ordine inserito",
  ordine_in_preparazione: "Ordine in preparazione",
  ordine_preparato: "Ordine preparato",
  ordine_in_consegna: "Ordine in consegna",
  ordine_consegnato: "Ordine consegnato",
  richiesta_modifica: "Richiesta di modifica",
  ordine_annullato: "Ordine annullato",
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

/** Descrizioni delle sorgenti: solo anteprima, non aggancia gli eventi reali. */
export const PUSH_TYPE_HELP: Record<PushType, string> = {
  ordine_inserito: "Quando arriva un ordine, esclusi gli ordini telefonici.",
  ordine_in_preparazione: "Alla prima presa o assegnazione a un preparatore, una sola volta per ordine. Aprire l’ordine non basta.",
  ordine_preparato: "Alla conferma ordine pronto oppure all’arrivo del DDT collegato: un solo avviso per ordine. Gli ordini telefonici avvisano alla creazione, anche se il DDT è già in carico.",
  ordine_in_consegna: "Quando Trevi Incassi registra la presa in carico del trasportatore per il DDT collegato.",
  ordine_consegnato: "Solo quando Trevi Incassi registra l’esito consegnato. La sola presa in carico non basta.",
  richiesta_modifica: "Quando un cliente chiede di cambiare un ordine. La nota del cliente non compare nell’avviso.",
  ordine_annullato: "Quando il cliente annulla un ordine già inviato. Se lo annulla il fornitore non parte alcun avviso.",
};

export type PushDemoEvent = {
  orderId: string;
  source: "insert" | "phone_create" | "take" | "assign" | "ready" | "linked_ddt" | "in_carico" | "delivery" | "change_request";
  hasPreparer?: boolean;
  deliveryState?: "consegnato" | "non_consegnato";
  requestId?: string;
};

/** Simulazione pura delle decisioni: niente trigger, database o invio. */
export function demoPushEvent(event: PushDemoEvent): { type: PushType; key: string } | null {
  let type: PushType;
  switch (event.source) {
    case "insert": type = "ordine_inserito"; break;
    case "phone_create": case "ready": case "linked_ddt": type = "ordine_preparato"; break;
    case "take": case "assign":
      if (!event.hasPreparer) return null;
      type = "ordine_in_preparazione"; break;
    case "in_carico": type = "ordine_in_consegna"; break;
    case "delivery":
      if (event.deliveryState !== "consegnato") return null;
      type = "ordine_consegnato"; break;
    case "change_request":
      if (!event.requestId) return null;
      type = "richiesta_modifica"; break;
  }
  return { type, key: `${event.orderId}:${type}${type === "richiesta_modifica" ? `:${event.requestId}` : ""}` };
}

export function demoPushRecipients(type: PushType, people: readonly { userId: string; roles: readonly PushRole[]; switchedOff: readonly PushType[] }[], actorUserId: string | null): string[] {
  return [...new Set(people.filter((person) => person.userId !== actorUserId && enabledPushTypes(person.roles, person.switchedOff).includes(type)).map((person) => person.userId))];
}
