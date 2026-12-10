import type { LibraryEntry, StoredFile } from "@/lib/image-library";
import melaGolden from "@/assets/image-library/mela-golden.webp.asset.json";
import melaRossa from "@/assets/image-library/mela-rossa.webp.asset.json";
import arancia from "@/assets/image-library/arancia.webp.asset.json";
import fragole from "@/assets/image-library/fragole.webp.asset.json";
import pomodoro from "@/assets/image-library/pomodoro.webp.asset.json";
import zucchina from "@/assets/image-library/zucchina.webp.asset.json";
import insalata from "@/assets/image-library/insalata.webp.asset.json";
import patate from "@/assets/image-library/patate.webp.asset.json";
import basilico from "@/assets/image-library/basilico.webp.asset.json";
import rosmarino from "@/assets/image-library/rosmarino.webp.asset.json";
import noci from "@/assets/image-library/noci.webp.asset.json";
import cassetta from "@/assets/image-library/cassetta.webp.asset.json";
import pesca from "@/assets/image-library/pesca.webp.asset.json";
import mandorle from "@/assets/image-library/mandorle.webp.asset.json";
import fotoPropriaFragole from "@/assets/image-library/foto-propria-fragole.webp.asset.json";
import pasta from "@/assets/image-library/pasta.webp.asset.json";
import riso from "@/assets/image-library/riso.webp.asset.json";
import olio from "@/assets/image-library/olio.webp.asset.json";
import acqua from "@/assets/image-library/acqua.webp.asset.json";
import succoArancia from "@/assets/image-library/succo-arancia.webp.asset.json";
import latte from "@/assets/image-library/latte.webp.asset.json";
import mozzarella from "@/assets/image-library/mozzarella.webp.asset.json";
import yogurt from "@/assets/image-library/yogurt.webp.asset.json";

/** Immagini di esempio create per questa anteprima (nessun diritto di terzi), già 512×512 WEBP. */
const IMG: Record<string, string> = {
  "mela-golden": melaGolden.url,
  "mela-rossa": melaRossa.url,
  "arancia": arancia.url,
  "fragole": fragole.url,
  "pomodoro": pomodoro.url,
  "zucchina": zucchina.url,
  "insalata": insalata.url,
  "patate": patate.url,
  "basilico": basilico.url,
  "rosmarino": rosmarino.url,
  "noci": noci.url,
  "cassetta": cassetta.url,
  "pesca": pesca.url,
  "mandorle": mandorle.url,
  "foto-propria-fragole": fotoPropriaFragole.url,
  "pasta": pasta.url,
  "riso": riso.url,
  "olio": olio.url,
  "acqua": acqua.url,
  "succo-arancia": succoArancia.url,
  "latte": latte.url,
  "mozzarella": mozzarella.url,
  "yogurt": yogurt.url,
};
export const DEMO_OWN_PHOTO_URL = IMG["foto-propria-fragole"] ?? null;

/** Dati finti dell'anteprima «Libreria immagini»: nessuna azienda, prodotto o file vero. */
export const DEMO_CATEGORIES = ["Frutta", "Verdura", "Erbe aromatiche", "Frutta secca", "Dispensa", "Bevande", "Latticini", "Altro"] as const;

/** Immagine finta: immagine di esempio oppure file scelto nella pagina (url); tone è solo il colore di fondo di riserva. */
export type DemoLibraryImage = LibraryEntry & { tone: number; url: string | null; byteSize: number };

const entry = (id: string, name: string, category: string, keywords: string[], tone: number): DemoLibraryImage =>
  ({ id, name, category, keywords, tone, url: IMG[id] ?? null, checksum: `demo-${id}`, byteSize: 38_000 + tone * 2_500 });

export const DEMO_LIBRARY: DemoLibraryImage[] = [
  entry("mela-golden", "Mela Golden", "Frutta", ["mele", "gialla"], 1),
  entry("mela-rossa", "Mela rossa", "Frutta", ["mele", "stark"], 5),
  entry("arancia", "Arancia", "Frutta", ["arance", "agrumi"], 1),
  entry("fragole", "Fragole", "Frutta", ["fragola", "cestino"], 5),
  entry("pomodoro", "Pomodoro ramato", "Verdura", ["pomodori", "grappolo"], 5),
  entry("zucchina", "Zucchina", "Verdura", ["zucchine", "verde"], 0),
  entry("insalata", "Insalata gentile", "Verdura", ["lattuga", "cespo"], 0),
  entry("patate", "Patate", "Verdura", ["patata", "gialle"], 4),
  entry("basilico", "Basilico", "Erbe aromatiche", ["mazzetto", "vaso"], 0),
  entry("rosmarino", "Rosmarino", "Erbe aromatiche", ["mazzetto"], 2),
  entry("noci", "Noci", "Frutta secca", ["guscio"], 4),
  entry("cassetta", "Cassetta mista", "Altro", ["cassetta", "misto"], 3),
  entry("pasta", "Pasta penne", "Dispensa", ["pasta", "penne", "secca"], 1),
  entry("riso", "Riso Arborio", "Dispensa", ["riso", "risotti", "cereali"], 4),
  entry("olio", "Olio extravergine", "Dispensa", ["olio", "oliva", "condimento"], 0),
  entry("acqua", "Acqua naturale", "Bevande", ["acqua", "minerale", "bottiglia"], 2),
  entry("succo-arancia", "Succo d’arancia", "Bevande", ["succo", "arance", "spremuta"], 1),
  entry("latte", "Latte intero", "Latticini", ["latte", "fresco"], 4),
  entry("mozzarella", "Mozzarella", "Latticini", ["mozzarella", "formaggio", "fresco"], 0),
  entry("yogurt", "Yogurt bianco", "Latticini", ["yogurt", "bianco"], 3),
];

export type DemoLink = { productId: string; product: string; company: string; libraryImageId: string };
export const DEMO_LINKS: DemoLink[] = [
  { productId: "l1", product: "MELE GOLDEN 70/75", company: "Ortofrutta Belvedere (esempio)", libraryImageId: "mela-golden" },
  { productId: "l2", product: "Mela golden bio", company: "Trattoria Il Portico (esempio)", libraryImageId: "mela-golden" },
  { productId: "l3", product: "GOLDEN CASSA 18 KG", company: "Bar Centrale (esempio)", libraryImageId: "mela-golden" },
  { productId: "l4", product: "POMODORO RAMATO", company: "Ortofrutta Belvedere (esempio)", libraryImageId: "pomodoro" },
  { productId: "l5", product: "Pomodori a grappolo", company: "Trattoria Il Portico (esempio)", libraryImageId: "pomodoro" },
  { productId: "l6", product: "BASILICO MAZZI", company: "Bar Centrale (esempio)", libraryImageId: "basilico" },
];

export type DemoProposal = {
  id: string; name: string; category: string; keywords: string[]; tone: number; url: string | null; checksum: string; byteSize: number;
  company: string; proposedBy: string; status: "in_attesa" | "approvata" | "rifiutata"; reason: string | null;
};
export const DEMO_PROPOSALS: DemoProposal[] = [
  { id: "pr1", name: "Pesca gialla", category: "Frutta", keywords: ["pesche"], tone: 1, url: IMG["pesca"] ?? null, checksum: "demo-pesca", byteSize: 41_000, company: "Ortofrutta Belvedere (esempio)", proposedBy: "Amministratore (esempio)", status: "in_attesa", reason: null },
  { id: "pr2", name: "Zucchine verdi", category: "Verdura", keywords: ["zucchine"], tone: 0, url: IMG["zucchina"] ?? null, checksum: "demo-zucchina", byteSize: 38_000, company: "Trattoria Il Portico (esempio)", proposedBy: "Amministratore (esempio)", status: "in_attesa", reason: null },
  { id: "pr3", name: "Mandorle sgusciate", category: "Frutta secca", keywords: ["mandorla"], tone: 4, url: IMG["mandorle"] ?? null, checksum: "demo-mandorle", byteSize: 44_500, company: "Bar Centrale (esempio)", proposedBy: "Amministratore (esempio)", status: "in_attesa", reason: null },
];

/** File finti «già presenti nei prodotti»: stessa impronta = stesso file caricato su prodotti diversi. */
export type DemoImportFile = StoredFile & { product: string; tone: number; url: string | null };
const IMPORT_IMAGE: Record<string, string> = { "imp-mela": "mela-golden", "imp-arancia": "arancia", "imp-pomodoro": "pomodoro", "imp-zucchina": "zucchina", "imp-insalata": "insalata", "imp-patate": "patate", "imp-basilico": "basilico", "imp-fragole": "fragole", "imp-noci": "noci" };
const file = (id: string, product: string, checksum: string, byteSize: number, tone: number): DemoImportFile => ({ id, product, checksum, byteSize, tone, url: IMG[IMPORT_IMAGE[checksum] ?? ""] ?? null });
export const DEMO_IMPORT_FILES: DemoImportFile[] = [
  file("f01", "MELE GOLDEN 70/75", "imp-mela", 312_000, 1),
  file("f02", "MELE GOLDEN 80/85", "imp-mela", 312_000, 1),
  file("f03", "MELE GOLDEN BIO", "imp-mela", 312_000, 1),
  file("f04", "ARANCE TAROCCO", "imp-arancia", 287_000, 1),
  file("f05", "ARANCE DA SPREMUTA", "imp-arancia", 287_000, 1),
  file("f06", "POMODORO RAMATO", "imp-pomodoro", 334_000, 5),
  file("f07", "POMODORO RAMATO CASSA", "imp-pomodoro", 334_000, 5),
  file("f08", "ZUCCHINE", "imp-zucchina", 256_000, 0),
  file("f09", "INSALATA GENTILE", "imp-insalata", 301_000, 0),
  file("f10", "PATATE GIALLE 10 KG", "imp-patate", 298_000, 4),
  file("f11", "PATATE GIALLE 25 KG", "imp-patate", 298_000, 4),
  file("f12", "BASILICO MAZZI", "imp-basilico", 221_000, 0),
  file("f13", "FRAGOLE CESTINO", "imp-fragole", 342_000, 5),
  file("f14", "NOCI IN GUSCIO", "imp-noci", 276_000, 4),
];

export type DemoCompanyProduct = { id: string; code: string; name: string; ownPhotoTone: number | null; libraryImageId: string | null };
export const DEMO_COMPANY_PRODUCTS: DemoCompanyProduct[] = [
  { id: "cp1", code: "00-014", name: "ZUCCHINE CHIARE", ownPhotoTone: null, libraryImageId: null },
  { id: "cp2", code: "00-027", name: "FRAGOLE CESTINO 250 G", ownPhotoTone: 3, libraryImageId: null },
  { id: "cp3", code: "00-031", name: "MELE GOLDEN", ownPhotoTone: null, libraryImageId: "mela-golden" },
  { id: "cp4", code: "00-044", name: "PASTA PENNE 5 KG", ownPhotoTone: null, libraryImageId: null },
  { id: "cp5", code: "00-052", name: "MOZZARELLA 125 G", ownPhotoTone: null, libraryImageId: null },
  { id: "cp6", code: "00-063", name: "ACQUA NATURALE 1,5 L", ownPhotoTone: null, libraryImageId: null },
];
