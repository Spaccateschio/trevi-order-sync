import { useEffect, useState } from "react";

import { logPlatformAnalysisView } from "@/lib/platform-analytics.functions";

const KEY = "platform-include-test-companies";

/** Interruttore «Includi aziende di prova»: solo presentazione, vale per la scheda aperta e non scrive nulla. */
export function useIncludeTest(): [boolean, (value: boolean) => void] {
  const [include, setInclude] = useState(false);
  useEffect(() => {
    try { setInclude(window.sessionStorage.getItem(KEY) === "1"); } catch { /* memoria non disponibile */ }
  }, []);
  return [include, (value) => {
    setInclude(value);
    try { window.sessionStorage.setItem(KEY, value ? "1" : "0"); } catch { /* memoria non disponibile */ }
  }];
}

export type AnalysisSection = "pannello" | "ordini" | "aziende" | "articoli" | "prezzi" | "zone" | "fornitori" | "uso" | "ordini-nuovi";
const lastLogged = new Map<string, number>();

/** Ogni apertura di una pagina di analisi va nel registro; due montaggi ravvicinati della stessa pagina contano una volta. */
export function useAnalysisLog(section: AnalysisSection | null): void {
  useEffect(() => {
    if (!section) return;
    const now = Date.now();
    if (now - (lastLogged.get(section) ?? 0) < 3000) return;
    lastLogged.set(section, now);
    void logPlatformAnalysisView({ data: { section } }).catch(() => { /* il registro non deve bloccare la lettura */ });
  }, [section]);
}
