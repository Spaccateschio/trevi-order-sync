import { Button, Section, Text } from "@react-email/components";

import { SellRequestEmail } from "./sell-request-layout";
import type { TemplateEntry } from "./registry";

function NewEmailConfirm({
  oldEmail = "un accesso",
  confirmLink = "",
  days = 14,
}: {
  oldEmail?: string;
  confirmLink?: string;
  days?: number;
}) {
  return (
    <SellRequestEmail title="Conferma la nuova email di accesso" companyName={`Accesso ${oldEmail}`}>
      <Text>
        È stato chiesto di usare questo indirizzo come email di accesso a Trevi Fruit al posto di{" "}
        <strong>{oldEmail}</strong>.
      </Text>
      <Text>
        L’email di accesso cambia solo quando confermi qui e la richiesta viene confermata anche
        dalla vecchia email. Se non sei stato tu, ignora questo messaggio: non cambia niente.
      </Text>
      <Section style={{ margin: "16px 0" }}>
        <Button
          href={confirmLink}
          style={{
            backgroundColor: "#1f2a44",
            color: "#ffffff",
            fontSize: "16px",
            fontWeight: 700,
            textDecoration: "none",
            padding: "12px 20px",
            borderRadius: "6px",
            display: "inline-block",
          }}
        >
          Conferma la nuova email
        </Button>
      </Section>
      <Text>Il pulsante vale {days} giorni e apre una pagina dove confermi la scelta.</Text>
    </SellRequestEmail>
  );
}

export const template: TemplateEntry = {
  component: NewEmailConfirm,
  subject: "Trevi Fruit — Conferma la nuova email di accesso",
  displayName: "Cambio email: conferma dalla nuova email",
  previewData: { oldEmail: "v•••@esempio.it", confirmLink: "https://suitefficio.com/cambio-email/conferma", days: 14 },
};
