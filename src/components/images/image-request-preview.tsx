import { useState } from "react";
import { Check, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Isolated preview: requests never leave React state or modify product images. */
export function ImageRequestPreview({ suggestedName }: { suggestedName: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" onClick={() => { setName(suggestedName.trim()); setNotes(""); setConfirmed(false); setOpen(true); }}><ImagePlus aria-hidden className="h-4 w-4" />Richiedi immagine</Button>
      <Badge variant="secondary">Anteprima</Badge>
    </div>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>Richiedi immagine</DialogTitle><DialogDescription>Anteprima: la richiesta non viene inviata.</DialogDescription></DialogHeader>
        {confirmed ? <div className="space-y-4"><p role="status" className="flex items-start gap-2"><Check aria-hidden className="h-5 w-5 shrink-0 text-primary" /><span>Richiesta di esempio per <strong className="break-words">{name.trim()}</strong>.</span></p>{notes.trim() ? <p className="break-words text-sm text-muted-foreground">{notes.trim()}</p> : null}<Button type="button" onClick={() => setOpen(false)}>Chiudi</Button></div> : <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (name.trim()) setConfirmed(true); }}>
          <label className="block space-y-2"><span className="text-sm font-medium">Nome del prodotto</span><Input autoFocus required value={name} onChange={event => setName(event.target.value)} /></label>
          <label className="block space-y-2"><span className="text-sm font-medium">Dettagli dell’immagine (facoltativi)</span><Textarea placeholder="Es. zucchine chiare, intere, senza confezione" value={notes} onChange={event => setNotes(event.target.value)} /></label>
          <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Annulla</Button><Button type="submit" disabled={!name.trim()}>Prova richiesta</Button></div>
        </form>}
      </DialogContent>
    </Dialog>
  </>;
}