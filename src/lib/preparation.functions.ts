import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  preparationInput,
  preparationError,
  parsePreparationTake,
  withDaneaNumbers,
  withDeliveryState,
  type PreparationBundle,
} from "./preparation";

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
    return withDeliveryState(numbered, async (ids) => {
      const { data: rows } = await context.supabase.rpc("order_delivery_progress", { _order_ids: ids });
      return rows ?? [];
    });
  });

const orderInput = (input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input);

/** Presa atomica entrando nell'ordine: decide solo il database (auth.uid()), mai un membro inviato dal browser. */
export const takePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(orderInput)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("take_order_preparation", { _order_id: data.orderId });
    if (error) throw new Error(preparationError(error.message));
    return parsePreparationTake(result);
  });

/** Rilascio: solo chi ha preso l'ordine o un amministratore (controllo nel database). */
export const releasePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(orderInput)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("release_order_preparation", { _order_id: data.orderId });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });

export const savePreparation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => preparationInput.parse(input))
  .handler(async ({ data, context }) => {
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
    });
    if (error) throw new Error(preparationError(error.message));
    return { ok: true };
  });
