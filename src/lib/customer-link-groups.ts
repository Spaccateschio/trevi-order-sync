import { LINK_GROUP_COLORS, type LinkGroupColor, type LinkGroupColors } from "./sites-preview";

/**
 * Gruppi reali di «Associa aziende» (tabelle customer_link_groups / customer_link_group_members).
 * Sono solo una presentazione del fornitore: non dicono se il cliente è collegato e non danno accessi.
 */
export type LinkGroupRow = { id: string; owner_email: string; color: string };
export type LinkMemberRow = { customer_record_id: string; group_id: string };
export type CustomerGroup = { id: string; ownerEmail: string; color: LinkGroupColor; members: string[] };

const isGroupColor = (value: string): value is LinkGroupColor => (LINK_GROUP_COLORS as readonly string[]).includes(value);

/** Gruppo di ogni cliente; un gruppo rimasto con meno di due clienti non viene mostrato. */
export function groupsByRecord(groups: readonly LinkGroupRow[], members: readonly LinkMemberRow[]): Record<string, CustomerGroup> {
  const result: Record<string, CustomerGroup> = {};
  for (const row of groups) {
    const ids = members.filter((member) => member.group_id === row.id).map((member) => member.customer_record_id);
    if (ids.length < 2) continue;
    const group: CustomerGroup = { id: row.id, ownerEmail: row.owner_email, color: isGroupColor(row.color) ? row.color : LINK_GROUP_COLORS[0], members: ids };
    for (const id of ids) result[id] = group;
  }
  return result;
}

/** Colore per email del titolare: serve a proporre la prima tinta libera e a tenere quella esistente. */
export function groupColorsByEmail(byRecord: Record<string, CustomerGroup>): LinkGroupColors {
  const colors: LinkGroupColors = {};
  for (const group of Object.values(byRecord)) colors[group.ownerEmail] = group.color;
  return colors;
}

/** Lo stato vero del collegamento resta com'è: il gruppo aggiunge solo quante aziende contiene. */
export function groupedLinkLabel(realLabel: string, groupSize: number): string {
  return groupSize > 1 ? `${realLabel} · ${groupSize}` : realLabel;
}
