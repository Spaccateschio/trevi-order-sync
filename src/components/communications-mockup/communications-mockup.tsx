import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Bell, Copy, Download, FileText, Mail, MessageCircle, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { downloadLettersPdf, type LetterPdfData } from "@/lib/communication-letter-pdf";
import {
  COMM_CHANNELS, DUE_SOON_DAYS, PLACEHOLDER_GROUPS, channelContact, channelHasSubject, channelLabel, dueState, formatDay, formatEuro, insertPlaceholder,
  renderTemplate, unpaidTotal, whatsappLink, type CommChannel, type CommTemplate, type DueState,
} from "@/lib/communication-templates";
import { cn } from "@/lib/utils";

import { DEMO_CUSTOMERS, DEMO_HISTORY, DEMO_SENDER, DEMO_TODAY, STARTER_TEMPLATES, demoContext, type DemoCustomer, type HistoryEntry } from "./communications-demo-data";

const ICON: Record<CommChannel, typeof Mail> = { email: Mail, lettera: FileText, whatsapp: MessageCircle, app: Bell };
const DUE: Record<DueState, { label: string; cls: string }> = {
  scaduto: { label: "Scaduti", cls: "bg-destructive/15 text-destructive" },
  in_scadenza: { label: "In scadenza", cls: "bg-warning/25 text-warning-foreground" },
  da_pagare: { label: "Da pagare", cls: "bg-muted text-muted-foreground" },
  nessuno: { label: "Nulla da pagare", cls: "bg-success/15 text-success" },
};
type DueFilter = "tutti" | "in_scadenza" | "scaduto";
const FOCUS = "outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

/** Evidenzia i campi rimasti senza dato. */
function Filled({ text, missing }: { text: string; missing: string[] }) {
  if (missing.length === 0) return <>{text}</>;
  const tokens = missing.map((m) => `[${m}]`);
  const pattern = new RegExp(`(${tokens.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return <>{text.split(pattern).map((part, i) => (tokens.includes(part) ? <mark key={i} className="rounded bg-warning/40 px-0.5 text-warning-foreground">{part}</mark> : part))}</>;
}

function letterData(template: CommTemplate, customer: DemoCustomer): LetterPdfData {
  const r = renderTemplate(template, demoContext(customer));
  return {
    senderName: DEMO_SENDER.name, senderLines: [DEMO_SENDER.address, DEMO_SENDER.phone, DEMO_SENDER.vat ? `P. IVA ${DEMO_SENDER.vat}` : null].filter((v): v is string => Boolean(v)),
    recipientName: customer.name, recipientLines: [customer.address], date: `Roma, ${formatDay(DEMO_TODAY) ?? ""}`, subject: r.subject, body: r.body,
  };
}

function Preview({ template, customer }: { template: CommTemplate; customer: DemoCustomer }) {
  const r = renderTemplate(template, demoContext(customer));
  const contact = channelContact(template.channel, customer);
  const body = <Filled text={r.body} missing={r.missing} />;
  return (
    <div className="space-y-3">
      {template.channel === "whatsapp" && (
        <div className="rounded-xl bg-muted p-3">
          <p className="mb-2 text-xs text-muted-foreground">WhatsApp a {contact.value ?? "—"}</p>
          <div className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-success/20 px-3 py-2 text-sm text-foreground">{body}</div>
        </div>
      )}
      {template.channel === "email" && (
        <div className="rounded-xl border border-border bg-card text-sm">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-border p-3 text-xs">
            <dt className="text-muted-foreground">Da</dt><dd className="break-words">{DEMO_SENDER.name} (risposte a {DEMO_SENDER.email})</dd>
            <dt className="text-muted-foreground">A</dt><dd className="break-words">{contact.value ?? "—"}</dd>
            <dt className="text-muted-foreground">Oggetto</dt><dd className="break-words font-semibold"><Filled text={r.subject} missing={r.missing} /></dd>
          </dl>
          <div className="whitespace-pre-wrap break-words p-3">{body}</div>
          <p className="border-t border-border p-3 text-xs text-muted-foreground">In fondo a ogni e-mail l’app aggiunge il collegamento «annulla iscrizione».</p>
        </div>
      )}
      {template.channel === "lettera" && (
        <>
          <div className="mx-auto min-h-[32rem] w-full max-w-md overflow-hidden rounded-md border border-border bg-card text-[11px] leading-snug shadow-sm">
            <div className="bg-primary px-5 py-3 text-primary-foreground">
              <p className="text-sm font-bold">{DEMO_SENDER.name}</p>
              <p className="opacity-80">{DEMO_SENDER.address} · {DEMO_SENDER.phone}</p>
            </div>
            <div className="h-1 bg-accent" />
            <div className="space-y-3 px-5 py-4">
              <div className="ml-auto w-1/2"><p className="text-muted-foreground">Spett.le</p><p className="font-semibold">{customer.name}</p><p>{customer.address}</p></div>
              <p>Roma, {formatDay(DEMO_TODAY)}</p>
              <p className="font-semibold">Oggetto: <Filled text={r.subject} missing={r.missing} /></p>
              <div className="whitespace-pre-wrap break-words">{body}</div>
            </div>
          </div>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => downloadLettersPdf([letterData(template, customer)], "lettera-anteprima.pdf")}>
            <Download className="size-4" aria-hidden="true" /> Scarica PDF
          </Button>
        </>
      )}
      {template.channel === "app" && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Bell className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0 text-sm">
            <p className="break-words font-semibold"><Filled text={r.subject} missing={r.missing} /></p>
            <p className="break-words text-muted-foreground">{body}</p>
            <p className="mt-1 text-xs text-muted-foreground">Lo vedono tutti i collaboratori di {customer.name}</p>
          </div>
        </div>
      )}
      {r.missing.length > 0 && <p role="status" className="rounded-md bg-warning/20 px-3 py-2 text-xs text-warning-foreground">Per questo cliente manca il dato di: {r.missing.join(", ")}.</p>}
    </div>
  );
}

function TemplateOptions({ templates }: { templates: CommTemplate[] }) {
  return <>{COMM_CHANNELS.map((c) => {
    const items = templates.filter((t) => t.channel === c.value);
    return items.length ? <SelectGroup key={c.value}><SelectLabel>{c.group}</SelectLabel>{items.map((t) => <SelectItem key={t.id} value={t.id}>{t.name || "Senza nome"}</SelectItem>)}</SelectGroup> : null;
  })}</>;
}

export function CommunicationsMockup() {
  const [templates, setTemplates] = useState<CommTemplate[]>(STARTER_TEMPLATES);
  const [selectedId, setSelectedId] = useState<string>(STARTER_TEMPLATES[0]?.id ?? "");
  const [mobileEditing, setMobileEditing] = useState(false);
  const [previewCustomerId, setPreviewCustomerId] = useState(DEMO_CUSTOMERS[0]?.id ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState("modelli");
  const [sendTemplateId, setSendTemplateId] = useState<string>(STARTER_TEMPLATES[0]?.id ?? "");
  const [filter, setFilter] = useState<DueFilter>("tutti");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirmSend, setConfirmSend] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(DEMO_HISTORY);
  const counter = useRef(0);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const selected = templates.find((t) => t.id === selectedId) ?? null;
  const previewCustomer = DEMO_CUSTOMERS.find((c) => c.id === previewCustomerId) ?? DEMO_CUSTOMERS[0]!;
  const sendTemplate = templates.find((t) => t.id === sendTemplateId) ?? null;
  const nextId = () => { counter.current += 1; return `n${counter.current}`; };
  const patch = (changes: Partial<CommTemplate>) => setTemplates((list) => list.map((t) => (t.id === selectedId ? { ...t, ...changes } : t)));
  const open = (id: string) => { setSelectedId(id); setMobileEditing(true); };

  function addTemplate(channel: CommChannel) {
    const id = nextId();
    setTemplates((list) => [...list, { id, channel, name: "Nuovo modello", subject: "", body: "" }]);
    open(id);
  }
  function duplicate() {
    if (!selected) return;
    const id = nextId();
    setTemplates((list) => [...list, { ...selected, id, name: `${selected.name} (copia)` }]);
    open(id);
  }
  function remove() {
    if (!selected) return;
    const rest = templates.filter((t) => t.id !== selected.id);
    setTemplates(rest);
    setSelectedId(rest.find((t) => t.channel === selected.channel)?.id ?? rest[0]?.id ?? "");
    if (sendTemplateId === selected.id) setSendTemplateId(rest[0]?.id ?? "");
    setMobileEditing(false);
    setConfirmDelete(false);
  }
  function insert(name: string) {
    if (!selected) return;
    const el = bodyRef.current;
    const at = el ? { start: el.selectionStart, end: el.selectionEnd } : { start: selected.body.length, end: selected.body.length };
    const next = insertPlaceholder(selected.body, name, at.start, at.end);
    patch({ body: next.text });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(next.cursor, next.cursor); });
  }

  const rows = useMemo(() => DEMO_CUSTOMERS.map((c) => ({ customer: c, due: dueState(c.documents, DEMO_TODAY), total: unpaidTotal(c.documents) })), []);
  const visible = rows.filter((r) => filter === "tutti" || r.due === filter);
  const chosen = visible.filter((r) => picked.has(r.customer.id));
  const sendable = sendTemplate ? chosen.filter((r) => !channelContact(sendTemplate.channel, r.customer).problem) : [];
  const allPicked = visible.length > 0 && chosen.length === visible.length;
  const toggle = (id: string, on: boolean) => setPicked((old) => { const next = new Set(old); if (on) next.add(id); else next.delete(id); return next; });

  function send() {
    if (!sendTemplate) return;
    const at = new Date().toISOString();
    const entries = chosen.map((r): HistoryEntry => {
      const base = { id: nextId(), at, customer: r.customer.name, channel: sendTemplate.channel, template: sendTemplate.name };
      const contact = channelContact(sendTemplate.channel, r.customer);
      if (contact.problem || !contact.value) return { ...base, ok: false, outcome: `Non riuscito: ${(contact.problem ?? "recapito mancante").toLowerCase()}` };
      if (sendTemplate.channel === "whatsapp") {
        const link = whatsappLink(contact.value, renderTemplate(sendTemplate, demoContext(r.customer)).body);
        return { ...base, ok: true, outcome: "Link WhatsApp pronto (prova)", ...(link ? { link } : {}) };
      }
      return { ...base, ok: true, outcome: sendTemplate.channel === "lettera" ? "PDF generato" : "Inviato (prova, nessun invio reale)" };
    });
    if (sendTemplate.channel === "lettera" && sendable.length > 0) downloadLettersPdf(sendable.map((r) => letterData(sendTemplate, r.customer)), "lettere-anteprima.pdf");
    setHistory((old) => [...entries, ...old]);
    setPicked(new Set());
    setConfirmSend(false);
    setTab("storico");
    toast.success("Prova completata: nessun messaggio reale è partito.");
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-warning/50 bg-warning/15 px-3 py-2 text-sm text-warning-foreground">Anteprima con dati finti. Le modifiche restano solo su questa pagina e spariscono ricaricandola.</p>
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="modelli" className="min-h-11 px-4">Modelli</TabsTrigger>
          <TabsTrigger value="invia" className="min-h-11 px-4">Invia</TabsTrigger>
          <TabsTrigger value="storico" className="min-h-11 px-4">Storico</TabsTrigger>
        </TabsList>

        <TabsContent value="modelli">
          <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
            <aside className={cn("space-y-3", mobileEditing && "hidden lg:block")} aria-label="Elenco modelli">
              <div className="flex flex-wrap gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button type="button" className="min-h-11"><Plus className="size-4" aria-hidden="true" /> Nuovo</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Canale del nuovo modello</DropdownMenuLabel>
                    {COMM_CHANNELS.map((c) => <DropdownMenuItem key={c.value} className="min-h-11" onSelect={() => addTemplate(c.value)}>{c.label}</DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button type="button" variant="outline" className="min-h-11" disabled={!selected} onClick={duplicate}><Copy className="size-4" aria-hidden="true" /> Duplica</Button>
                <Button type="button" variant="outline" className="min-h-11" disabled={!selected} onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden="true" /> Elimina</Button>
              </div>
              {COMM_CHANNELS.map((c) => {
                const Icon = ICON[c.value];
                const items = templates.filter((t) => t.channel === c.value);
                return (
                  <section key={c.value} aria-label={c.group}>
                    <h3 className="flex items-center gap-2 px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Icon className="size-3.5" aria-hidden="true" /> {c.group}</h3>
                    {items.length === 0 ? <p className="px-1 pb-2 text-xs text-muted-foreground">Nessun modello.</p> : (
                      <ul className="overflow-hidden rounded-lg border border-border bg-card">
                        {items.map((t) => (
                          <li key={t.id} className="border-b border-border last:border-b-0">
                            <button type="button" aria-current={t.id === selectedId ? "true" : undefined} onClick={() => open(t.id)}
                              className={cn("flex min-h-11 w-full items-center px-3 py-2 text-left text-sm focus-visible:ring-inset", FOCUS, t.id === selectedId ? "bg-accent/30 font-semibold" : "hover:bg-muted")}>
                              <span className="min-w-0 break-words">{t.name || "Senza nome"}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </aside>

            <section className={cn("min-w-0 space-y-4", !mobileEditing && "hidden lg:block")} aria-label="Modello selezionato">
              <Button type="button" variant="ghost" className="min-h-11 lg:hidden" onClick={() => setMobileEditing(false)}><ArrowLeft className="size-4" aria-hidden="true" /> Elenco modelli</Button>
              {!selected ? <p className="text-sm text-muted-foreground">Scegli un modello dall’elenco oppure creane uno nuovo.</p> : (
                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
                    <Badge variant="secondary">{channelLabel(selected.channel)}</Badge>
                    <div className="space-y-1.5"><Label htmlFor="comm-name">Nome modello</Label><Input id="comm-name" className="min-h-11" value={selected.name} onChange={(e) => patch({ name: e.target.value })} /></div>
                    {channelHasSubject(selected.channel) && (
                      <div className="space-y-1.5"><Label htmlFor="comm-subject">{selected.channel === "app" ? "Titolo" : "Oggetto"}</Label><Input id="comm-subject" className="min-h-11" value={selected.subject} onChange={(e) => patch({ subject: e.target.value })} /></div>
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="comm-body">Messaggio</Label>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button type="button" variant="outline" className="min-h-11">Inserisci campo</Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                            {PLACEHOLDER_GROUPS.map((g, i) => (
                              <div key={g.group}>
                                {i > 0 && <DropdownMenuSeparator />}
                                <DropdownMenuLabel>{g.group}</DropdownMenuLabel>
                                {g.items.map((name) => <DropdownMenuItem key={name} className="min-h-11" onSelect={() => insert(name)}>[{name}]</DropdownMenuItem>)}
                              </div>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <Textarea id="comm-body" ref={bodyRef} rows={selected.channel === "whatsapp" || selected.channel === "app" ? 6 : 14} value={selected.body} onChange={(e) => patch({ body: e.target.value })} />
                      <p className="text-xs text-muted-foreground">I campi tra parentesi quadre vengono compilati per ogni cliente al momento dell’invio.{selected.channel === "lettera" ? " Intestazione, destinatario e data sono aggiunti in automatico." : ""}</p>
                    </div>
                  </div>
                  <div className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="comm-preview-customer">Anteprima per il cliente</Label>
                      <Select value={previewCustomer.id} onValueChange={setPreviewCustomerId}>
                        <SelectTrigger id="comm-preview-customer" className="min-h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>{DEMO_CUSTOMERS.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <Preview template={selected} customer={previewCustomer} />
                    <Button type="button" className="min-h-11" onClick={() => { setSendTemplateId(selected.id); setTab("invia"); }}><Send className="size-4" aria-hidden="true" /> Invia…</Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </TabsContent>

        <TabsContent value="invia" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="comm-send-template">Modello da inviare</Label>
              <Select value={sendTemplateId} onValueChange={setSendTemplateId}>
                <SelectTrigger id="comm-send-template" className="min-h-11"><SelectValue placeholder="Scegli un modello" /></SelectTrigger>
                <SelectContent><TemplateOptions templates={templates} /></SelectContent>
              </Select>
              {sendTemplate && <p className="text-xs text-muted-foreground">Canale: {channelLabel(sendTemplate.channel)}</p>}
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium" id="comm-filter-label">Clienti collegati da mostrare</span>
              <div role="group" aria-labelledby="comm-filter-label" className="flex flex-wrap gap-2">
                {([["tutti", "Tutti"], ["in_scadenza", "Con pagamenti in scadenza"], ["scaduto", "Con pagamenti scaduti"]] as const).map(([value, label]) => (
                  <Button key={value} type="button" variant={filter === value ? "default" : "outline"} aria-pressed={filter === value} className="min-h-11" onClick={() => setFilter(value)}>{label}</Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">«In scadenza» = entro {DUE_SOON_DAYS} giorni. Vale solo per i documenti che hanno una data di scadenza.</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border bg-muted/50 px-3 py-2 text-sm font-medium">
              <Checkbox checked={allPicked} onCheckedChange={(on) => setPicked(on === true ? new Set(visible.map((r) => r.customer.id)) : new Set())} /> Seleziona tutti ({visible.length})
            </label>
            {visible.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nessun cliente con questo filtro.</p> : (
              <ul>
                {visible.map(({ customer, due, total }) => {
                  const contact = sendTemplate ? channelContact(sendTemplate.channel, customer) : null;
                  return (
                    <li key={customer.id} className="border-b border-border last:border-b-0">
                      <label className="grid min-h-11 cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-3 px-3 py-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                        <Checkbox className="mt-0.5 sm:mt-0" checked={picked.has(customer.id)} onCheckedChange={(on) => toggle(customer.id, on === true)} />
                        <span className="min-w-0">
                          <span className="block break-words text-sm font-medium">{customer.name}</span>
                          <span className={cn("block break-words text-xs", contact?.problem ? "text-destructive" : "text-muted-foreground")}>{contact ? contact.problem ?? contact.value : ""}</span>
                        </span>
                        <span className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-3 sm:justify-end">
                          {total > 0 && <span className="text-sm tabular-nums">{formatEuro(total)}</span>}
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", DUE[due].cls)}>{DUE[due].label}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Button type="button" className="min-h-11" disabled={!sendTemplate || chosen.length === 0} onClick={() => setConfirmSend(true)}><Send className="size-4" aria-hidden="true" /> Rivedi e invia ({chosen.length})</Button>
        </TabsContent>

        <TabsContent value="storico">
          <ul className="overflow-hidden rounded-xl border border-border bg-card" aria-label="Storico invii">
            {history.map((h) => {
              const Icon = ICON[h.channel];
              return (
                <li key={h.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-b border-border px-3 py-3 last:border-b-0">
                  <span className="grid size-9 place-items-center rounded-lg bg-muted text-foreground"><Icon className="size-4" aria-hidden="true" /></span>
                  <div className="min-w-0 text-sm">
                    <p className="break-words font-medium">{h.customer}</p>
                    <p className="break-words text-xs text-muted-foreground">{new Date(h.at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })} · {channelLabel(h.channel)} · {h.template}</p>
                    <p className={cn("mt-1 break-words text-xs font-medium", h.ok ? "text-success" : "text-destructive")}>{h.outcome}</p>
                    {h.link && <p className="mt-1 break-all rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{h.link}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Per WhatsApp l’app può sapere solo che il collegamento è stato aperto: il messaggio lo invia la persona dal proprio telefono.</p>
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Eliminare il modello?</AlertDialogTitle><AlertDialogDescription>«{selected?.name}» ({selected ? channelLabel(selected.channel) : ""}) verrà tolto dall’elenco.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel className="min-h-11">Annulla</AlertDialogCancel><AlertDialogAction className="min-h-11" onClick={remove}>Elimina</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmSend} onOpenChange={setConfirmSend}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confermi l’invio?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Modello «{sendTemplate?.name}» via {sendTemplate ? channelLabel(sendTemplate.channel) : ""} a {sendable.length} {sendable.length === 1 ? "cliente" : "clienti"}.</p>
                {chosen.length > sendable.length && <p className="text-destructive">{chosen.length - sendable.length} esclusi perché manca il recapito: {chosen.filter((r) => !sendable.includes(r)).map((r) => r.customer.name).join(", ")}.</p>}
                <p>Questa è una prova: non parte nessun messaggio reale.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel className="min-h-11">Annulla</AlertDialogCancel><AlertDialogAction className="min-h-11" onClick={send}>Conferma invio di prova</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
