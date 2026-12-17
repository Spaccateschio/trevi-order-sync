import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { useInventoryLocations } from "@/components/inventory/inventory-locations-manager";
import { activeCompany, hasRole, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { ensureInventoryArchive } from "@/lib/inventory.functions";
import type { ScopeHabitual } from "@/lib/location-scope";

/**
 * Dati veri dell'azienda con cui si è entrati, letti per lo spazio del locale: destinazioni (indirizzi dell'azienda),
 * luoghi di conservazione e zone abituali dei prodotti. Solo letture con la sessione dell'utente.
 */
export function useSiteScope() {
  const { data: identity, isLoading } = useIdentity();
  const company = activeCompany(identity);
  const companyId = company?.companyId ?? null;
  const ensureArchive = useServerFn(ensureInventoryArchive);
  const archive = useQuery({
    queryKey: ["inventory-archive", companyId],
    enabled: Boolean(companyId),
    queryFn: () => ensureArchive({ data: { companyId: companyId! } }),
  });
  const locations = useInventoryLocations(companyId ?? "00000000-0000-0000-0000-000000000000");
  const destinations = useQuery({
    queryKey: ["site-scope-destinations", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("id, label")
        .eq("company_id", companyId!).is("customer_record_id", null).is("supplier_record_id", null).order("label");
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; label: string | null }[];
    },
  });
  const habitual = useQuery({
    queryKey: ["site-scope-habitual", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const { data, error } = await supabase.from("product_habitual_locations").select("product_id, location_id").eq("company_id", companyId!).order("id");
      if (error) throw new Error(error.message);
      return (data ?? []) as ScopeHabitual[];
    },
  });
  return {
    loading: isLoading || locations.isLoading || destinations.isLoading || habitual.isLoading,
    companyId,
    companyName: company?.companyName ?? null,
    archiveId: archive.data?.id ?? null,
    isAdmin: hasRole(identity, "amministratore"),
    locations: (companyId ? locations.data ?? [] : []).filter((location) => location.status === "attivo"),
    destinations: destinations.data ?? [],
    habitual: habitual.data ?? [],
  };
}
