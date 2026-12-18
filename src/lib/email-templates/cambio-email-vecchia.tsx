import { Button, Section, Text } from "@react-email/components";

import { SellRequestEmail } from "./sell-request-layout";
import type { TemplateEntry } from "./registry";

const BUTTON = {
  fontSize: "16px",
  fontWeight: 700,
  textDecoration: "none",
  padding: "12px 20px",
  borderRadius: "6px",
  display: "inline-block",
} as const;

function OldEmailNotice({
  oldEmail = "la tua email",
  newEmail = "una nuova email",
  yesLink = "",
  noLink = "",
  days = 14,
}: {
  oldEmail?: string;
  newEmail?: string;
  yesLink?: string;
  noLink?: string;
  days?: number;
}) {
  return (
    <SellRequestEmail title="Hai chiesto di cambiare l’email di accesso?" companyName={`Accesso ${oldEmail}`}>
      <Text>
        È stata chiesta la modifica dell’email di accesso a <strong>{newEmail}</strong>.
      </Text>
      <Text>
        L’email di accesso non cambia finché non premi «Sono io» qui e non viene confermata anche
        la nuova email. Se non rispondi non cambia niente.
      </Text>
      <Section style={{ margin: "16px 0" }}>
        <Button href={yesLink} style={{ ...BUTTON, backgroundColor: "#1f2a44", color: "#ffffff" }}>
          Sono io
        </Button>
      </Section>
      <Text>Se non sei stato tu, annulla la richiesta: l’email di accesso resta com’è.</Text>
      <Section style={{ margin: "16px 0" }}>
        <Button href={noLink} style={{ ...BUTTON, backgroundColor: "#ffffff", color: "#1f2a44", border: "2px solid #1f2a44" }}>
          Non sono io
        </Button>
      </Section>
      <Text>I pulsanti valgono {days} giorni e aprono una pagina dove confermi la scelta.</Text>
    </SellRequestEmail>
  );
}

export const template: TemplateEntry = {
  component: OldEmailNotice,
  subject: "Trevi Fruit — Richiesta di cambio dell’email di accesso",
  displayName: "Cambio email: avviso alla vecchia email",
  previewData: {
    oldEmail: "v•••@esempio.it",
    newEmail: "nuova@esempio.it",
    yesLink: "https://suitefficio.com/cambio-email/conferma",
    noLink: "https://suitefficio.com/cambio-email/rifiuta",
    days: 14,
  },
};
