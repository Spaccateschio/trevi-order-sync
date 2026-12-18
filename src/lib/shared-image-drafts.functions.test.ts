import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, from, middleware, storage } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), middleware: {}, storage: { upload: vi.fn(), remove: vi.fn(), download: vi.fn(), createSignedUrls: vi.fn() } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: middleware }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { storage: { from: () => storage } } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ middleware: (guards: unknown[]) => {
 if (!guards.includes(middleware)) throw new Error("Missing authentication");
 const context = { supabase: { rpc, from }, userId: "user-1" };
 return { handler: (handler: (input: unknown) => unknown) => async () => handler({ context }), inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) => async ({ data }: { data: unknown }) => handler({ data: validate(data), context }) }) };
} }) }));
import { discardSharedImageDraft, listSharedImageDrafts, saveSharedImageDraft, updateSharedImageDraft } from "./shared-image-drafts.functions";
const draftId = "00000000-0000-4000-8000-000000000009";
const member = (isSuper: boolean) => ({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_super: isSuper }, error: null }) });
const table = (result: unknown) => { const query: Record<string, unknown> = {}; for (const key of ["select", "eq", "order", "limit"]) query[key] = vi.fn(() => query); query["maybeSingle"] = vi.fn().mockResolvedValue(result); query["then"] = (resolve: (value: unknown) => unknown) => resolve(result); return query; };

describe("bozze del caricamento multiplo", () => {
 beforeEach(() => { vi.resetAllMocks(); storage.remove.mockResolvedValue({ error: null }); });
 it("non legge bozze né file per chi non è super amministratore", async () => {
  from.mockReturnValueOnce(member(false));
  await expect(listSharedImageDrafts()).rejects.toThrow("super amministratore");
  expect(from).toHaveBeenCalledTimes(1);
  expect(storage.createSignedUrls).not.toHaveBeenCalled();
 });
 it("aggiorna la bozza solo con il comando del database e la sessione dell'utente, senza proprietario dal browser", async () => {
  rpc.mockResolvedValue({ data: draftId, error: null });
  await updateSharedImageDraft({ data: { id: draftId, name: "Sedano", tags: "sedano", sector: "Alimentari", category: "Frutta e verdura", subcategory: "Verdura", status: "confermata" } });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("manage_shared_image_draft", { _action: "aggiorna", _id: draftId, _name: "Sedano", _tags: "sedano", _sector: "Alimentari", _category: "Frutta e verdura", _subcategory: "Verdura", _status: "confermata" });
  expect(from).not.toHaveBeenCalled();
 });
 it("«Scarta» toglie solo la bozza e il suo file in bozze/, mai un'immagine di galleria", async () => {
  from.mockReturnValueOnce(member(true));
  rpc.mockResolvedValue({ data: "bozze/user-1/a.webp", error: null });
  await discardSharedImageDraft({ data: { id: draftId } });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("manage_shared_image_draft", { _action: "scarta", _id: draftId });
  expect(storage.remove).toHaveBeenCalledExactlyOnceWith(["bozze/user-1/a.webp"]);
 });
 it("non rimuove alcun file se il database rifiuta lo scarto", async () => {
  from.mockReturnValueOnce(member(true));
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Bozza non trovata" } });
  await expect(discardSharedImageDraft({ data: { id: draftId } })).rejects.toThrow("Bozza non trovata");
  expect(storage.remove).not.toHaveBeenCalled();
 });
 it("se il salvataggio in galleria fallisce, la bozza e il suo file restano", async () => {
  from.mockReturnValueOnce(member(true)).mockReturnValueOnce(table({ data: { name: "Sedano", tags: "", sector: "Alimentari", category: "Frutta e verdura", subcategory: "Verdura", image_path: "bozze/user-1/a.webp" }, error: null }));
  storage.download.mockResolvedValue({ data: null, error: { message: "missing" } });
  await expect(saveSharedImageDraft({ data: { id: draftId } })).rejects.toThrow("File della bozza non disponibile");
  expect(rpc).not.toHaveBeenCalled();
  expect(storage.remove).not.toHaveBeenCalled();
 });
 it("non porta in galleria una bozza incompleta", async () => {
  from.mockReturnValueOnce(member(true)).mockReturnValueOnce(table({ data: { name: " ", tags: "", sector: "", category: "", subcategory: "", image_path: "bozze/user-1/a.webp" }, error: null }));
  await expect(saveSharedImageDraft({ data: { id: draftId } })).rejects.toThrow("Completa");
  expect(storage.download).not.toHaveBeenCalled();
 });
});
