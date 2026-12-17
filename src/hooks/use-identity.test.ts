import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { activeCompany, identityQueryKey, selectActiveCompany, type Identity } from "./use-identity";

const identity: Identity = {
  userId: "user", email: "test@example.test", profile: null, relations: [],
  memberships: ["first", "second", "third"].map((id) => ({
    companyId: id, companyName: id, memberId: `member-${id}`,
    roles: ["amministratore"], capabilities: { buys: true, sells: false },
  })),
};
afterEach(() => vi.unstubAllGlobals());
function setup() {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { setItem: (key: string, value: string) => storage.set(key, value) } });
  const client = new QueryClient();
  client.setQueryData(identityQueryKey, identity);
  return { client, storage };
}
describe("Cambio azienda immediato", () => {
  it("aggiorna i lettori già aperti senza ricaricare l'identità o navigare", () => {
    const { client, storage } = setup();
    const observer = new QueryObserver<Identity>(client, { queryKey: identityQueryKey, enabled: false });
    const unsubscribe = observer.subscribe(() => {});
    selectActiveCompany("user", "second", client);
    expect(activeCompany(observer.getCurrentResult().data)?.companyId).toBe("second");
    expect(storage.get("trevi-fruit-active-company:user")).toBe("second");
    expect(client.getQueryData<Identity>(identityQueryKey)?.memberships.map((item) => item.companyId)).toEqual(["second", "first", "third"]);
    unsubscribe(); client.clear();
  });
  it("consente cambi consecutivi conservando accessi, ruoli e relazioni", () => {
    const { client } = setup();
    selectActiveCompany("user", "second", client);
    selectActiveCompany("user", "third", client);
    selectActiveCompany("user", "first", client);
    const result = client.getQueryData<Identity>(identityQueryKey);
    expect(activeCompany(result)?.companyId).toBe("first");
    expect(result?.memberships).toHaveLength(3);
    expect(result?.memberships.find((item) => item.companyId === "second")).toEqual(identity.memberships[1]);
    expect(result?.relations).toBe(identity.relations);
    client.clear();
  });
  it("non aggiunge aziende estranee all'elenco autorizzato", () => {
    const { client } = setup();
    selectActiveCompany("user", "unknown", client);
    expect(client.getQueryData(identityQueryKey)).toBe(identity);
    client.clear();
  });
  it("non aggiorna l'identità di un'altra persona", () => {
    const { client } = setup();
    selectActiveCompany("other-user", "second", client);
    expect(client.getQueryData(identityQueryKey)).toBe(identity);
    client.clear();
  });
});