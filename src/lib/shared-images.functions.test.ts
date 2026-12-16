import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, from, middleware } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), middleware: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: middleware }));
vi.mock("@/integrations/supabase/client.server", () => { throw new Error("No privileged client allowed during product selection"); });
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ middleware: (guards: unknown[]) => {
 if (!guards.includes(middleware)) throw new Error("Missing authentication");
 return { handler: (handler: (input: unknown) => unknown) => async () => handler({ context: { supabase: { rpc, from }, userId: "session-user" } }), inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) => async ({ data }: { data: unknown }) => handler({ data: validate(data), context: { supabase: { rpc, from }, userId: "session-user" } }) }) };
} }) }));
import { addSharedImageCategory, selectProductLibraryImage, saveSharedImage } from "./shared-images.functions";
const productId = "00000000-0000-4000-8000-000000000001";
const imageId = "00000000-0000-4000-8000-000000000002";
describe("Shared gallery permissions and reference-only selection", () => {
 beforeEach(() => { vi.resetAllMocks(); rpc.mockResolvedValue({ data: null, error: null }); });
 it("links only the shared image ID with the user's session, without uploading a copy or sending a company", async () => {
  await selectProductLibraryImage({ data: { productId, imageId, prefer: true } });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("select_product_library_image", { _product_id: productId, _image_id: imageId, _prefer: true });
  expect(from).not.toHaveBeenCalled();
 });
 it("can return to the own photo without deleting any file", async () => {
  await selectProductLibraryImage({ data: { productId, imageId: null, prefer: true } });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("select_product_library_image", { _product_id: productId, _image_id: null, _prefer: true });
 });
 it("never retries a denied selection with a privileged client", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "Operazione riservata agli amministratori dell’azienda" } });
  await expect(selectProductLibraryImage({ data: { productId, imageId, prefer: true } })).rejects.toThrow("amministratori");
  expect(rpc).toHaveBeenCalledTimes(1);
 });
 it("adds a list entry only through the database command, which decides who may add it", async () => {
  rpc.mockResolvedValue({ data: imageId, error: null });
  await addSharedImageCategory({ data: { name: " Ferramenta ", parentId: null } });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("manage_shared_image_category", { _name: "Ferramenta", _parent_id: null });
  expect(from).not.toHaveBeenCalled();
 });
 it("reports a refused list entry instead of pretending it was added", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Operazione riservata al super amministratore" } });
  await expect(addSharedImageCategory({ data: { name: "Carne", parentId: productId } })).rejects.toThrow("super amministratore");
 });
 it("blocks library uploads before importing a privileged client when the caller is not super admin", async () => {
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_super: false }, error: null }) };
  from.mockReturnValue(query);
  await expect(saveSharedImage({ data: { id: null, name: "Mela", sector: "Alimentari", category: "Frutta e verdura", subcategory: "Frutta", keywords: [], imageBase64: "x" } })).rejects.toThrow("super amministratore");
  expect(rpc).not.toHaveBeenCalled();
 });
});
