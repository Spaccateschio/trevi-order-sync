import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  preparationDeliveryInput,
  type PreparationDestination,
  type PreparationDeliveryAddress,
  type PreparationEvent,
  preparationInput,
  preparationCloseInput,
  preparationAddedLineInput,
  type PreparationCatalogItem,
  preparationError,
  parsePreparationTake,
  withDaneaNumbers,
  withDeliveryState,
  withPreparationWeighing,
  withPreparationOrigins,
  withDaneaState,
  preparationOriginInput,
  type PreparationBundle,
} from "./preparation";
import { exportDaneaFile, previewDaneaFile } from "./danea-manual-export.server";

export const getPreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ memberId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: bundle, error } = await context.supabase.rpc("preparation_bundle", {
      _member_id: data.memberId,
    });
    if (error) throw new Error(preparationError(error.message));
    if (!bundle || typeof bundle !== "object" || Array.isArray(bundle))
      throw new Error("Preparazione non disponibile.");
    // Numero Danea: sola lettura con la sessione dell'utente (RLS del fornitore).
    const numbered = await withDaneaNumbers(bundle as unknown as PreparationBundle, async (ids) => {
      const { data: rows } = await context.supabase
        .from("purchase_orders")
        .select("id, danea_number")
        .in("id", ids);
      return rows ?? [];
    });
    // Consegna: letta dal DDT collegato con la sessione dell'utente (stessa lettura della barra dell'ordine).
    const delivered = await withDeliveryState(numbered, async (ids) => {
      const { data: rows } = await context.supabase.rpc("order_delivery_progress", {
        _order_ids: ids,
      });
      return rows ?? [];
    });
    // Tare, bilance, tramogge e pesate: sola lettura; se fallisce la Preparazione resta utilizzabile.
    const { data: weighing } = await context.supabase.rpc("preparation_weighing_bundle", {
      _member_id: data.memberId,
    });
    // Lotti e fornitori («Da dove viene»): sola lettura, mai un blocco.
    const { data: origins } = await context.supabase.rpc("preparation_lot_bundle", {
      _member_id: data.memberId,
    });
    // «Scaricato in Danea» / «Da riscaricare»: sola lettura, mai un blocco.
    const { data: danea } = await context.supabase.rpc("preparation_danea_state", {
      _member_id: data.memberId,
    });
    const { data: actions, error: actionsError } = await context.supabase.rpc("preparation_order_actions_bundle", { _member_id: data.memberId });
    if (actionsError) throw new Error("Consegne e storico non disponibili. Riprova.");
    type OrderActions = { id: string; address: string | null; addressKind: "destinazione" | "solo_ordine" | null; deliveryOverride: PreparationDeliveryAddress | null; canManage: boolean; changes: { id: string; action: string; actor_user_id: string; actor: string; created_at: string; before_data: PreparationEvent["before"]; after_data: PreparationEvent["after"] }[] };
    const actionRows = new Map(((actions ?? []) as unknown as OrderActions[]).map((row) => [row.id, row]));
    const managed = { ...delivered, orders: delivered.orders.map((order) => {
      const row = actionRows.get(order.id);
      if (!row) return { ...order, canManage: false };
      return { ...order, address: row.address, addressKind: row.addressKind, deliveryOverride: row.deliveryOverride, canManage: row.canManage, events: [...order.events, ...row.changes.map((e) => ({ id: e.id, itemId: null, action: e.action, actorUserId: e.actor_user_id, actor: e.actor, assignedMemberId: null, before: e.before_data, after: e.after_data, at: e.created_at }))].sort((a,b) => b.at.localeCompare(a.at)) };
    }) };
    return withDaneaState(
      withPreparationOrigins(withPreparationWeighing(managed, weighing), origins),
      danea,
    );
  });

const daneaFileInput = (input: unknown) =>
  z.object({ orderIds: z.array(z.string().uuid()).min(1).max(200) }).parse(input);

/** Riepilogo prima di «Esporta file Danea»: nessuna scrittura, nessun prezzo verso il browser. */
export const getDaneaFilePreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(daneaFileInput)
  .handler(async ({ data, context }) => ({
    rows: await previewDaneaFile(context.supabase, data.orderIds),
  }));

/** Genera il file .DefXml degli ordini scelti e registra lo scarico: azienda e permessi decisi dal database. */
export const createDaneaFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(daneaFileInput)
  .handler(async ({ data, context }) => exportDaneaFile(context.supabase, data.orderIds));

/** Azioni che scrivono una quantità pesata: solo dopo queste si propone il lotto più vecchio. */
const PROPOSE_ACTIONS = ["confirm", "correct", "add", "finish", "resume", "replace"];
const orderInput = (input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input);

/** Presa atomica entrando nell'ordine: decide solo il database (auth.uid()), mai un membro inviato dal browser. */
export const takePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(orderInput)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("take_order_preparation", {
      _order_id: data.orderId,
    });
    if (error) throw new Error(preparationError(error.message));
    return parsePreparationTake(result);
  });

/** Rilascio: solo chi ha preso l'ordine o un amministratore (controllo nel database). */
export const releasePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(orderInput)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("release_order_preparation", {
      _order_id: data.orderId,
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

export const savePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationInput.parse(input))
  .handler(async ({ data, context }) => {
    // Righe: stessa funzione di sempre, avvolta per registrare lordo, tara e provenienza nella stessa operazione.
    if (data.itemId) {
      const { error } = await context.supabase.rpc("save_preparation_line_weighed", {
        _order_id: data.orderId,
        _action: data.action,
        _source_signature: data.sourceSignature,
        _version: data.version,
        _item_id: data.itemId,
        _line_version: data.lineVersion as number,
        _added: false,
        _quantity: data.quantity as number,
        _weight_kg: data.weightKg as number,
        _unit_code: data.unitCode as string,
        _preparer_note: data.preparerNote as string,
        _notify_customer: data.notifyCustomer,
      _gross_kg: data.grossKg as number,
      _tare_kg: data.tareKg as number,
      _containers: data.containers as number,
      _tare_id: data.tareId as string,
      _source_kind: data.sourceKind as string,
      _source_id: data.sourceId as string,
      _source_edited: data.sourceEdited as boolean,
      });
      if (error) throw new Error(preparationError(error.message));
      // Lotto più vecchio registrato come «proposto» se nessuno ha scelto: un errore qui non ferma mai la pesata.
      if (PROPOSE_ACTIONS.includes(data.action))
        await context.supabase.rpc("propose_preparation_line_lot", {
          _order_id: data.orderId,
          _line_id: data.itemId,
          _added: false,
        });
      return { ok: true };
    }
    const { error } = await context.supabase.rpc("manage_order_preparation", {
      _order_id: data.orderId,
      _action: data.action,
      _source_signature: data.sourceSignature,
      _version: data.version,
      _item_id: data.itemId as string,
      _line_version: data.lineVersion as number,
      _assigned_member_id: data.assignedMemberId as string,
      _quantity: data.quantity as number,
      _weight_kg: data.weightKg as number,
      _unit_code: data.unitCode as string,
      _preparer_note: data.preparerNote as string,
      _notify_customer: data.notifyCustomer,
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

/** «Chiudi e avvisa»: chiusura e un solo avviso riepilogativo nella stessa operazione del database. */
export const closePreparationWithNotice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationCloseInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("close_order_preparation_notify", {
      _order_id: data.orderId,
      _source_signature: data.sourceSignature,
      _version: data.version,
      _notices: data.notices,
      _message: data.message,
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

/** Articoli aggiunti dal fornitore: salvati a parte, mai nelle righe ordinate dal cliente. */
export const saveAddedPreparationLine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationAddedLineInput.parse(input))
  .handler(async ({ data, context }) => {
    if (data.lineId && data.action !== "create" && data.action !== "remove") {
      const { error } = await context.supabase.rpc("save_preparation_line_weighed", {
        _order_id: data.orderId,
        _action: data.action,
        _source_signature: data.sourceSignature,
        _version: 0,
        _item_id: data.lineId,
        _line_version: data.lineVersion as number,
        _added: true,
        _quantity: data.quantity as number,
        _weight_kg: data.weightKg as number,
        _unit_code: data.unitCode as string,
        _preparer_note: data.preparerNote as string,
        _notify_customer: data.notifyCustomer,
      _gross_kg: data.grossKg as number,
      _tare_kg: data.tareKg as number,
      _containers: data.containers as number,
      _tare_id: data.tareId as string,
      _source_kind: data.sourceKind as string,
      _source_id: data.sourceId as string,
      _source_edited: data.sourceEdited as boolean,
      });
      if (error) throw new Error(preparationError(error.message));
      // Lotto più vecchio registrato come «proposto» se nessuno ha scelto: un errore qui non ferma mai la pesata.
      if (PROPOSE_ACTIONS.includes(data.action))
        await context.supabase.rpc("propose_preparation_line_lot", {
          _order_id: data.orderId,
          _line_id: data.lineId,
          _added: true,
        });
      return { ok: true };
    }
    const { error } = await context.supabase.rpc("manage_preparation_added_line", {
      _order_id: data.orderId,
      _action: data.action,
      _source_signature: data.sourceSignature,
      _line_id: data.lineId as string,
      _line_version: data.lineVersion as number,
      _product_id: data.productId as string,
      _quantity: data.quantity as number,
      _weight_kg: data.weightKg as number,
      _unit_code: data.unitCode as string,
      _preparer_note: data.preparerNote as string,
      _notify_customer: data.notifyCustomer,
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

/** Ricerca nel catalogo del fornitore dell'ordine: l'azienda la ricava il database dall'ordine e dall'utente. */
export const searchPreparationCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ orderId: z.string().uuid(), query: z.string().max(80) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("preparation_catalog_search", {
      _order_id: data.orderId,
      _query: data.query,
    });
    if (error) throw new Error(preparationError(error.message));
    return (Array.isArray(rows) ? rows : []) as unknown as PreparationCatalogItem[];
  });

/** «Salva con un nome» dal popup: l'azienda la ricava il database dall'ordine. */
export const savePreparationTare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        name: z.string().trim().min(1).max(30),
        weightKg: z.number().finite().positive().max(999),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("save_preparation_tare", {
      _order_id: data.orderId,
      _name: data.name,
      _weight_kg: data.weightKg,
    });
    if (error) throw new Error(preparationError(error.message));
    return { id: String(id) };
  });

/** Tara abituale del prodotto: il database accetta solo l'amministratore dell'azienda. */
export const setPreparationProductTare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
        productId: z.string().uuid(),
        tareId: z.string().uuid().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_product_preparation_tare", {
      _company_id: data.companyId,
      _product_id: data.productId,
      _tare_id: data.tareId as string,
    });
    if (error) throw new Error("Tara abituale non salvata: serve l'amministratore dell'azienda.");
    return { ok: true };
  });

/** «Da dove viene»: provenienza scelta a mano. Solo tracciabilità: nessun movimento di magazzino. */
export const savePreparationOrigin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationOriginInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("save_preparation_line_lots", {
      _order_id: data.orderId,
      _line_id: data.lineId,
      _added: data.added,
      _lots: data.lots,
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

/** Seller-side delivery changes: caller's session, company and validity decided in DB. */
export const updatePreparationDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationDeliveryInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("supplier_update_order_delivery", { _order_id: data.orderId, _date: data.date as string, _time_from: data.timeFrom as string, _time_to: data.timeTo as string, _address: data.address });
    if (error) throw new Error(error.message);
    return result as unknown as { changed: boolean; redownload?: boolean };
  });
export const getPreparationDestinations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(orderInput)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("preparation_order_destinations", { _order_id: data.orderId });
    if (error) throw new Error(error.message);
    return (rows ?? []) as unknown as PreparationDestination[];
  });
/** Reuse the exact Ordini clienti cancellation RPC; no alternate cancellation writer. */
export const cancelPreparationOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), reason: z.string().trim().min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: guardError } = await context.supabase.rpc("_preparation_can_manage_delivery", { _order_id: data.orderId });
    if (guardError || !allowed) throw new Error("Ordine già in consegna o non annullabile.");
    const { data: exportedAt, error } = await context.supabase.rpc("supplier_cancel_order", { _order_id: data.orderId, _reason: data.reason });
    if (error) throw new Error(error.message);
    return { exportedAt };
  });
