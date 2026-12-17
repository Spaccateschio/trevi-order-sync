import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { refreshProductImageQueries } from "./product-image-cache";

describe("Aggiornamento immagine prodotto", () => {
  it("invalida insieme foto grande, miniature e prodotto, senza toccare gli ordini", async () => {
    const client = new QueryClient();
    const detail = ["product-image-url", "prodotto-1", null];
    const thumbnails = ["product-grid-image-urls", ["prodotto-1"]];
    const products = ["prodotti", "azienda-1"];
    const orders = ["ordini", "azienda-1"];
    for (const key of [detail, thumbnails, products, orders]) client.setQueryData(key, { ok: true });

    await refreshProductImageQueries(client, "prodotto-1");

    for (const key of [detail, thumbnails, products]) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(orders)?.isInvalidated).toBe(false);
    client.clear();
  });
});
