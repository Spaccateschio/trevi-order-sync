import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanSuggestion, taxonomyLines, type ImageSuggestion } from "@/lib/shared-image-suggest";
import { recognizeSharedImage } from "@/lib/shared-image-suggest.server";

/**
 * Proposta di nome, categorie e tag dalla foto: solo per il super amministratore attivo (stesso controllo del salvataggio),
 * così nessun altro utente può consumare il riconoscimento. Non scrive nulla: un errore restituisce «nessuna proposta».
 */
export const suggestSharedImageDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ imageBase64: z.string().min(1).max(2800000).regex(/^[A-Za-z0-9+/=]+$/) }).parse(value))
  .handler(async ({ data, context }): Promise<{ suggestion: ImageSuggestion | null }> => {
    const { data: member, error: memberError } = await context.supabase.from("platform_team_members").select("is_super").eq("user_id", context.userId).eq("status", "attivo").maybeSingle();
    if (memberError || member?.is_super !== true) throw new Error("Operazione riservata al super amministratore");
    const { data: rows, error } = await context.supabase.from("shared_image_categories").select("id,name,parent_id").order("name").order("id").limit(1000);
    if (error) throw new Error(error.message);
    const taxonomy = taxonomyLines((rows ?? []).map((row) => ({ id: row.id, name: row.name, parentId: row.parent_id })));
    try {
      return { suggestion: cleanSuggestion(await recognizeSharedImage(data.imageBase64, taxonomy)) };
    } catch (failure) {
      console.error("Riconoscimento immagine galleria non riuscito", failure instanceof Error ? failure.name : "errore");
      return { suggestion: null };
    }
  });
