/** Presentation only: keep unfinished previews out of the operational administration. */
export function isPlatformDemoPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  return path === "/piattaforma-anteprima" || [
    "/piattaforma/analisi",
    "/piattaforma/abbonamenti",
    "/piattaforma/assistenza",
    "/piattaforma/impostazioni",
    "/piattaforma/icone-app",
    "/piattaforma/pannello-anteprima",
    "/piattaforma/registro-anteprima",
    "/piattaforma/ordini-anteprima",
  ].some((demoPath) => path === demoPath || path.startsWith(`${demoPath}/`));
}