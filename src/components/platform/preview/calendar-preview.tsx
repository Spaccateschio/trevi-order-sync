import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Lock, Plus, StickyNote as NoteIcon } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { it } from "react-day-picker/locale";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  addDays, CALENDAR_KINDS, CALENDAR_VIEWS, calendarEntries, entriesOn, isIsoDate, KIND_LABEL, markedDays, overdue, upcoming, weekOf,
  type CalendarEntry, type CalendarKind, type CalendarView,
} from "./calendar-rules";
import { DEMO_TODAY } from "./desk-demo-data";
import { updateDesk, useDesk } from "./desk-store";
import { NoteDialog, type NoteEditing } from "./sticky-notes";
import { completeNote, reopenNote } from "./sticky-notes-rules";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const CARD = "rounded-xl border border-border bg-card p-4";
const VIEW_LABEL: Record<CalendarView, string> = { mese: "Mese", settimana: "Settimana", elenco: "Elenco" };
const WEEKDAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"] as const;

const toDate = (date: string) => { const [y = 0, m = 1, d = 1] = date.split("-").map(Number); return new Date(y, m - 1, d); };
const fromDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const longDate = (date: string) => { const [y = 0, m = 1, d = 1] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); };
const dayLabel = (date: string) => (date === DEMO_TODAY ? `Oggi, ${longDate(date)}` : longDate(date));

function toggleEntry(entry: CalendarEntry) {
  updateDesk((desk) => entry.source === "calendario"
    ? { ...desk, items: desk.items.map((item) => (item.id === entry.refId ? { ...item, done: !item.done } : item)) }
    : { ...desk, notes: entry.done ? reopenNote(desk.notes, entry.refId) : completeNote(desk.notes, entry.refId, DEMO_TODAY) });
}

function EntryRow({ entry, onOpenNote, compact = false }: { entry: CalendarEntry; onOpenNote: (id: string) => void; compact?: boolean }) {
  const text = cn("min-w-0 text-base leading-5", compact ? "break-words" : "truncate", entry.done ? "text-muted-foreground line-through" : "font-semibold text-foreground");
  return (
    <li className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-1.5">
      <Checkbox checked={entry.done} onCheckedChange={() => toggleEntry(entry)} aria-label={`${entry.done ? "Riapri" : "Segna fatto"}: ${entry.title}`} className="h-6 w-6" />
      <span className="min-w-0">
        {entry.source === "post-it"
          ? <button type="button" onClick={() => onOpenNote(entry.refId)} className={cn("flex max-w-full items-center gap-1.5 rounded-md text-left hover:underline", FOCUS)}><NoteIcon className="h-4 w-4 shrink-0" aria-hidden /><span className={text}>{entry.title}</span></button>
          : <span className={cn("block", text)}>{entry.title}</span>}
        <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"><span>{KIND_LABEL[entry.kind]}</span>{entry.time && <span className="tabular-nums">ore {entry.time}</span>}</span>
      </span>
    </li>
  );
}

function ItemDialog({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Nuova voce</DialogTitle>
          <DialogDescription className="flex items-start gap-2 text-left"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Il calendario è privato: lo vedi solo tu. In anteprima sparisce ricaricando la pagina.</DialogDescription>
        </DialogHeader>
        {open && <ItemForm key={date} date={date} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({ date, onClose }: { date: string; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<CalendarKind>("da-fare");
  const [day, setDay] = useState(date);
  const [time, setTime] = useState("");
  const valid = title.trim() !== "" && isIsoDate(day);
  const save = () => {
    if (!valid) return;
    updateDesk((desk) => ({ ...desk, seq: desk.seq + 1, items: [...desk.items, { id: `c${desk.seq + 1}`, title: title.trim(), date: day, time: /^\d{2}:\d{2}$/.test(time) ? time : null, kind, done: false }] }));
    onClose();
  };
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <div className="space-y-1.5"><Label htmlFor="item-title">Cosa</Label><Input id="item-title" value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} className="h-11 text-base" /></div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-foreground">Tipo</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {CALENDAR_KINDS.map((option) => (
            <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)} className={cn("min-h-11 rounded-lg px-1 text-sm font-semibold", FOCUS, kind === option ? "bg-sidebar text-sidebar-foreground" : "text-foreground hover:bg-background")}>{KIND_LABEL[option]}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="item-date">Giorno</Label><Input id="item-date" type="date" value={day} onChange={(event) => setDay(event.target.value)} className="h-11 text-base" /></div>
        <div className="space-y-1.5"><Label htmlFor="item-time">Ora (facoltativa)</Label><Input id="item-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} className="h-11 text-base" /></div>
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onClose}>Annulla</Button>
        <Button type="submit" className="min-h-11" disabled={!valid}>Aggiungi al calendario</Button>
      </DialogFooter>
    </form>
  );
}

/** Scorrimento breve al cambio di mese o settimana: due nomi uguali che si alternano fanno ripartire il movimento senza timer. */
function useSlide() {
  const [slide, setSlide] = useState({ flip: false, forward: true });
  const go = (forward: boolean) => setSlide((current) => ({ flip: !current.flip, forward }));
  const className = slide.flip ? "desk-calendar-slide-b" : "desk-calendar-slide-a";
  const style = { "--desk-slide-from": slide.forward ? "14px" : "-14px" } as CSSProperties;
  return { go, className, style };
}

function DayList({ entries, empty, onOpenNote, compact }: { entries: CalendarEntry[]; empty: string; onOpenNote: (id: string) => void; compact?: boolean }) {
  if (entries.length === 0) return <p className="py-2 text-base text-muted-foreground">{empty}</p>;
  return <ul className="divide-y divide-border">{entries.map((entry) => <EntryRow key={entry.key} entry={entry} onOpenNote={onOpenNote} {...(compact ? { compact } : {})} />)}</ul>;
}

function MonthView({ entries, selected, onSelect, onOpenNote }: { entries: CalendarEntry[]; selected: string; onSelect: (date: string) => void; onOpenNote: (id: string) => void }) {
  const [month, setMonth] = useState(() => toDate(selected));
  const slide = useSlide();
  return (
    <div className="grid gap-3 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className={cn(CARD, "home-chart-card overflow-hidden p-2")}>
        <div className={slide.className} style={slide.style}>
          <Calendar mode="single" locale={it} today={toDate(DEMO_TODAY)} selected={toDate(selected)} onSelect={(date) => { if (date) onSelect(fromDate(date)); }}
            month={month} onMonthChange={(next) => { slide.go(next > month); setMonth(next); }}
            modifiers={{ segnato: markedDays(entries).map(toDate) }} modifiersClassNames={{ segnato: "desk-day-marked", today: "desk-day-today" }}
            className="mx-auto [--cell-size:2.75rem]" />
        </div>
        <p className="flex items-center gap-2 px-3 pb-2 text-sm text-muted-foreground"><span className="h-2 w-2 shrink-0 rounded-full bg-destructive" aria-hidden />giorni con qualcosa da fare</p>
      </div>
      <section className={cn(CARD, "home-chart-card")} aria-live="polite">
        <h3 className="font-display text-xl font-bold capitalize text-foreground">{dayLabel(selected)}</h3>
        <DayList entries={entriesOn(entries, selected)} empty="Niente in questo giorno." onOpenNote={onOpenNote} />
      </section>
    </div>
  );
}

function WeekView({ entries, selected, onSelect, onOpenNote }: { entries: CalendarEntry[]; selected: string; onSelect: (date: string) => void; onOpenNote: (id: string) => void }) {
  const slide = useSlide();
  const days = weekOf(selected);
  const move = (weeks: number) => { slide.go(weeks > 0); onSelect(addDays(selected, weeks * 7)); };
  const first = days[0] ?? selected;
  const last = days[6] ?? selected;
  const nav = "h-11 w-11 shrink-0";
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <Button type="button" variant="outline" size="icon" className={nav} onClick={() => move(-1)} aria-label="Settimana precedente"><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
        <p className="min-w-0 text-center text-base font-semibold text-foreground">{longDate(first).split(" ").slice(1).join(" ")} – {longDate(last).split(" ").slice(1).join(" ")}</p>
        <Button type="button" variant="outline" size="icon" className={nav} onClick={() => move(1)} aria-label="Settimana successiva"><ChevronRight className="h-5 w-5" aria-hidden /></Button>
      </div>
      <div className="overflow-hidden">
        <ul className={cn("grid gap-2 lg:grid-cols-7", slide.className)} style={slide.style}>
          {days.map((date, index) => {
            const list = entriesOn(entries, date);
            const isToday = date === DEMO_TODAY;
            return (
              <li key={date} className={cn("relative min-w-0 rounded-xl border bg-card p-3", isToday ? "border-primary" : "border-border")}>
                <div className="flex items-baseline gap-2 text-sm font-semibold text-muted-foreground lg:flex-col lg:gap-0"><span>{WEEKDAYS[index]}</span><span className="font-display text-2xl font-bold tabular-nums text-foreground">{Number(date.slice(8))}</span>{isToday && <Badge className="lg:mt-1">Oggi</Badge>}</div>
                <DayList entries={list} empty="—" onOpenNote={onOpenNote} compact />
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Grouped({ entries, onOpenNote }: { entries: CalendarEntry[]; onOpenNote: (id: string) => void }) {
  const days = [...new Set(entries.map((entry) => entry.date))];
  return (
    <ul className="space-y-3">
      {days.map((date) => (
        <li key={date}>
          <p className="text-sm font-semibold capitalize text-muted-foreground">{dayLabel(date)}</p>
          <DayList entries={entriesOn(entries, date)} empty="" onOpenNote={onOpenNote} />
        </li>
      ))}
    </ul>
  );
}

function ListView({ entries, onOpenNote }: { entries: CalendarEntry[]; onOpenNote: (id: string) => void }) {
  const late = overdue(entries, DEMO_TODAY);
  const next = upcoming(entries, DEMO_TODAY);
  const done = entries.filter((entry) => entry.done);
  return (
    <div className="space-y-3">
      {late.length > 0 && (
        <section className={cn(CARD, "home-chart-card border-destructive/40 bg-destructive/10")}>
          <h3 className="font-display text-xl font-bold text-foreground">In ritardo <span className="tabular-nums">({late.length})</span></h3>
          <div className="mt-2"><Grouped entries={late} onOpenNote={onOpenNote} /></div>
        </section>
      )}
      <section className={cn(CARD, "home-chart-card")}>
        <h3 className="font-display text-xl font-bold text-foreground">In arrivo <span className="tabular-nums text-muted-foreground">({next.length})</span></h3>
        <div className="mt-2">{next.length === 0 ? <p className="text-base text-muted-foreground">Niente in programma.</p> : <Grouped entries={next} onOpenNote={onOpenNote} />}</div>
      </section>
      {done.length > 0 && (
        <details className="group rounded-xl border border-border bg-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden">Fatte ({done.length})</summary>
          <div className="px-4 pb-3"><Grouped entries={done} onOpenNote={onOpenNote} /></div>
        </details>
      )}
    </div>
  );
}

/** Calendario dell'area amministratore (anteprima): scadenze, cose da fare, promemoria e post-it con data. */
export function CalendarPreview({ view }: { view: CalendarView }) {
  const { notes, items } = useDesk();
  const entries = calendarEntries(items, notes);
  const [selected, setSelected] = useState(DEMO_TODAY);
  const [adding, setAdding] = useState(false);
  const [todayTick, setTodayTick] = useState(0);
  const [editing, setEditing] = useState<NoteEditing>(null);
  const openNote = (id: string) => setEditing({ mode: "edit", id });
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Vista del calendario" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:inline-grid">
          {CALENDAR_VIEWS.map((option) => (
            <Link key={option} to="/piattaforma-anteprima/$sezione" params={{ sezione: "calendario" }} search={{ vista: option }} replace aria-current={option === view ? "true" : undefined}
              className={cn("flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors motion-reduce:transition-none", FOCUS, option === view ? "bg-sidebar text-sidebar-foreground shadow-sm" : "text-foreground hover:bg-background")}>
              {VIEW_LABEL[option]}
            </Link>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { setSelected(DEMO_TODAY); setTodayTick((tick) => tick + 1); }}>Oggi</Button>
          <Button type="button" className="min-h-11 gap-1" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden />Nuova voce</Button>
        </div>
      </div>
      {view === "mese" && <MonthView key={todayTick} entries={entries} selected={selected} onSelect={setSelected} onOpenNote={openNote} />}
      {view === "settimana" && <WeekView entries={entries} selected={selected} onSelect={setSelected} onOpenNote={openNote} />}
      {view === "elenco" && <ListView entries={entries} onOpenNote={openNote} />}
      <p className="flex items-start gap-2 text-sm text-muted-foreground"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Calendario privato, come i post-it: lo vede solo chi lo scrive. I post-it con una data compaiono qui da soli.</p>
      <ItemDialog open={adding} date={selected} onClose={() => setAdding(false)} />
      <NoteDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

/** Riga della Home: le prossime cose da fare, con collegamento al calendario. */
export function UpcomingDeadlines() {
  const { notes, items } = useDesk();
  const entries = calendarEntries(items, notes);
  const late = overdue(entries, DEMO_TODAY).length;
  const next = upcoming(entries, DEMO_TODAY, 3);
  return (
    <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "calendario" }} className={cn("home-chart-card mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-muted", FOCUS)}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sidebar text-sidebar-primary"><CalendarDays className={cn("h-5 w-5", (late > 0 || next.length > 0) && "header-bell-motion")} aria-hidden /></span>
      <span className="min-w-0">
        <span className="block text-lg font-semibold leading-6 text-foreground">Prossime scadenze{late > 0 && <span className="ml-2 text-sm font-semibold text-destructive">{late} in ritardo</span>}</span>
        {next.length === 0
          ? <span className="block text-sm text-muted-foreground">Niente in programma.</span>
          : <span className="block text-sm text-muted-foreground">{next.map((entry) => `${entry.date === DEMO_TODAY ? "oggi" : entry.date.slice(8) + "/" + entry.date.slice(5, 7)} ${entry.title}`).join(" · ")}</span>}
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-foreground" aria-hidden />
    </Link>
  );
}
