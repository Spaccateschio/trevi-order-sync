// Dati finti dell'anteprima: nessuna azienda, cliente o documento reale.
import type { ContabDoc } from "@/lib/incassi/contabilita-view";
import type { CommChannel, CommContext, CommTemplate } from "@/lib/communication-templates";

export const DEMO_TODAY = "2026-12-09";
export const DEMO_SENDER: CommContext["sender"] = {
  name: "Fornitore Esempio SRL", address: "Via dei Mercati 12, 00100 Roma (RM)", phone: "+39 06 5550100",
  email: "amministrazione@fornitore-esempio.it", vat: "IT01234567890", iban: "IT60 X054 2811 1010 0000 0123 456",
};

const doc = (id: string, tipo: "I" | "D", numero: string, data: string, scadenza: string | null, totale: number, residuo: number, stato: string | null = null): ContabDoc => ({
  documento_id: id, tipo, sottotipo: null, numero, anno: 2026, data, totale, pagato: totale - residuo, residuo, abbuono: 0, rettifiche: 0,
  stato_pagamento: stato, scadenza, fattura: null, destinazione: null,
});

export type DemoCustomer = {
  id: string; name: string; address: string; contact: string | null; vat: string; paymentTerms: string | null;
  email: string | null; phone: string | null; linked: boolean; saldo: number | null; documents: ContabDoc[];
};
export const DEMO_CUSTOMERS: DemoCustomer[] = [
  { id: "c1", name: "Trattoria Esempio", address: "Via Roma 1, 00100 Roma (RM)", contact: "Mario Rossi", vat: "IT11111111111", paymentTerms: "Bonifico 30 gg d.f.", email: "info@trattoria-esempio.it", phone: "+39 333 5550101", linked: true, saldo: 1840.6,
    documents: [doc("d1", "I", "1042", "2026-10-06", "2026-11-05", 980.4, 980.4), doc("d2", "I", "1127", "2026-11-03", "2026-12-03", 1260.2, 860.2, "parziale"), doc("d3", "I", "0981", "2026-09-10", "2026-10-10", 640, 0, "pagato")] },
  { id: "c2", name: "Bar Centrale Esempio", address: "Piazza Garibaldi 8, 00100 Roma (RM)", contact: "Lucia Bianchi", vat: "IT22222222222", paymentTerms: "Ri.Ba. 30 gg f.m.", email: "bar@centrale-esempio.it", phone: "+39 347 5550102", linked: true, saldo: 412.3,
    documents: [doc("d4", "I", "1188", "2026-11-14", "2026-12-14", 412.3, 412.3)] },
  { id: "c3", name: "Hotel Belvedere Esempio", address: "Viale dei Pini 22, 00100 Roma (RM)", contact: null, vat: "IT33333333333", paymentTerms: null, email: null, phone: "06 5550103", linked: true, saldo: 2310,
    documents: [doc("d5", "I", "1009", "2026-09-22", "2026-10-22", 2310, 2310)] },
  { id: "c4", name: "Pizzeria Da Esempio", address: "Via Napoli 5, 00100 Roma (RM)", contact: "Paolo Verdi", vat: "IT44444444444", paymentTerms: "Rimessa diretta", email: "pizzeria@da-esempio.it", phone: null, linked: true, saldo: 0,
    documents: [doc("d6", "I", "1150", "2026-11-08", "2026-12-08", 530, 0, "pagato")] },
  { id: "c5", name: "Mensa Aziendale Esempio", address: "Via dell'Industria 40, 00100 Roma (RM)", contact: "Anna Neri", vat: "IT55555555555", paymentTerms: "Fine mese", email: "mensa@aziendale-esempio.it", phone: "+39 320 5550105", linked: true, saldo: 760.9,
    documents: [doc("d7", "D", "17201", "2026-12-01", null, 760.9, 760.9, "fine_mese")] },
  { id: "c6", name: "Gastronomia Esempio", address: "Corso Italia 77, 00100 Roma (RM)", contact: "Elena Gialli", vat: "IT66666666666", paymentTerms: "Bonifico 60 gg d.f.", email: "ordini@gastronomia-esempio.it", phone: "+39 339 5550106", linked: true, saldo: 1125,
    documents: [doc("d8", "I", "1201", "2026-11-25", "2027-01-24", 1125, 1125)] },
];

export function demoContext(c: DemoCustomer): CommContext {
  return {
    sender: DEMO_SENDER, date: DEMO_TODAY, documents: c.documents, saldo: c.saldo, credito: 0, updatedAt: "2026-12-08",
    recipient: { name: c.name, address: c.address, contact: c.contact, vat: c.vat, paymentTerms: c.paymentTerms, email: c.email, phone: c.phone },
  };
}

const t = (id: string, channel: CommChannel, name: string, subject: string, body: string): CommTemplate => ({ id, channel, name, subject, body });
const FIRMA_EMAIL = "Cordiali saluti\n\n[Mitt. - Denominazione]\n[Mitt. - Indirizzo]\nTel. [Mitt. - Telefono] – [Mitt. - Email]";
const FIRMA_LETTERA = "Distinti saluti.\n\n[Mitt. - Denominazione]\nL'Amministrazione";

/** Modelli di partenza: ogni canale ha testi propri. */
export const STARTER_TEMPLATES: CommTemplate[] = [
  // E-mail: formale, con oggetto e firma.
  t("e1", "email", "Avviso pagamenti in scadenza", "Promemoria pagamenti in scadenza – [Mitt. - Denominazione]",
    `Spett.le [Dest. - Denominazione],\n\nVi ricordiamo i documenti in scadenza alla data del [Data]:\n\n[Elenco Pagamenti]\n\nTotale: [Totale Pagamenti]\n\nPer il bonifico: IBAN [Mitt. - IBAN], intestato a [Mitt. - Denominazione].\nSe avete già provveduto, non tenete conto di questo messaggio.\n\n${FIRMA_EMAIL}`),
  t("e2", "email", "Primo sollecito", "Sollecito di pagamento – [Numero documento]",
    `Spett.le [Dest. - Denominazione],\n\nda un controllo contabile non ci risulta ancora il pagamento di [Numero documento], scaduto il [Scadenza].\n\nRiepilogo dei documenti non pagati:\n\n[Elenco Pagamenti]\n\nTotale dovuto: [Totale Pagamenti]\n\nVi chiediamo cortesemente di provvedere entro 7 giorni (IBAN [Mitt. - IBAN]). Se il pagamento è già stato eseguito, inviateci gli estremi per l'abbinamento.\n\n${FIRMA_EMAIL}`),
  t("e3", "email", "Secondo sollecito", "Secondo sollecito di pagamento – saldo [Saldo]",
    `Spett.le [Dest. - Denominazione],\n\nnonostante il nostro precedente sollecito, alla data del [Data] risultano ancora non pagati i seguenti documenti:\n\n[Elenco Pagamenti]\n\nTotale dovuto: [Totale Pagamenti]\n\nVi invitiamo a saldare entro 5 giorni dal ricevimento della presente. In mancanza saremo costretti a sospendere le forniture fino alla regolarizzazione.\n\n${FIRMA_EMAIL}`),
  t("e4", "email", "Chiusura per ferie", "Chiusura per ferie – [Mitt. - Denominazione]",
    `Gentile cliente,\n\nvi informiamo che resteremo chiusi per ferie dal ____ al ____ compresi. L'ultima consegna utile sarà il ____; le consegne riprenderanno regolarmente dal ____.\n\nVi invitiamo a programmare gli ordini per tempo.\n\n${FIRMA_EMAIL}`),
  t("e5", "email", "Cambio sede", "Nuova sede – [Mitt. - Denominazione]",
    `Gentile cliente,\n\nvi comunichiamo che dal ____ la nostra sede si trasferisce al seguente indirizzo:\n\n[Mitt. - Indirizzo]\n\nTelefono, e-mail e coordinate bancarie restano invariati. Vi preghiamo di aggiornare la vostra anagrafica.\n\n${FIRMA_EMAIL}`),
  t("e6", "email", "Problema tecnico", "Comunicazione: problema tecnico in corso",
    `Gentile cliente,\n\na causa di un problema tecnico oggi, [Data], potrebbero verificarsi ritardi nella conferma degli ordini e nelle consegne. Stiamo lavorando per risolverlo al più presto.\n\nPer urgenze potete chiamarci al [Mitt. - Telefono]. Ci scusiamo per il disagio.\n\n${FIRMA_EMAIL}`),
  // Lettera: intestazione e data sono aggiunte dalla pagina; qui testo e firma.
  t("l1", "lettera", "Avviso pagamenti in scadenza", "Promemoria pagamenti in scadenza",
    `Spett.le [Dest. - Denominazione],\n\ncon la presente Vi ricordiamo i documenti di prossima scadenza:\n\n[Elenco Pagamenti]\n\nTotale: [Totale Pagamenti]\n\nIl pagamento può essere eseguito con bonifico sull'IBAN [Mitt. - IBAN].\n\n${FIRMA_LETTERA}`),
  t("l2", "lettera", "Primo sollecito", "Sollecito di pagamento",
    `Spett.le [Dest. - Denominazione],\n\ndalle nostre registrazioni contabili, aggiornate al [Dati aggiornati al], risultano non pagati i seguenti documenti:\n\n[Elenco Pagamenti]\n\nTotale dovuto: [Totale Pagamenti]\n\nVi invitiamo a provvedere al saldo entro 7 giorni dal ricevimento della presente (IBAN [Mitt. - IBAN]). Qualora il pagamento fosse già stato eseguito, Vi preghiamo di considerare nulla questa comunicazione.\n\n${FIRMA_LETTERA}`),
  t("l3", "lettera", "Secondo sollecito", "Secondo sollecito di pagamento",
    `Spett.le [Dest. - Denominazione],\n\nfacciamo seguito al nostro precedente sollecito, rimasto senza riscontro. Alla data odierna il Vostro saldo a debito è di [Saldo], per i seguenti documenti:\n\n[Elenco Pagamenti]\n\nVi invitiamo a regolarizzare la posizione entro 5 giorni dal ricevimento. Decorso tale termine sospenderemo le forniture e ci riserviamo ogni azione a tutela del nostro credito.\n\n${FIRMA_LETTERA}`),
  t("l4", "lettera", "Chiusura per ferie", "Chiusura per ferie",
    `Spett.le [Dest. - Denominazione],\n\nVi informiamo che la nostra azienda resterà chiusa per ferie dal ____ al ____ compresi. L'ultima consegna utile sarà effettuata il ____.\n\n${FIRMA_LETTERA}`),
  t("l5", "lettera", "Cambio sede", "Trasferimento della sede",
    `Spett.le [Dest. - Denominazione],\n\nVi comunichiamo che a decorrere dal ____ la nostra sede sarà trasferita in:\n\n[Mitt. - Indirizzo]\n\nRestano invariati partita IVA ([Mitt. - Partita IVA]), recapiti telefonici e coordinate bancarie.\n\n${FIRMA_LETTERA}`),
  t("l6", "lettera", "Problema tecnico", "Comunicazione di servizio",
    `Spett.le [Dest. - Denominazione],\n\nVi informiamo che, a causa di un problema tecnico, nei prossimi giorni potranno verificarsi ritardi nell'evasione degli ordini. Sarà nostra cura avvisarVi della ripresa del servizio regolare.\n\nCi scusiamo per il disagio.\n\n${FIRMA_LETTERA}`),
  // WhatsApp: breve, senza oggetto.
  t("w1", "whatsapp", "Avviso pagamenti in scadenza", "", "Buongiorno, un promemoria da [Mitt. - Denominazione]: sono in scadenza\n[Elenco Pagamenti]\nTotale [Totale Pagamenti]. Grazie!"),
  t("w2", "whatsapp", "Primo sollecito", "", "Buongiorno, da [Mitt. - Denominazione]: ci risulta ancora da pagare [Numero documento], scaduta il [Scadenza]. Totale aperto [Totale Pagamenti]. Può verificare? Grazie."),
  t("w3", "whatsapp", "Secondo sollecito", "", "Buongiorno, [Mitt. - Denominazione]: il saldo di [Totale Pagamenti] risulta ancora non pagato nonostante il primo avviso. Le chiediamo di provvedere entro 5 giorni o di chiamarci al [Mitt. - Telefono]."),
  t("w4", "whatsapp", "Sollecito d'amicizia", "", "Ciao! Ti scrivo per ricordarti [Numero documento] di [Totale Pagamenti] 🙂 Quando riesci a sistemarla? Se l'hai già pagata ignora pure il messaggio, grazie!"),
  t("w5", "whatsapp", "Chiusura per ferie", "", "Buongiorno da [Mitt. - Denominazione]: saremo chiusi per ferie dal ____ al ____. Ultima consegna il ____. Ordinate per tempo, grazie!"),
  t("w6", "whatsapp", "Cambio sede", "", "Buongiorno, [Mitt. - Denominazione] si trasferisce: dal ____ ci trovate in [Mitt. - Indirizzo]. Telefono invariato."),
  t("w7", "whatsapp", "Problema tecnico", "", "Buongiorno da [Mitt. - Denominazione]: oggi abbiamo un problema tecnico, possibili ritardi su ordini e consegne. Per urgenze [Mitt. - Telefono]. Ci scusiamo."),
  // Avviso in app: titolo e una riga.
  t("a1", "app", "Avviso pagamenti in scadenza", "Pagamenti in scadenza", "[Mitt. - Denominazione]: hai documenti in scadenza per [Totale Pagamenti]."),
  t("a2", "app", "Primo sollecito", "Sollecito di pagamento", "[Mitt. - Denominazione]: [Numero documento] risulta scaduta il [Scadenza]. Totale da pagare [Totale Pagamenti]."),
  t("a3", "app", "Secondo sollecito", "Secondo sollecito di pagamento", "[Mitt. - Denominazione]: saldo di [Totale Pagamenti] ancora da pagare. Ti chiediamo di provvedere entro 5 giorni."),
  t("a4", "app", "Chiusura per ferie", "Chiusura per ferie", "[Mitt. - Denominazione] resterà chiuso dal ____ al ____. Ultima consegna il ____."),
  t("a5", "app", "Cambio sede", "Nuova sede", "[Mitt. - Denominazione] si trasferisce dal ____ in [Mitt. - Indirizzo]."),
  t("a6", "app", "Problema tecnico", "Problema tecnico in corso", "[Mitt. - Denominazione]: possibili ritardi su ordini e consegne. Per urgenze [Mitt. - Telefono]."),
];

export type HistoryEntry = { id: string; at: string; customer: string; channel: CommChannel; template: string; ok: boolean; outcome: string; link?: string };
export const DEMO_HISTORY: HistoryEntry[] = [
  { id: "h1", at: "2026-12-02T09:14:00", customer: "Trattoria Esempio", channel: "email", template: "Avviso pagamenti in scadenza", ok: true, outcome: "Inviato" },
  { id: "h2", at: "2026-12-02T09:14:00", customer: "Hotel Belvedere Esempio", channel: "email", template: "Avviso pagamenti in scadenza", ok: false, outcome: "Non riuscito: manca l'indirizzo e-mail" },
  { id: "h3", at: "2026-11-28T16:40:00", customer: "Bar Centrale Esempio", channel: "whatsapp", template: "Sollecito d'amicizia", ok: true, outcome: "WhatsApp aperto" },
  { id: "h4", at: "2026-11-20T11:05:00", customer: "Hotel Belvedere Esempio", channel: "lettera", template: "Primo sollecito", ok: true, outcome: "PDF generato" },
];
