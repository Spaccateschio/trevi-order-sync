import { streamResponse } from "@lovable.dev/ai-gateway";

/** Riconosce il soggetto della foto e restituisce il testo JSON della proposta; l'elenco delle categorie arriva già autorizzato dal chiamante. */
export async function recognizeSharedImage(imageBase64: string, taxonomy: readonly string[]): Promise<string> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    reasoning: { effort: "low" },
    instructions: [
      "Sei l'assistente di una galleria di immagini di prodotti per aziende italiane (alimentari e altri settori).",
      "Guarda la foto e proponi, in italiano: il nome breve del prodotto (massimo 60 caratteri, iniziale maiuscola, senza marca), settore, categoria e sottocategoria, e da 3 a 8 tag di ricerca in minuscolo (sinonimi, varietà, usi).",
      "Settore, categoria e sottocategoria vanno scelti SOLO dall'elenco fornito, copiando i nomi esattamente. Se nessuna voce è adatta lascia il campo vuoto (stringa vuota); la sottocategoria è facoltativa.",
      "Se il soggetto non è riconoscibile, lascia vuoti tutti i campi.",
    ].join(" "),
    input: [{ role: "user", content: [
      { type: "input_text", text: `Elenco disponibile (Settore > Categoria > Sottocategoria):\n${taxonomy.join("\n") || "(vuoto)"}` },
      { type: "input_image", image_url: `data:image/webp;base64,${imageBase64}`, detail: "low" },
    ] }],
    text: { format: { type: "json_schema", name: "proposta_immagine", strict: true, schema: {
      type: "object", additionalProperties: false, required: ["name", "sector", "category", "subcategory", "tags"],
      properties: { name: { type: "string" }, sector: { type: "string" }, category: { type: "string" }, subcategory: { type: "string" }, tags: { type: "array", items: { type: "string" } } },
    } } },
  });
  let text = "";
  for await (const event of stream) if (event.type === "response.output_text.delta") text += event.delta;
  return text;
}
