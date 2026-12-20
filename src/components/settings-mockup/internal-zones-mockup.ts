export type ZoneWorkMode = "insieme" | "divisa";

export type DemoPerson = {
  id: string;
  name: string;
  roles: string[];
  owner?: boolean;
};

export type DemoZone = {
  id: string;
  name: string;
  active: boolean;
  memberIds: string[];
};

// Solo dati dimostrativi: persone e ruoli reali restano quelli già impostati nei Collaboratori.
export const DEMO_PEOPLE: DemoPerson[] = [
  { id: "andrea", name: "Andrea", roles: ["Titolare"], owner: true },
  { id: "marta", name: "Marta", roles: ["Compratore"] },
  { id: "luca", name: "Luca", roles: ["Magazziniere"] },
  { id: "sara", name: "Sara", roles: ["Compratore", "Magazziniere"] },
  { id: "paolo", name: "Paolo", roles: ["Magazziniere"] },
];

export const DEMO_ZONES: DemoZone[] = [
  { id: "bar", name: "Bar", active: true, memberIds: ["marta"] },
  { id: "ristorante", name: "Ristorante", active: true, memberIds: ["luca", "sara"] },
  { id: "sala-colazione", name: "Sala colazione", active: true, memberIds: ["sara"] },
];

/** Zone attive in cui la persona lavora; il titolare le vede tutte. */
export function zonesForPerson(person: DemoPerson, zones: readonly DemoZone[]): DemoZone[] {
  return zones.filter((zone) => zone.active && (person.owner === true || zone.memberIds.includes(person.id)));
}

/** Schede mostrate in una pagina: una sola se si lavora insieme, una per zona se è divisa. */
export function zoneTabs(mode: ZoneWorkMode, person: DemoPerson, zones: readonly DemoZone[]): string[] {
  const active = zones.filter((zone) => zone.active);
  if (mode === "insieme" || active.length < 2) return ["Tutta l’azienda"];
  const mine = zonesForPerson(person, zones).map((zone) => zone.name);
  return person.owner === true ? ["Tutte le zone", ...mine] : mine;
}

export function toggleZoneMember(zones: readonly DemoZone[], zoneId: string, personId: string, checked: boolean): DemoZone[] {
  return zones.map((zone) => {
    if (zone.id !== zoneId) return zone;
    const without = zone.memberIds.filter((id) => id !== personId);
    return { ...zone, memberIds: checked ? [...without, personId] : without };
  });
}

/** Aggiunge una zona; nome vuoto o già presente non cambia nulla. */
export function addZone(zones: readonly DemoZone[], rawName: string): DemoZone[] {
  const name = rawName.trim();
  if (!name || zones.some((zone) => zone.name.toLowerCase() === name.toLowerCase())) return [...zones];
  return [...zones, { id: `zona-${zones.length + 1}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name, active: true, memberIds: [] }];
}
