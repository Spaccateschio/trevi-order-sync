import type { Guide } from "./definitions";
export const preparationGuide: Guide = {
  key: "preparazione",
  title: "Preparazione",
  version: 1,
  steps: [
    {
      id: "prep.elenco",
      target: '[data-tour="prep.elenco"]',
      title: "Ordini da preparare",
      text: "Ordini e clienti sono inventati. Scegli un ordine per provare la preparazione.",
      introducedIn: 1,
    },
    {
      id: "prep.filtri",
      target: '[data-tour="prep.filtri"]',
      title: "Ricerca e stati",
      text: "Filtra gli ordini per cliente, numero o avanzamento.",
      introducedIn: 1,
    },
    {
      id: "prep.preparatore",
      target: '[data-tour="prep.preparatore"]',
      title: "Preparatore",
      text: "Assegna il lavoro a un preparatore dimostrativo. Non è una collaborazione reale.",
      introducedIn: 1,
    },
    {
      id: "prep.righe",
      target: '[data-tour="prep.righe"]',
      title: "Quantità e peso",
      text: "La quantità mantiene la sua U.M. Il peso effettivo è separato, in kg. Tocca la card per scrivere la quantità con il tastierino. Su un dato già inserito scegli se correggere o aggiungere. La X segna «Non disponibile».",
      introducedIn: 1,
    },
    {
      id: "prep.voce",
      target: '[data-tour="prep.voce"]',
      title: "Dialogo vocale dimostrativo",
      text: "Prova una proposta di peso: prima di registrarlo puoi confermarlo o correggerlo. Nessun microfono viene attivato.",
      introducedIn: 1,
    },
    {
      id: "prep.pronto",
      target: '[data-tour="prep.pronto"]',
      title: "Riepilogo finale",
      text: "Dopo aver verificato tutte le righe, controlla il riepilogo e conferma l'ordine pronto. Eventuali mancanti restano evidenziati. Nessun dato raggiunge Danea.",
      introducedIn: 1,
    },
  ],
};
export async function startPreparationGuide(real = false) {
  const { driver } = await import("driver.js");
  await import("driver.js/dist/driver.css");
  const tour = driver({
    showProgress: true,
    progressText: "Passo {{current}} di {{total}}",
    nextBtnText: "Avanti",
    prevBtnText: "Indietro",
    doneBtnText: "Fine",
    disableActiveInteraction: true,
    popoverClass: "trevi-guide",
    onPopoverRender: (p) => {
      const skip = document.createElement("button");
      skip.textContent = "Salta";
      skip.className = "trevi-guide-skip";
      skip.onclick = () => tour.destroy();
      p.footerButtons.prepend(skip);
    },
    steps: (real ? realPreparationGuide.steps : preparationGuide.steps)
      .filter((s) => document.querySelector(s.target)?.getClientRects().length)
      .map((s) => ({ element: s.target, popover: { title: s.title, description: s.text } })),
  });
  tour.drive();
}

export const realPreparationGuide: Guide = {
  key: "preparazione-reale",
  title: "Preparazione",
  version: 1,
  steps: [
    {
      id: "prep.elenco",
      target: '[data-tour="prep.elenco"]',
      title: "Ordini per cliente",
      text: "Apri una card per entrare nell'ordine ricevuto. Le caselle selezionano gli ordini da stampare.",
      introducedIn: 1,
    },
    {
      id: "prep.filtri",
      target: '[data-tour="prep.filtri"]',
      title: "Ricerca e stati",
      text: "Cerca per cliente o numero e filtra per avanzamento della preparazione.",
      introducedIn: 1,
    },
    {
      id: "prep.preparatore",
      target: '[data-tour="prep.preparatore"]',
      title: "Preparatore",
      text: "Assegna un amministratore o operatore attivo. Ogni operazione registra anche chi la esegue.",
      introducedIn: 1,
    },
    {
      id: "prep.righe",
      target: '[data-tour="prep.righe"]',
      title: "Conferma le righe",
      text: "Richiesto, preparato e peso in kg restano separati. Tocca la card per scrivere la quantità, correggere o aggiungere; la X segna «Non disponibile». Ogni dato è salvato subito e il precedente resta nello storico.",
      introducedIn: 1,
    },
    {
      id: "prep.stampa",
      target: '[data-tour="prep.stampa"]',
      title: "Stampa",
      text: "Stampa l'ordine aperto o gli ordini selezionati nell'elenco. Il foglio usa soltanto i valori salvati.",
      introducedIn: 1,
    },
    {
      id: "prep.storico",
      target: '[data-tour="prep.storico"]',
      title: "Storico",
      text: "Consulta conferme, correzioni, mancanti e assegnazioni con autore e orario.",
      introducedIn: 1,
    },
    {
      id: "prep.pronto",
      target: '[data-tour="prep.pronto"]',
      title: "Ordine pronto",
      text: "Verifica il riepilogo e conferma quando tutte le righe sono verificate. Gli ordini pronti o già scaricati sono bloccati. In questa fase i pesi non sono collegati allo scarico Danea.",
      introducedIn: 1,
    },
  ],
};
