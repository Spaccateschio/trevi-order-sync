/**
 * Stato in memoria dell'anteprima «Associa aziende → conferma del cliente → ritorno al fornitore»,
 * condiviso fra pagina Clienti, campanello e pagina del cliente. Vive solo nella scheda aperta e si
 * azzera ricaricando: nessun database, nessuna email. Cambia solo da azioni nel browser; sul server
 * resta l'istantanea iniziale, così nulla è condiviso fra utenti.
 */
import { useSyncExternalStore } from "react";

import {
  applyAdminDecision,
  applyCustomerResponse,
  confirmedIds,
  createLinkRequest,
  needsCurrentAdmin,
  notificationText,
  type CompanyChoice,
  type LinkRequest,
  type RefusalReason,
} from "./company-link-requests";
import { addDays, daysLeft, transitionNotification, transitionStatus, type TransitionStatus } from "./old-email-transition";
import {
  EXAMPLE_LINKED_CUSTOMERS,
  associateCustomers,
  syncGroupColors,
  unlinkCustomers,
  type CustomerLinkState,
  type LinkGroupColor,
  type LinkGroupColors,
} from "./sites-preview";

export type PreviewNotification = {
  id: string;
  kind: "risposta" | "messaggio" | "transizione";
  title: string;
  body: string | null;
  created_at: string;
  read: boolean;
  dismissed: boolean;
  ownerEmail: string;
  companyId: string | null;
};

export type OldEmailChoice = { reactivated: boolean; keep: "disattiva" | "collaboratore" };

export type LinkPreviewState = {
  links: CustomerLinkState;
  colors: LinkGroupColors;
  requestColors: Record<string, LinkGroupColor>;
  requests: LinkRequest[];
  notifications: PreviewNotification[];
  /** Controllo «Giorni trascorsi» dell'anteprima: sposta in avanti l'oggi rispetto alla conferma. */
  daysElapsed: number;
  oldEmails: Record<string, OldEmailChoice>;
};

const INITIAL: LinkPreviewState = {
  links: EXAMPLE_LINKED_CUSTOMERS,
  colors: {},
  requestColors: {},
  requests: [],
  notifications: [],
  daysElapsed: 0,
  oldEmails: {},
};

let state = INITIAL;
let counter = 0;
const listeners = new Set<() => void>();

function set(next: LinkPreviewState) {
  if (typeof window === "undefined") return;
  state = next;
  for (const listener of listeners) listener();
}

export function useLinkPreview(): LinkPreviewState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => INITIAL,
  );
}

const todayDay = () => new Date().toISOString().slice(0, 10);

function notify(list: PreviewNotification[], item: Pick<PreviewNotification, "kind" | "title" | "body" | "ownerEmail" | "companyId">): PreviewNotification[] {
  counter += 1;
  return [{ ...item, id: `anteprima:${counter}`, created_at: new Date().toISOString(), read: false, dismissed: false }, ...list];
}

/** Applica una richiesta aggiornata: le aziende appena confermate entrano nel gruppo, le altre no. */
function commit(current: LinkPreviewState, before: LinkRequest, after: LinkRequest, message?: string): LinkPreviewState {
  let { links, colors, notifications } = current;
  const newlyConfirmed = confirmedIds(after).filter((id) => !confirmedIds(before).includes(id));
  if (newlyConfirmed.length) {
    const emails = Object.fromEntries(after.companies.map((company) => [company.id, company.currentAdminEmail]));
    links = associateCustomers(links, newlyConfirmed, after.ownerEmail, emails);
    const color = current.requestColors[after.ownerEmail];
    colors = syncGroupColors(colors, links, color ? { email: after.ownerEmail, color } : undefined);
  }
  for (const company of after.companies) {
    const old = before.companies.find((item) => item.id === company.id);
    if (!old || old.status === company.status) continue;
    notifications = notify(notifications, { kind: "risposta", title: notificationText(company), body: `Richiesta inviata a ${after.ownerEmail}`, ownerEmail: after.ownerEmail, companyId: company.id });
    if (company.status === "confermata" && needsCurrentAdmin(company, after.ownerEmail)) {
      notifications = notify(notifications, { kind: "transizione", title: "", body: `Vecchia email: ${company.currentAdminEmail}`, ownerEmail: after.ownerEmail, companyId: company.id });
    }
  }
  if (message?.trim()) {
    notifications = notify(notifications, { kind: "messaggio", title: `Messaggio da ${after.ownerEmail}`, body: `"${message.trim()}"`, ownerEmail: after.ownerEmail, companyId: null });
  }
  return { ...current, links, colors, notifications, requests: current.requests.map((item) => (item === before ? after : item)) };
}

export const linkPreviewActions = {
  /** Scollega nell'anteprima: toglie anche l'azienda dalle richieste, così non resta uno stato appeso. */
  unlink(ids: readonly string[]) {
    const links = unlinkCustomers(state.links, ids);
    const requests = state.requests
      .map((request) => ({ ...request, companies: request.companies.filter((company) => !ids.includes(company.id)) }))
      .filter((request) => request.companies.length > 0);
    set({ ...state, links, colors: syncGroupColors(state.colors, links), requests });
  },
  setColors(colors: LinkGroupColors) {
    set({ ...state, colors });
  },
  /** Invio simulato dell'invito: le aziende restano in attesa finché il cliente non risponde. */
  sendRequest(ownerEmail: string, color: LinkGroupColor, companies: Parameters<typeof createLinkRequest>[2]) {
    const request = createLinkRequest(ownerEmail, "Trevi Fruit Srl", companies);
    const ids = companies.map((company) => company.id);
    const others = state.requests
      .filter((item) => item.ownerEmail !== request.ownerEmail)
      .map((item) => ({ ...item, companies: item.companies.filter((company) => !ids.includes(company.id)) }))
      .filter((item) => item.companies.length > 0);
    set({ ...state, requests: [...others, request], requestColors: { ...state.requestColors, [request.ownerEmail]: color } });
  },
  answer(ownerEmail: string, choices: Record<string, CompanyChoice>, message: string) {
    const before = state.requests.find((item) => item.ownerEmail === ownerEmail);
    if (!before) return;
    const after = applyCustomerResponse(before, choices, message, todayDay());
    if (after !== before) set(commit(state, before, after, message));
  },
  adminDecide(ownerEmail: string, companyId: string, decision: { approve: boolean; reason: RefusalReason | ""; note: string }) {
    const before = state.requests.find((item) => item.ownerEmail === ownerEmail);
    if (!before) return;
    const after = applyAdminDecision(before, companyId, decision, todayDay());
    if (after !== before) set(commit(state, before, after));
  },
  setDaysElapsed(days: number) {
    set({ ...state, daysElapsed: Math.min(12, Math.max(0, Math.round(days))) });
  },
  setOldEmail(email: string, patch: Partial<OldEmailChoice>) {
    const current = state.oldEmails[email] ?? { reactivated: false, keep: "disattiva" as const };
    set({ ...state, oldEmails: { ...state.oldEmails, [email]: { ...current, ...patch } } });
  },
  markRead(ids: readonly string[]) {
    set({ ...state, notifications: state.notifications.map((item) => (ids.includes(item.id) ? { ...item, read: true } : item)) });
  },
  dismiss(ids: readonly string[]) {
    set({ ...state, notifications: state.notifications.map((item) => (ids.includes(item.id) ? { ...item, dismissed: true } : item)) });
  },
  /** Aprendo la pagina del cliente da sola: una richiesta d'esempio con i tre clienti finti. */
  ensureExample() {
    if (state.requests.length) return;
    const [alder, sas, srl] = Object.keys(EXAMPLE_LINKED_CUSTOMERS);
    linkPreviewActions.sendRequest("a@alder.it", "p01", [
      { id: alder!, name: "ALDER SRL", vat: "00000000001", currentAdminEmail: "a@alder.it" },
      { id: sas!, name: "RIPOSATI GIOVANNI SAS", vat: "00000000002", currentAdminEmail: "r1@riposati.it" },
      { id: srl!, name: "RIPOSATI GIOVANNI SRL", vat: "00000000003", currentAdminEmail: "r2@riposati.it" },
    ]);
  },
};

export const isPreviewNotificationId = (id: string) => id.startsWith("anteprima:");

export type OldEmailInfo = { email: string; ownerEmail: string; companyId: string; companyName: string; confirmedOn: string; today: string; status: TransitionStatus; left: number };

/** Vecchie email in transizione con lo stato calcolato sull'«oggi» dell'anteprima. */
export function oldEmailInfos(current: LinkPreviewState): OldEmailInfo[] {
  return current.requests.flatMap((request) =>
    request.companies
      .filter((company) => company.status === "confermata" && company.decidedOn && needsCurrentAdmin(company, request.ownerEmail))
      .map((company) => {
        const confirmedOn = company.decidedOn!;
        const today = addDays(confirmedOn, current.daysElapsed);
        const email = company.currentAdminEmail!;
        return {
          email,
          ownerEmail: request.ownerEmail,
          companyId: company.id,
          companyName: company.name,
          confirmedOn,
          today,
          status: transitionStatus({ confirmedOn, today, state: current.oldEmails[email] }),
          left: daysLeft(confirmedOn, today),
        };
      }),
  );
}

/** Voci per il campanello: il testo della transizione segue i giorni trascorsi scelti. */
export function previewBellItems(current: LinkPreviewState) {
  const infos = oldEmailInfos(current);
  return current.notifications
    .filter((item) => !item.dismissed)
    .map((item) => {
      const info = item.kind === "transizione" ? infos.find((entry) => entry.companyId === item.companyId) : undefined;
      return {
        id: item.id,
        title: info ? transitionNotification(info.companyName, info.status, info.left) : item.title,
        body: `Anteprima · ${item.body ?? ""}`.trim(),
        link: "/vendite/clienti" as string | null,
        created_at: item.created_at,
        read: item.read,
      };
    })
    .filter((item) => item.title);
}
