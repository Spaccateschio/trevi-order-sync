/**
 * Bilance vere: regole pure, usate dalla porta, dalle Impostazioni e dal popup della Preparazione.
 * Hub non si collega mai alla bilancia: un programma del magazzino invia il peso alla porta.
 */
import { z } from "zod";

export const SCALE_ENDPOINT_PATH = "/api/public/bilance/peso";
export const SCALE_RATE_PER_MINUTE = 180;
export const SCALE_FAIL_LIMIT = 10;
export const SCALE_FAIL_WINDOW_MINUTES = 10;
/** Oltre questa età il peso non è più «in diretta»: niente «Usa peso», bilancia «Non collegata». */
export const SCALE_FRESH_SECONDS = 12;
export const SCALE_MAX_KG = 9999.999;
export const SCALE_KEY_PATTERN = /^bil_[a-f0-9]{12}_[A-Za-z0-9]{40}$/;

export type ScaleStatus = "ok" | "sottocarico" | "sovraccarico" | "non_collegata";
export type ScaleReading = {
  status: ScaleStatus;
  weightKg: number | null;
  kind: "lordo" | "netto";
  stable: boolean;
  receivedAt: string;
  /** Età calcolata dal server: l'orologio del telefono non conta. */
  ageSeconds: number;
};

/** Chiave solo in «Authorization: Bearer». */
export function readScaleKey(headers: { get(name: string): string | null }) {
  const bearer = headers.get("authorization");
  if (!bearer || !/^bearer\s+/i.test(bearer)) return null;
  const key = bearer.replace(/^bearer\s+/i, "").trim();
  return SCALE_KEY_PATTERN.test(key) ? key : null;
}
/** Prefisso che identifica la chiave senza rivelarla (es. «bil_1a2b3c4d5e6f»). */
export function scaleKeyPrefix(key: string) {
  return key.slice(0, 16);
}

const bodySchema = z
  .object({
    stato: z.enum(["ok", "sottocarico", "sovraccarico", "non_collegata"]),
    peso_kg: z.number().finite().nullable(),
    tipo: z.enum(["lordo", "netto"]),
    stabile: z.boolean(),
  })
  .strict();
export type ScaleBody = { status: ScaleStatus; weightKg: number | null; kind: "lordo" | "netto"; stable: boolean };

/** Dati della porta: con «ok» il peso è obbligatorio (0–9999,999 kg); con gli altri stati viene ignorato. */
export function parseScaleBody(raw: unknown): { ok: true; value: ScaleBody } | { ok: false; message: string } {
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Dati non validi: servono stato, peso_kg, tipo e stabile, senza altri campi" };
  }
  const { stato, peso_kg, tipo, stabile } = parsed.data;
  if (stato === "ok" && (peso_kg === null || peso_kg < 0 || peso_kg > SCALE_MAX_KG)) {
    return { ok: false, message: "Con stato «ok» serve peso_kg tra 0 e 9999,999" };
  }
  return { ok: true, value: { status: stato, weightKg: stato === "ok" ? peso_kg : null, kind: tipo, stable: stabile } };
}

function normalize(raw: unknown): ScaleReading | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Partial<Record<keyof ScaleReading, unknown>>;
  const status = r.status;
  if (status !== "ok" && status !== "sottocarico" && status !== "sovraccarico" && status !== "non_collegata") return null;
  const weight = r.weightKg === null || r.weightKg === undefined ? null : Number(r.weightKg);
  const age = Number(r.ageSeconds);
  return {
    status,
    weightKg: weight !== null && Number.isFinite(weight) ? weight : null,
    kind: r.kind === "netto" ? "netto" : "lordo",
    stable: r.stable === true,
    receivedAt: typeof r.receivedAt === "string" ? r.receivedAt : "",
    ageSeconds: Number.isFinite(age) ? age : Number.POSITIVE_INFINITY,
  };
}
/** Lettura arrivata dal database: qualunque forma inattesa vale «nessuna lettura». */
export const scaleReadingFrom = normalize;

export type ScaleLive = {
  /** «Usa peso» acceso: fermo, maggiore di zero, stato ok, aggiornato da meno di 12 secondi. */
  usable: boolean;
  connected: boolean;
  /** Peso da mostrare in grande, null quando non c'è nulla di attendibile. */
  weightKg: number | null;
  /** «Fermo», «In movimento» oppure il motivo per cui non si può usare. */
  label: string;
};
/** Unica regola per popup e Impostazioni. Senza lettura, o con lettura vecchia, la bilancia è «non collegata»: mai un blocco. */
export function scaleLive(reading: ScaleReading | null): ScaleLive {
  if (!reading || reading.status === "non_collegata") {
    return { usable: false, connected: false, weightKg: null, label: "Bilancia non collegata" };
  }
  if (!(reading.ageSeconds < SCALE_FRESH_SECONDS)) {
    return { usable: false, connected: false, weightKg: reading.weightKg, label: "Peso non aggiornato" };
  }
  if (reading.status === "sovraccarico") return { usable: false, connected: true, weightKg: null, label: "Sovraccarico" };
  if (reading.status === "sottocarico") return { usable: false, connected: true, weightKg: null, label: "Sottocarico" };
  if (reading.weightKg === null) return { usable: false, connected: true, weightKg: null, label: "Bilancia non collegata" };
  if (!reading.stable) return { usable: false, connected: true, weightKg: reading.weightKg, label: "In movimento" };
  if (!(reading.weightKg > 0)) return { usable: false, connected: true, weightKg: reading.weightKg, label: "Peso a zero" };
  return { usable: true, connected: true, weightKg: reading.weightKg, label: "Fermo" };
}

/** Testo corto sul pulsante della bilancia nel popup: «Fermo», «In movimento», «Non collegata» oppure il motivo. */
export function scaleButtonState(live: ScaleLive) {
  if (live.label === "Bilancia non collegata") return "Non collegata";
  if (live.label === "Peso non aggiornato") return "Non aggiornato";
  return live.label;
}
/** Quanto si aspetta che una bilancia in movimento si fermi prima di rinunciare. */
export const SCALE_WAIT_MS = 5000;
/**
 * Un tocco sulla bilancia: prende il peso se si può usare; se è in movimento aspetta fino a 5 secondi;
 * in ogni altro caso dice il motivo e il numero non cambia.
 */
export function scaleTapOutcome(live: ScaleLive, waitedMs: number | null): { kind: "use" } | { kind: "wait" } | { kind: "refuse"; reason: string } {
  if (live.usable) return { kind: "use" };
  if (live.label === "In movimento") {
    return waitedMs === null || waitedMs < SCALE_WAIT_MS ? { kind: "wait" } : { kind: "refuse", reason: "Non si è fermata" };
  }
  return { kind: "refuse", reason: scaleButtonState(live) };
}
