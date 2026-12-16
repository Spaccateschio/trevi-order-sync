import { Link } from "@tanstack/react-router";
import { CalendarDays, Check, ChevronDown, Lock, Pin, Plus, RotateCcw, StickyNote as NoteIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { isIsoDate } from "./calendar-rules";
import { useReducedMotion } from "./charts";
import { DEMO_TODAY } from "./desk-demo-data";
import { updateDesk, useDesk } from "./desk-store";
import { PREVIEW_SECTIONS, toPreviewSection } from "./preview-sections";
import { clamp01, completeNote, doneNotes, moveNote, NOTE_COLORS, notesOnPage, noteTilt, openNotes, reopenNote, type NoteColor, type StickyNote } from "./sticky-notes-rules";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const COLOR_LABEL: Record<NoteColor, string> = { giallo: "Giallo", rosa: "Rosa", verde: "Verde", azzurro: "Azzurro", arancio: "Arancio" };

export const shortDate = (date: string) => { const [year = "", month = "", day = ""] = date.split("-"); return `${day}/${month}/${year}`; };
export function pageLabel(pageKey: string): string {
  const section = toPreviewSection(pageKey);
  return section ? PREVIEW_SECTIONS[section].title : "Pannello";
}

export type NoteEditing = { mode: "new"; pageKey: string } | { mode: "edit"; id: string } | null;

/** Finestra per scrivere o cambiare un post-it. Tutto resta nella pagina aperta: nessun salvataggio. */
export function NoteDialog({ editing, onClose }: { editing: NoteEditing; onClose: () => void }) {
  const { notes } = useDesk();
  const current = editing?.mode === "edit" ? notes.find((note) => note.id === editing.id) : undefined;
  const formKey = editing === null ? "chiuso" : editing.mode === "edit" ? editing.id : `nuovo-${editing.pageKey}`;
  return (
    <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{current ? "Post-it" : "Nuovo post-it"}</DialogTitle>
          <DialogDescription className="flex items-start gap-2 text-left"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Privato: lo vedi solo tu. In anteprima sparisce ricaricando la pagina.</DialogDescription>
        </DialogHeader>
        {editing !== null && <NoteForm key={formKey} current={current} pageKey={editing.mode === "new" ? editing.pageKey : current?.pageKey ?? "pannello"} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function NoteForm({ current, pageKey, onClose }: { current: StickyNote | undefined; pageKey: string; onClose: () => void }) {
  const [title, setTitle] = useState(current?.title ?? "");
  const [body, setBody] = useState(current?.body ?? "");
  const [color, setColor] = useState<NoteColor>(current?.color ?? "giallo");
  const [dueDate, setDueDate] = useState(current?.dueDate ?? "");
  const [everywhere, setEverywhere] = useState(current?.everywhere ?? false);
  const empty = title.trim() === "" && body.trim() === "";

  const save = () => {
    if (empty) return;
    const fields = { title: title.trim(), body: body.trim(), color, dueDate: isIsoDate(dueDate) ? dueDate : null, everywhere };
    updateDesk((desk) => {
      if (current) return { ...desk, notes: desk.notes.map((note) => (note.id === current.id ? { ...note, ...fields } : note)) };
      const seq = desk.seq + 1;
      const top = desk.notes.reduce((max, note) => Math.max(max, note.z), 0);
      const spot = (seq % 5) / 5;
      return { ...desk, seq, collected: false, notes: [...desk.notes, { id: `n${seq}`, ...fields, pageKey, x: clamp01(0.1 + spot * 0.7), y: clamp01(0.1 + spot * 0.4), z: top + 1, doneAt: null }] };
    });
    onClose();
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <div className="space-y-1.5"><Label htmlFor="note-title">Titolo</Label><Input id="note-title" value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} className="h-11 text-base" /></div>
      <div className="space-y-1.5"><Label htmlFor="note-body">Testo</Label><Textarea id="note-body" value={body} maxLength={240} rows={4} onChange={(event) => setBody(event.target.value)} className="text-base" /></div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-foreground">Colore</legend>
        <div className="flex flex-wrap gap-2">
          {NOTE_COLORS.map((option) => (
            <button key={option} type="button" aria-pressed={color === option} onClick={() => setColor(option)} data-color={option}
              className={cn("desk-note-swatch flex h-11 min-w-11 items-center justify-center rounded-lg border-2 px-3 text-sm font-semibold", FOCUS, color === option ? "border-foreground" : "border-transparent")}>
              {COLOR_LABEL[option]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="note-date">Data (facoltativa)</Label>
        <Input id="note-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="h-11 text-base" />
        <p className="text-sm text-muted-foreground">Con una data il post-it compare anche nel calendario.</p>
      </div>
      <div className="flex min-h-11 items-center gap-3"><Checkbox id="note-everywhere" checked={everywhere} onCheckedChange={(checked) => setEverywhere(checked === true)} /><Label htmlFor="note-everywhere" className="text-base font-normal">Mostralo su tutte le pagine</Label></div>
      <p className="text-sm text-muted-foreground">Scritto su: {pageLabel(pageKey)}</p>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onClose}>Annulla</Button>
        <Button type="submit" className="min-h-11" disabled={empty}>{current ? "Salva" : "Attacca il post-it"}</Button>
      </DialogFooter>
    </form>
  );
}

function useWideScreen(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

type Drag = { pointerId: number; dx: number; dy: number; startX: number; startY: number; moved: boolean };

function DeskNote({ note, index, onOpen }: { note: StickyNote; index: number; onOpen: () => void }) {
  const reduced = useReducedMotion();
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const done = () => updateDesk((desk) => ({ ...desk, notes: completeNote(desk.notes, note.id, DEMO_TODAY) }));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || leaving) return;
    const box = event.currentTarget.getBoundingClientRect();
    drag.current = { pointerId: event.pointerId, dx: event.clientX - box.left, dy: event.clientY - box.top, startX: event.clientX, startY: event.clientY, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    const desk = event.currentTarget.parentElement;
    if (!active || active.pointerId !== event.pointerId || !desk) return;
    if (!active.moved) {
      if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) < 6) return;
      active.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    const area = desk.getBoundingClientRect();
    const freeX = Math.max(1, area.width - event.currentTarget.offsetWidth);
    const freeY = Math.max(1, area.height - event.currentTarget.offsetHeight);
    const x = (event.clientX - active.dx - area.left) / freeX;
    const y = (event.clientY - active.dy - area.top) / freeY;
    updateDesk((state) => ({ ...state, notes: moveNote(state.notes, note.id, x, y) }));
  };
  const onPointerEnd = () => {
    if (drag.current?.moved) suppressClick.current = true;
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    updateDesk((state) => ({ ...state, notes: moveNote(state.notes, note.id, note.x + move[0], note.y + move[1]) }));
  };

  const style = { left: `calc(${note.x} * (100% - var(--desk-note-w)))`, top: `calc(${note.y} * (100% - var(--desk-note-h)))`, zIndex: note.z, "--note-tilt": `${noteTilt(note.id)}deg`, animationDelay: leaving ? "0ms" : `${index * 70}ms` } as CSSProperties;

  return (
    <div role="group" aria-label={`Post-it: ${note.title || note.body}`} data-color={note.color} data-dragging={dragging || undefined} style={style}
      className={cn("desk-note absolute flex flex-col rounded-sm p-2.5", leaving ? "desk-note-leave" : "desk-note-drop")}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}
      onClickCapture={(event) => { if (suppressClick.current) { suppressClick.current = false; event.preventDefault(); event.stopPropagation(); } }}
      onAnimationEnd={(event) => { if (event.animationName === "desk-note-leave") done(); }}>
      <button type="button" onClick={onOpen} aria-label={`Apri il post-it ${note.title || note.body}`} className={cn("min-h-0 flex-1 cursor-grab overflow-hidden rounded-sm text-left active:cursor-grabbing", FOCUS)}>
        {note.title && <span className="block truncate text-base font-bold leading-5">{note.title}</span>}
        <span className="mt-0.5 line-clamp-3 text-sm leading-[1.15rem]">{note.body}</span>
      </button>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
        <span className="flex min-w-0 items-center gap-1 text-xs font-semibold">
          {note.everywhere && <Pin className="h-3.5 w-3.5 shrink-0" aria-label="Su tutte le pagine" />}
          {note.dueDate && <span className="shrink-0 tabular-nums">{shortDate(note.dueDate).slice(0, 5)}</span>}
        </span>
        <button type="button" onClick={() => (reduced ? done() : setLeaving(true))} className={cn("desk-note-done flex h-9 shrink-0 items-center gap-1 rounded-md px-1.5 text-sm font-bold", FOCUS)}><Check className="h-4 w-4" aria-hidden />Fatto</button>
      </div>
    </div>
  );
}

/** Scrivania dei post-it, in cima a ogni pagina dell'anteprima: aperta sul computer, raccolta sul cellulare finché non la si apre. */
export function StickyDesk({ pageKey }: { pageKey: string }) {
  const { notes, collected } = useDesk();
  const wide = useWideScreen();
  const [editing, setEditing] = useState<NoteEditing>(null);
  const here = notesOnPage(notes, pageKey);
  const isCollected = collected ?? !wide;
  const toggle = () => updateDesk((desk) => ({ ...desk, collected: !isCollected }));

  return (
    <section aria-label="I tuoi post-it" className="rounded-xl border border-dashed border-border bg-muted/40">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-2 py-1">
        <button type="button" onClick={toggle} aria-expanded={!isCollected} className={cn("flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-base font-semibold text-foreground hover:bg-muted", FOCUS)}>
          <NoteIcon className="h-5 w-5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">I tuoi post-it</span>
          <span className="shrink-0 rounded-full bg-sidebar px-2 py-0.5 text-sm font-bold tabular-nums text-sidebar-primary">{here.length}</span>
          <ChevronDown className={cn("h-5 w-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none", !isCollected && "rotate-180")} aria-hidden />
          <span className="sr-only">{isCollected ? "Mostra" : "Raccogli"}</span>
        </button>
        <Button type="button" variant="outline" className="min-h-11 shrink-0 gap-1" onClick={() => setEditing({ mode: "new", pageKey })}><Plus className="h-4 w-4" aria-hidden />Nuovo</Button>
      </div>
      {!isCollected && (
        here.length === 0
          ? <p className="px-4 pb-4 text-base text-muted-foreground">Nessun post-it su questa pagina. Con «Nuovo» ne attacchi uno: lo vedi solo tu.</p>
          : <div className="desk-surface relative mx-2 mb-2">{here.map((note, index) => <DeskNote key={note.id} note={note} index={index} onOpen={() => setEditing({ mode: "edit", id: note.id })} />)}</div>
      )}
      <NoteDialog editing={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

/** Pagina «Post-it»: tutti i post-it aperti, di ogni pagina, e l'archivio di quelli fatti. */
export function NotesPreview() {
  const { notes } = useDesk();
  const [editing, setEditing] = useState<NoteEditing>(null);
  const open = openNotes(notes);
  const done = doneNotes(notes);
  const row = "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2";
  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-base text-muted-foreground"><Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />I post-it sono privati: li vede solo chi li scrive, nemmeno il team. Non cambiano nessun dato dell'app.</p>
      <section className="home-chart-card rounded-xl border border-border bg-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h3 className="font-display text-xl font-bold text-foreground">Aperti <span className="tabular-nums text-muted-foreground">({open.length})</span></h3>
          <Button type="button" className="min-h-11 gap-1" onClick={() => setEditing({ mode: "new", pageKey: "pannello" })}><Plus className="h-4 w-4" aria-hidden />Nuovo post-it</Button>
        </div>
        {open.length === 0 ? <p className="mt-2 text-base text-muted-foreground">Nessun post-it aperto.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {open.map((note) => (
              <li key={note.id} className={row}>
                <span data-color={note.color} className="desk-note-swatch h-9 w-9 shrink-0 rounded-sm" aria-hidden />
                <button type="button" onClick={() => setEditing({ mode: "edit", id: note.id })} className={cn("min-w-0 rounded-md text-left hover:underline", FOCUS)}>
                  <span className="block truncate text-base font-semibold text-foreground">{note.title || note.body}</span>
                  <span className="block truncate text-sm text-muted-foreground">{note.everywhere ? "Tutte le pagine" : pageLabel(note.pageKey)}{note.dueDate ? ` · ${shortDate(note.dueDate)}` : ""}</span>
                </button>
                <Button type="button" variant="outline" className="min-h-11 shrink-0 gap-1" onClick={() => updateDesk((desk) => ({ ...desk, notes: completeNote(desk.notes, note.id, DEMO_TODAY) }))}><Check className="h-4 w-4" aria-hidden />Fatto</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="home-chart-card rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-xl font-bold text-foreground">Fatti <span className="tabular-nums text-muted-foreground">({done.length})</span></h3>
        {done.length === 0 ? <p className="mt-2 text-base text-muted-foreground">Qui finiscono i post-it segnati come fatti.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {done.map((note) => (
              <li key={note.id} className={row}>
                <Check className="h-5 w-5 shrink-0 text-success" aria-hidden />
                <span className="min-w-0"><span className="block truncate text-base text-muted-foreground line-through">{note.title || note.body}</span><span className="block truncate text-sm text-muted-foreground">Fatto il {note.doneAt ? shortDate(note.doneAt) : ""}</span></span>
                <Button type="button" variant="ghost" className="min-h-11 shrink-0 gap-1" onClick={() => updateDesk((desk) => ({ ...desk, notes: reopenNote(desk.notes, note.id) }))}><RotateCcw className="h-4 w-4" aria-hidden />Riapri</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "calendario" }} className={cn("flex min-h-11 w-fit items-center gap-2 rounded-md px-2 text-base font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}><CalendarDays className="h-5 w-5" aria-hidden />I post-it con una data sono anche nel calendario</Link>
      <NoteDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
