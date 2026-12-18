import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { isEmailChangeLink, type EmailChangeLinkView } from "@/lib/account-email-change";
import { confirmEmailChange, previewEmailChangeLink, rejectEmailChange } from "@/lib/account-email-change.functions";

type Mode = "conferma" | "rifiuta";

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="font-display text-lg font-semibold">{title}</h1>
      <div className="mt-2 space-y-2 text-sm text-muted-foreground">{children}</div>
    </>
  );
}

/** Stati in cui il link non può più fare nulla, uguali per conferma e rifiuto. */
function ClosedMessage({ view }: { view: EmailChangeLinkView }) {
  if (view.status === "scaduta") {
    return <Message title="Richiesta scaduta"><p>Sono passati più di 14 giorni: l'email di accesso non è cambiata. Per riprovare apri Account e chiedi di nuovo il cambio.</p></Message>;
  }
  if (view.status === "completata") {
    return <Message title="Email di accesso già cambiata"><p>Il cambio è stato completato: da ora si accede con {view.newEmail || "la nuova email"}.</p></Message>;
  }
  if (view.status === "rifiutata" || view.status === "annullata") {
    return <Message title="Richiesta annullata"><p>Questa richiesta è stata annullata: l'email di accesso è rimasta com'era.</p></Message>;
  }
  if (view.status === "in_corso") {
    return <Message title="Riprova fra un minuto"><p>Il cambio non si è ancora completato. Riapri il pulsante dell'email fra un minuto.</p></Message>;
  }
  return <Message title="Link non valido"><p>Questo link non è valido o è stato sostituito da una richiesta più recente.</p></Message>;
}

/**
 * Pagina aperta dai pulsanti delle email del cambio email. Il link da solo non fa nulla:
 * serve premere il pulsante, così i controlli automatici della posta non decidono per la persona.
 */
export function EmailChangeLinkPage({ mode, requestId, token }: { mode: Mode; requestId: string | undefined; token: string | undefined }) {
  const valid = isEmailChangeLink(requestId, token);
  const link = { requestId: requestId ?? "", token: token ?? "" };
  const readLink = useServerFn(previewEmailChangeLink);
  const sendConfirm = useServerFn(confirmEmailChange);
  const sendReject = useServerFn(rejectEmailChange);

  const preview = useQuery({
    queryKey: ["email-change-link", link.requestId, link.token],
    enabled: valid,
    queryFn: () => readLink({ data: link }),
  });
  const act = useMutation({
    mutationFn: () => (mode === "conferma" ? sendConfirm({ data: link }) : sendReject({ data: link })),
  });

  const view = preview.data;
  const done = act.data;
  const wrongSide = view ? (mode === "conferma" ? view.side === "vecchia_no" : view.side !== "vecchia_no") : false;
  const fromOld = view?.side === "vecchia_si";

  let body: React.ReactNode;
  if (!valid || preview.isError || wrongSide) {
    body = <Message title="Link non valido"><p>Il pulsante dell'email è incompleto o non più valido.</p></Message>;
  } else if (preview.isLoading || !view) {
    body = <p className="text-sm text-muted-foreground">Controllo la richiesta…</p>;
  } else if (done && mode === "rifiuta" && done.status === "rifiutata") {
    body = (
      <>
        <Message title="Richiesta annullata">
          <p>L'email di accesso resta {done.oldEmail || view.oldEmail}. Nessun dispositivo è stato scollegato e la password non è cambiata.</p>
          <p className="font-semibold text-foreground">Per sicurezza ti consigliamo di cambiare la password.</p>
        </Message>
        <Button asChild variant="outline" className="mt-4 w-full">
          <Link to="/account">Apri Account</Link>
        </Button>
      </>
    );
  } else if (done && mode === "conferma" && done.status === "completata") {
    body = (
      <>
        <Message title="Email di accesso cambiata">
          <p>Sono arrivate entrambe le conferme: da ora si accede con {view.newEmail}. La password resta la stessa.</p>
        </Message>
        <Button asChild className="mt-4 w-full">
          <Link to="/auth">Accedi</Link>
        </Button>
      </>
    );
  } else if (done && mode === "conferma" && done.status === "aperta") {
    body = (
      <Message title="Conferma registrata">
        <p>
          {fromOld
            ? "Manca ancora la conferma dalla nuova email: apri il messaggio arrivato a quell'indirizzo."
            : "Manca ancora «Sono io» dalla vecchia email: apri il messaggio arrivato a quell'indirizzo."}
        </p>
        <p>Finché non arrivano entrambe, l'email di accesso resta {view.oldEmail}.</p>
      </Message>
    );
  } else if (done) {
    body = <ClosedMessage view={{ ...view, status: done.status }} />;
  } else if (view.status !== "aperta") {
    body = <ClosedMessage view={view} />;
  } else if (mode === "rifiuta") {
    body = (
      <>
        <Message title="Non sei stato tu?">
          <p>È stato chiesto di cambiare l'email di accesso da {view.oldEmail} a {view.newEmail}.</p>
          <p>Se non sei stato tu, annulla la richiesta: l'email di accesso resta com'è.</p>
        </Message>
        <Button className="mt-4 w-full" disabled={act.isPending} onClick={() => act.mutate()}>
          {act.isPending ? "Annullo la richiesta…" : "Non sono io, annulla la richiesta"}
        </Button>
      </>
    );
  } else {
    body = (
      <>
        <Message title={fromOld ? "Sei stato tu a chiedere il cambio?" : "Conferma la nuova email"}>
          <p>È stato chiesto di cambiare l'email di accesso da {view.oldEmail} a {view.newEmail}.</p>
          <p>L'email cambia solo quando arrivano entrambe le conferme, dalla vecchia email e dalla nuova.</p>
        </Message>
        <Button className="mt-4 w-full" disabled={act.isPending} onClick={() => act.mutate()}>
          {act.isPending ? "Registro la conferma…" : fromOld ? "Sono io, confermo" : "Conferma la nuova email"}
        </Button>
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
      <BrandMark />
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        {body}
        {act.isError ? <p role="alert" className="mt-3 text-sm text-destructive">Operazione non riuscita: riprova.</p> : null}
      </section>
    </main>
  );
}
