import { useState } from "react";
import { ArrowDown, ArrowUp, RotateCcw, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  ADMIN_GROUP_LABEL, defaultAdminLayout, groupBlocks, moveAdminBlock, toggleAdminBlock,
  type AdminBlockGroup, type AdminLayout,
} from "@/lib/admin-dashboard-layout";

const TITLE = "Personalizza la Dashboard";
const HELP = "Scegli quali riquadri vedere e in che ordine. Cambia solo ciò che vedi tu su questo tipo di dispositivo: nessun dato viene modificato.";
const GROUPS: readonly AdminBlockGroup[] = ["numeri", "sezioni"];

function Body({ layout, onChange }: { layout: AdminLayout; onChange: (next: AdminLayout) => void }) {
  return (
    <div className="space-y-4">
      {GROUPS.map((group) => {
        const blocks = groupBlocks(layout, group);
        return (
          <section key={group} aria-label={ADMIN_GROUP_LABEL[group]}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">{ADMIN_GROUP_LABEL[group]}</h3>
            <ul className="divide-y rounded-lg border border-border bg-card">
              {blocks.map((block, index) => {
                const shown = !layout.hidden.includes(block.key);
                return (
                  <li key={block.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-2 py-1.5">
                    <Switch checked={shown} onCheckedChange={(next) => onChange(toggleAdminBlock(layout, block.key, next))} aria-label={`Mostra ${block.label}`} />
                    <span className={shown ? "min-w-0 truncate text-sm" : "min-w-0 truncate text-sm text-muted-foreground"}>{block.label}</span>
                    <Button type="button" variant="outline" size="icon" className="size-10" disabled={index === 0} onClick={() => onChange(moveAdminBlock(layout, block.key, -1))} aria-label={`Sposta su ${block.label}`}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="icon" className="size-10" disabled={index === blocks.length - 1} onClick={() => onChange(moveAdminBlock(layout, block.key, 1))} aria-label={`Sposta giù ${block.label}`}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <Button type="button" variant="outline" className="h-10 w-full" onClick={() => onChange(defaultAdminLayout())}><RotateCcw className="mr-1.5 h-4 w-4" aria-hidden="true" />Ripristina</Button>
    </div>
  );
}

/** Pulsante «Personalizza» e pannello: solo presentazione, nessuna lettura o scrittura di dati operativi. */
export function AdminDashboardCustomize({ layout, onChange, className = "h-10 shrink-0" }: { layout: AdminLayout; onChange: (next: AdminLayout) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  return (
    <>
      <Button type="button" variant="outline" className={className} onClick={() => setOpen(true)}><SlidersHorizontal className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" /><span className="min-w-0 truncate">Personalizza</span></Button>
      {mobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
            <SheetHeader className="text-left"><SheetTitle>{TITLE}</SheetTitle><SheetDescription>{HELP}</SheetDescription></SheetHeader>
            <div className="px-4 pb-4"><Body layout={layout} onChange={onChange} /></div>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
            <DialogHeader><DialogTitle>{TITLE}</DialogTitle><DialogDescription>{HELP}</DialogDescription></DialogHeader>
            <Body layout={layout} onChange={onChange} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
