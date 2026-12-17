import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_RECORD_PAGE_SIZE, adminActionLabel, adminCompanyIds, adminRecordsPage, parseAdminRecordCursor, type AdminScopeRecord, type AdminRecordsPage } from "@/lib/admin-scope-records";
import { MAX_PERIOD_DAYS } from "@/lib/admin-companies-summary";

/** All queries run as the caller, with RLS; company IDs are narrowed to active admin memberships. */
export const getAdminScopeRecords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    kind: z.enum(["liste", "attivita"]),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    companyId: z.string().uuid().optional(),
    cursor: z.string().refine((value) => parseAdminRecordCursor(value) !== null).optional(),
  }).strict().parse(input))
  .handler(async ({ data, context }): Promise<AdminRecordsPage> => {
    const days = (Date.parse(`${data.to}T00:00:00Z`) - Date.parse(`${data.from}T00:00:00Z`)) / 86_400_000;
    if (!(days >= 0) || days > MAX_PERIOD_DAYS) throw new Error("Periodo non valido");
    const { data: memberships, error: membershipError } = await context.supabase.from("company_members")
      .select("company_id, companies(legal_name), company_member_roles(role)")
      .eq("user_id", context.userId).eq("status", "attivo");
    if (membershipError) throw new Error("Non riesco a verificare le aziende autorizzate");
    const members = (memberships ?? []).map((row) => ({ companyId: row.company_id, roles: row.company_member_roles.map((role) => role.role), name: row.companies?.legal_name ?? "Azienda" }));
    const ids = adminCompanyIds(members, data.companyId);
    if (!ids.length) return { rows: [], next: null };
    const names = new Map(members.map((row) => [row.companyId, row.name]));
    // Rome local midnight, including DST, without relying on the worker timezone.
    const { from, to } = await import("@/lib/admin-scope-records.server").then((module) => module.adminPeriodInstants(data.from, data.to));
    const cursor = parseAdminRecordCursor(data.cursor);
    const sources = data.kind === "liste" ? ["shopping_lists", "inventory_sessions"] as const : ["audit_events", "company_collaboration_events"] as const;
    const rows: AdminScopeRecord[] = [];
    for (const source of sources) {
      let query = context.supabase.from(source)
        .select(source === "shopping_lists" ? "id, company_id, created_at, name, status, number, confirmed_at, closed_at" : source === "inventory_sessions" ? "id, company_id, created_at, name, status, finished_at" : "id, company_id, created_at, action, actor_user_id")
        .in("company_id", ids).gte("created_at", from).lt("created_at", to)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(ADMIN_RECORD_PAGE_SIZE + 1);
      if (cursor) query = query.or(`created_at.lt.${cursor.date},and(created_at.eq.${cursor.date},id.lt.${cursor.id})`);
      const result = await query;
      if (result.error) throw new Error("Non riesco a leggere le registrazioni. Riprova.");
      // Only the explicitly selected public fields become DTOs; no audit detail or snapshots leave the server.
      for (const raw of result.data ?? []) {
        const row = raw as unknown as Record<string, unknown>;
        const id = row["id"], companyId = row["company_id"], date = row["created_at"];
        if (typeof id !== "string" || typeof companyId !== "string" || typeof date !== "string") continue;
        const action = typeof row["action"] === "string" ? row["action"] : null;
        const number = typeof row["number"] === "string" ? row["number"] : null;
        const name = typeof row["name"] === "string" ? row["name"] : null;
        rows.push({ id, source, companyId, companyName: names.get(companyId) ?? "Azienda", date,
          title: action ? adminActionLabel(action) : [source === "shopping_lists" ? "Lista" : "Inventario", number, name].filter(Boolean).join(" · "),
          status: typeof row["status"] === "string" ? row["status"] : null,
          actor: typeof row["actor_user_id"] === "string" ? row["actor_user_id"] : null,
          note: action && adminActionLabel(action) === "Azione registrata" ? action : null,
        });
      }
    }
    const page = adminRecordsPage(rows);
    if (data.kind === "attivita") {
      const actors = [...new Set(page.rows.flatMap((row) => row.actor ? [row.actor] : []))];
      const profiles = actors.length ? await context.supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", actors) : null;
      if (profiles?.error) throw new Error("Non riesco a leggere i nomi dei collaboratori. Riprova.");
      const actorNames = new Map((profiles?.data ?? []).map((row) => [row.user_id, [row.first_name, row.last_name].filter(Boolean).join(" ")]));
      page.rows = page.rows.map((row) => ({ ...row, actor: row.actor ? actorNames.get(row.actor) || "Utente non disponibile" : "Autore non registrato" }));
    }
    return page;
  });