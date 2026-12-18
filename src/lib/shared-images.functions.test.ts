import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, from, middleware } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), middleware: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: middleware }));
vi.mock("@/integrations/supabase/client.server", () => { throw new Error("No privileged client allowed during product selection"); });
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ middleware: (guards: unknown[]) => {
 if (!guards.includes(middleware)) throw new Error("Missing authentication");
 return { handler: (handler: (input: unknown) => unknown) => async () => handler({ context: { supabase: { rpc, from }, userId: "session-user" } }), inputValidator: (validate: (input: unknown) => unknown) => ({ handler: (handler: (input: unknown) => unknown) => async ({ data }: { data: unknown }) => handler({ data: validate(data), context: { supabase: { rpc, from }, userId: "session-user" } }) }) };
} }) }));
import { addSharedImageCategory, archiveSharedImage, findSharedImageMatches, restoreSharedImagePhoto, selectProductLibraryImage, saveSharedImage } from "./shared-images.functions";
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
 it("compares a batch with the gallery read-only: same content and similar name are reported, nothing is written", async () => {
  const checksum = "a".repeat(64); const other = "b".repeat(64);
  const member = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_super: true }, error: null }) };
  const gallery = (rows: unknown[]) => { const query: Record<string, unknown> = {}; for (const key of ["select", "in", "is", "or", "order", "limit"]) query[key] = vi.fn(() => query); query["then"] = (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null }); return query; };
  from.mockReturnValueOnce(member).mockReturnValueOnce(gallery([{ name: "Sedano verde", checksum_sha256: checksum }])).mockReturnValueOnce(gallery([{ name: "Pere Abate" }, { name: "Sedano verde" }]));
  const result = await findSharedImageMatches({ data: { items: [{ id: "foto-1", checksum, name: "Costa" }, { id: "foto-2", checksum: other, name: "Pere Abate Extra" }] } });
  expect(result).toEqual({ matches: [{ id: "foto-1", same: "Sedano verde", archived: false, similar: null }, { id: "foto-2", same: null, archived: false, similar: "Pere Abate" }] });
  expect(rpc).not.toHaveBeenCalled();
 });
 it("keeps flagging a photo identical to an archived image, so it can be restored instead of uploaded again", async () => {
  const checksum = "c".repeat(64);
  const member = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_super: true }, error: null }) };
  const gallery = (rows: unknown[]) => { const query: Record<string, unknown> = {}; for (const key of ["select", "in", "is", "or", "order", "limit"]) query[key] = vi.fn(() => query); query["then"] = (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null }); return query; };
  const names = gallery([]);
  from.mockReturnValueOnce(member).mockReturnValueOnce(gallery([{ name: "Litchi", checksum_sha256: checksum, archived_at: "2026-12-01T10:00:00Z" }])).mockReturnValueOnce(names);
  const result = await findSharedImageMatches({ data: { items: [{ id: "foto-1", checksum, name: "Litchi" }] } });
  expect(result).toEqual({ matches: [{ id: "foto-1", same: "Litchi", archived: true, similar: null }] });
  // Il nome simile guarda solo le immagini ancora in galleria.
  expect(names["is"]).toHaveBeenCalledWith("archived_at", null);
 });
 it("archives and restores only through the database command, never by deleting", async () => {
  await archiveSharedImage({ data: { id: imageId, archive: true } });
  expect(rpc).toHaveBeenLastCalledWith("archive_shared_product_image", { _id: imageId, _archive: true });
  await archiveSharedImage({ data: { id: imageId, archive: false } });
  expect(rpc).toHaveBeenLastCalledWith("archive_shared_product_image", { _id: imageId, _archive: false });
  expect(from).not.toHaveBeenCalled();
 });
 it("reports a refused archive or photo restore instead of pretending it worked", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Operazione riservata al super amministratore" } });
  await expect(archiveSharedImage({ data: { id: imageId, archive: true } })).rejects.toThrow("super amministratore");
  rpc.mockResolvedValue({ data: null, error: { code: "23505", message: "duplicate key" } });
  await expect(restoreSharedImagePhoto({ data: { id: imageId } })).rejects.toThrow("Stessa foto");
 });
 it("refuses the gallery comparison to anyone who is not an active super admin", async () => {
  from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) });
  await expect(findSharedImageMatches({ data: { items: [{ id: "foto-1", checksum: "a".repeat(64), name: "Mela" }] } })).rejects.toThrow("super amministratore");
  expect(from).toHaveBeenCalledTimes(1);
 });
 it("rejects more than 20 files in one comparison", async () => {
  const items = Array.from({ length: 21 }, (_, index) => ({ id: `foto-${index}`, checksum: "a".repeat(64), name: "Mela" }));
  await expect(findSharedImageMatches({ data: { items } })).rejects.toThrow();
 });
});
