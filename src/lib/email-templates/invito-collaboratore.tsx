import React from "react";
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from "@react-email/components";

import type { TemplateEntry } from "./registry";

interface Props {
  firstName?: string;
  companyName?: string;
  roles?: string[];
  inviteLink?: string;
  expiresAt?: string;
}

const Email = ({ firstName, companyName, roles, inviteLink, expiresAt }: Props) => {
  const company = companyName || "Un'azienda";
  return (
    <Html lang="it" dir="ltr">
      <Head />
      <Preview>{`${company} ti invita come collaboratore su Trevi Fruit`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Trevi Fruit</Text>
          <Heading style={heading}>{company} ti invita come collaboratore</Heading>
          <Text style={text}>
            {firstName ? `Ciao ${firstName}, ` : "Ciao, "}sei stato invitato a lavorare con {company} su Trevi Fruit
            {roles?.length ? ` come ${roles.join(", ")}` : ""}.
          </Text>
          {inviteLink ? (
            <Section style={{ margin: "24px 0" }}>
              <Button style={button} href={inviteLink}>Accetta l’invito</Button>
              <Text style={small}>{inviteLink}</Text>
            </Section>
          ) : null}
          <Text style={text}>
            Apri il collegamento, registrati con questo indirizzo email e scegli la tua password. Se hai già un accesso, entra con la password che usi di solito.
          </Text>
          {expiresAt ? <Text style={small}>{`L’invito è valido fino al ${expiresAt}.`}</Text> : null}
          <Hr style={hr} />
          <Text style={small}>Se non conosci questa azienda puoi ignorare il messaggio: senza la tua conferma non succede nulla.</Text>
        </Container>
      </Body>
    </Html>
  );
};

export const template = {
  component: Email,
  subject: (data: Record<string, unknown>) => `${(data["companyName"] as string) || "Un'azienda"} ti invita su Trevi Fruit`,
  displayName: "Invito collaboratore",
  previewData: { firstName: "Anna", companyName: "3 EMME ROMA SRL", roles: ["Operatore"], inviteLink: "https://suitefficio.com/invito-collaboratore/esempio", expiresAt: "20/12/2026, 15:00" },
} satisfies TemplateEntry;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, Helvetica, sans-serif" };
const container = { padding: "24px 28px", maxWidth: "560px" };
const brand = { fontSize: "13px", letterSpacing: "2px", textTransform: "uppercase" as const, color: "#1f2a44", margin: "0 0 16px", fontWeight: 700 };
const heading = { fontSize: "22px", color: "#1f2a44", margin: "0 0 12px" };
const text = { fontSize: "15px", lineHeight: "24px", color: "#333333" };
const small = { fontSize: "12px", lineHeight: "20px", color: "#6b7280" };
const button = { backgroundColor: "#d99b28", color: "#1f2a44", fontWeight: 700, fontSize: "15px", borderRadius: "8px", padding: "12px 20px", textDecoration: "none", display: "inline-block" };
const hr = { borderColor: "#e5e7eb", margin: "24px 0 12px" };
