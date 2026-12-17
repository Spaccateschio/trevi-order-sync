import { createFileRoute, redirect } from "@tanstack/react-router";

// L'anteprima con dati inventati è stata tolta: il vecchio indirizzo porta al riepilogo reale.
export const Route = createFileRoute("/_authenticated/tutte-le-aziende-anteprima")({
  beforeLoad: () => {
    throw redirect({ to: "/riepilogo-aziende", search: {}, statusCode: 301 });
  },
});
