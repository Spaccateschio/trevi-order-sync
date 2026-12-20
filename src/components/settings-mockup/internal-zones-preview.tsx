import { useState } from "react";
import { ClipboardList, Eye, FlaskConical, Info, MapPinned, Plus, ShoppingCart, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import {
  DEMO_PEOPLE,
  DEMO_ZONES,
  addZone,
  toggleZoneMember,
  zoneTabs,
  type DemoZone,
  type ZoneWorkMode,
} from "./internal-zones-mockup";

const ASSIGNABLE = DEMO_PEOPLE.filter((person) => person.owner !== true);

function ModeChoice({
  name,
  title,
  icon,
  value,
  onChange,
}: {
  name: string;
  title: string;
  icon: React.ReactNode;
  value: ZoneWorkMode;
  onChange: (mode: ZoneWorkMode) => void;
}) {
  return (
    <fieldset className="rounded-lg border border-border bg-background p-3">
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
        {icon}
        {title}
      </legend>
      <RadioGroup value={value} onValueChange={(next) => onChange(next as ZoneWorkMode)} className="mt-1 gap-0">
        <div className="flex min-h-11 items-center gap-3">
          <RadioGroupItem id={`${name}-insieme`} value="insieme" />
          <Label htmlFor={`${name}-insieme`} className="cursor-pointer font-normal">Fatta insieme</Label>
        </div>
        <div className="flex min-h-11 items-center gap-3">
          <RadioGroupItem id={`${name}-divisa`} value="divisa" />
          <Label htmlFor={`${name}-divisa`} className="cursor-pointer font-normal">Divisa per zona</Label>
        </div>
      </RadioGroup>
    </fieldset>
  );
}

function TabsPreview({ title, tabs }: { title: string; tabs: string[] }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {tabs.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nessuna zona assegnata: non può lavorarci.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tabs.map((tab, index) => (
            <Badge key={tab} variant={index === 0 ? "default" : "outline"}>{tab}</Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export function InternalZonesPreview() {
  const [zones, setZones] = useState<DemoZone[]>(DEMO_ZONES);
  const [listMode, setListMode] = useState<ZoneWorkMode>("divisa");
  const [inventoryMode, setInventoryMode] = useState<ZoneWorkMode>("insieme");
  const [newName, setNewName] = useState("");
  const [viewerId, setViewerId] = useState("sara");

  const viewer = DEMO_PEOPLE.find((person) => person.id === viewerId) ?? DEMO_PEOPLE[0]!;
  const canAdd = addZone(zones, newName).length > zones.length;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Anteprima con dati finti: prova pure, non viene salvato o modificato nulla.
      </p>

      <p className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        I ruoli restano quelli già impostati nei Collaboratori. Qui il titolare decide soltanto in quali zone lavora ciascuno.
      </p>

      <section aria-labelledby="zone-elenco" className="rounded-lg border border-border bg-card p-4">
        <h2 id="zone-elenco" className="flex items-center gap-2 text-base font-semibold">
          <MapPinned className="size-4 shrink-0" aria-hidden="true" />
          Zone e collaboratori
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Per ogni zona scegli uno o più collaboratori.</p>

        <ul className="mt-3 space-y-3">
          {zones.map((zone) => (
            <li key={zone.id} role="group" aria-label={zone.name} className="rounded-lg border border-border bg-background p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{zone.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {zone.active
                      ? `${zone.memberIds.length} ${zone.memberIds.length === 1 ? "collaboratore" : "collaboratori"}`
                      : "Spenta: resta salvata, non si cancella"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Label htmlFor={`attiva-${zone.id}`} className="text-xs font-normal text-muted-foreground">Attiva</Label>
                  <Switch
                    id={`attiva-${zone.id}`}
                    checked={zone.active}
                    onCheckedChange={(active) =>
                      setZones((current) => current.map((item) => (item.id === zone.id ? { ...item, active } : item)))
                    }
                  />
                </div>
              </div>
              {zone.active ? (
                <ul className="mt-2 grid gap-x-4 sm:grid-cols-2">
                  {ASSIGNABLE.map((person) => {
                    const id = `${zone.id}-${person.id}`;
                    return (
                      <li key={person.id} className="flex min-h-11 items-center gap-3">
                        <Checkbox
                          id={id}
                          className="size-5"
                          checked={zone.memberIds.includes(person.id)}
                          onCheckedChange={(value) =>
                            setZones((current) => toggleZoneMember(current, zone.id, person.id, value === true))
                          }
                        />
                        <Label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                          <span className="block truncate text-sm font-medium">{person.name}</span>
                          <span className="block truncate text-xs font-normal text-muted-foreground">{person.roles.join(" · ")}</span>
                        </Label>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>

        <form
          className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setZones((current) => addZone(current, newName));
            setNewName("");
          }}
        >
          <Input
            aria-label="Nome della nuova zona"
            placeholder="Nuova zona, es. Piscina"
            value={newName}
            maxLength={40}
            onChange={(event) => setNewName(event.target.value)}
          />
          <Button type="submit" disabled={!canAdd}>
            <Plus className="size-4" aria-hidden="true" />
            Aggiungi zona
          </Button>
        </form>
      </section>

      <section aria-labelledby="zone-modo" className="rounded-lg border border-border bg-card p-4">
        <h2 id="zone-modo" className="flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 shrink-0" aria-hidden="true" />
          Insieme o divise
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Lo decide il titolare, separatamente per le due pagine.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ModeChoice
            name="lista"
            title="Lista della Spesa"
            icon={<ShoppingCart className="size-4 shrink-0" aria-hidden="true" />}
            value={listMode}
            onChange={setListMode}
          />
          <ModeChoice
            name="inventario"
            title="Inventario"
            icon={<ClipboardList className="size-4 shrink-0" aria-hidden="true" />}
            value={inventoryMode}
            onChange={setInventoryMode}
          />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Anche con la lista divisa, al fornitore parte un solo ordine: la zona è indicata su ogni riga.
        </p>
      </section>

      <section aria-labelledby="zone-vista" className="rounded-lg border border-border bg-card p-4">
        <h2 id="zone-vista" className="flex items-center gap-2 text-base font-semibold">
          <Eye className="size-4 shrink-0" aria-hidden="true" />
          Cosa vede ognuno
        </h2>
        <div className="mt-3 max-w-xs">
          <Label htmlFor="zone-persona" className="text-xs text-muted-foreground">Persona</Label>
          <Select value={viewerId} onValueChange={setViewerId}>
            <SelectTrigger id="zone-persona" className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEMO_PEOPLE.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name} — {person.roles.join(" · ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <TabsPreview title="Schede in Lista della Spesa" tabs={zoneTabs(listMode, viewer, zones)} />
          <TabsPreview title="Schede in Inventario" tabs={zoneTabs(inventoryMode, viewer, zones)} />
        </div>
      </section>
    </div>
  );
}
