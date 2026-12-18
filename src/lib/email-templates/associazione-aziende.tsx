import { Button, Link, Text } from "@react-email/components";

import { SellRequestEmail } from "./sell-request-layout";
import type { TemplateEntry } from "./registry";

const PRIMARY_BUTTON = {
  backgroundColor: "#1f2a44",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: 700,
  textDecoration: "none",
  padding: "12px 20px",
  borderRadius: "6px",
  display: "inline-block",
} as const;

function AssociationEmail({
  sellerName = "Il tuo fornitore",
  companies = [],
  dashboardLink = "https://suitefficio.com/dashboard",
  accessLink = "",
}: {
  sellerName?: string;
  companies?: string[];
  dashboardLink?: string;
  accessLink?: string;
}) {
  return (
    <SellRequestEmail title={`${sellerName} ti propone di associare queste aziende`}>
      <Text>
        Accedi con l’email che ha ricevuto questo messaggio. Nella tua Dashboard puoi confermare
        le aziende che sono tue oppure rifiutarle indicando il motivo.
      </Text>
      {companies.map((name, index) => (
        <Text key={index}>{name}</Text>
      ))}
      <Text>
        Nessun nuovo accesso è attivo prima della conferma. Confermando, questa email diventa
        amministratore delle aziende confermate; gli accessi già esistenti restano attivi. Ordini,
        prezzi e dati restano separati. La richiesta scade dopo 14 giorni.
      </Text>
      {accessLink ? (
        <>
          <Text>
            Se non hai ancora un accesso, premi il pulsante e scegli la tua password: l’email
            rimane quella di questo messaggio.
          </Text>
          <Button href={accessLink} style={PRIMARY_BUTTON}>
            Crea il tuo accesso
          </Button>
        </>
      ) : null}
      <Text>
        <Link href={dashboardLink}>Hai già un accesso? Apri la tua Dashboard</Link>
      </Text>
    </SellRequestEmail>
  );
}

export const template: TemplateEntry = {
  component: AssociationEmail,
  subject: (data) => `${String(data["sellerName"] ?? "Il tuo fornitore")} — Conferma le aziende nella Dashboard`,
  displayName: "Associazione aziende",
};
