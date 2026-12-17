import { Button, Text } from "@react-email/components";
import { SellRequestEmail } from "./sell-request-layout";
import type { TemplateEntry } from "./registry";
function AssociationEmail({ sellerName = "Il tuo fornitore", companies = [], dashboardLink = "https://suitefficio.com/dashboard" }: { sellerName?: string; companies?: string[]; dashboardLink?: string }) {
  return <SellRequestEmail title={`${sellerName} ti propone di associare queste aziende`}>
    <Text>Accedi con l’email che ha ricevuto questo messaggio. Nella tua Dashboard puoi confermare le aziende che sono tue oppure rifiutarle indicando il motivo.</Text>
    {companies.map((name, index) => <Text key={index}>{name}</Text>)}
    <Text>Nessun nuovo accesso è attivo prima della conferma. Confermando, questa email diventa amministratore delle aziende confermate; gli accessi già esistenti restano attivi. Ordini, prezzi e dati restano separati. La richiesta scade dopo 14 giorni.</Text>
    <Button href={dashboardLink}>Apri la tua Dashboard</Button>
  </SellRequestEmail>;
}
export const template: TemplateEntry = { component: AssociationEmail, subject: (data) => `${String(data["sellerName"] ?? "Il tuo fornitore")} — Conferma le aziende nella Dashboard`, displayName: "Associazione aziende" };
