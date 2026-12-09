# Communications mockup

- /comunicazioni-anteprima is a fake-data mockup (admin of a selling company only, not in the menu): templates, sends and history live in React state; no DB read/write, no email, bell or WhatsApp call until Andrea approves the real phase.
- Placeholder filling, unpaid/due rules, contact checks and the WhatsApp link live only in src/lib/communication-templates.ts (pure, tested); «unpaid» reuses isOpen from incassi/contabilita-view so the Hub never recomputes what Trevi Incassi sends. A placeholder without data stays in brackets and is reported, never filled with a guess.
- Each channel (email, lettera, whatsapp, app) has its own templates; the letter PDF is built in the browser by communication-letter-pdf.ts (jsPDF, invite-sheet style).
