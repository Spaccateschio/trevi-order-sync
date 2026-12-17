/**
 * Regole pure dell'anteprima «Locali e più aziende» (solo dati di esempio).
 * Nessuna lettura o scrittura: servono a mostrare come si comporterà il collegamento reale.
 */
export type DaneaDestination = {
  id: string;
  name: string;
  address: string;
  postcode: string;
  city: string;
  province: string;
  /** Sede operativa: Danea non scrive campi Delivery per questi documenti. */
  headOffice: boolean;
};

export type DeliveryFields = {
  DeliveryName: string;
  DeliveryAddress: string;
  DeliveryPostcode: string;
  DeliveryCity: string;
  DeliveryProvince: string;
};

export type DaneaDeliveryOutcome =
  | { status: "da_abbinare" }
  | { status: "sede" }
  | { status: "destinazione"; fields: DeliveryFields };

/**
 * Cosa scrive lo scarico per un locale: testo copiato dalla destinazione Danea senza ritocchi,
 * nessun campo per la sede operativa, ordine fermo se il locale non è abbinato.
 */
export function daneaDelivery(destinationId: string | null, destinations: readonly DaneaDestination[]): DaneaDeliveryOutcome {
  const destination = destinationId ? destinations.find((d) => d.id === destinationId) : undefined;
  if (!destination) return { status: "da_abbinare" };
  if (destination.headOffice) return { status: "sede" };
  return {
    status: "destinazione",
    fields: {
      DeliveryName: destination.name,
      DeliveryAddress: destination.address,
      DeliveryPostcode: destination.postcode,
      DeliveryCity: destination.city,
      DeliveryProvince: destination.province,
    },
  };
}

/** priceCompanyIds: aziende in cui l'amministratore di quella società ha attivato i prezzi per il collaboratore. */
export type PreviewMember = { id: string; name: string; email: string; admin: boolean; siteIds: string[]; priceCompanyIds: string[] };

/** L'amministratore vede tutti i locali; il collaboratore solo quelli assegnati. */
export function memberSites<T extends { id: string }>(member: PreviewMember, sites: readonly T[]): T[] {
  return member.admin ? [...sites] : sites.filter((site) => member.siteIds.includes(site.id));
}

/** Prezzi: sempre all'amministratore; al collaboratore solo nelle aziende in cui sono stati attivati per lui. */
export function memberSeesPrices(member: PreviewMember, companyId: string): boolean {
  return member.admin || member.priceCompanyIds.includes(companyId);
}

export type CompanyLink = { companyId: string; status: "in_attesa" | "accettato" };

/** «Collega azienda» dà accesso solo dopo la conferma dell'azienda. */
export function linkedCompanyIds(links: readonly CompanyLink[]): string[] {
  return links.filter((link) => link.status === "accettato").map((link) => link.companyId);
}
