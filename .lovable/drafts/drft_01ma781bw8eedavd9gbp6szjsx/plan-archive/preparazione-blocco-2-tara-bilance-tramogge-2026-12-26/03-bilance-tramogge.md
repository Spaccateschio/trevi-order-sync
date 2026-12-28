## 2. Bilance

- **Impostazioni › Bilance**: nome corto (massimo 12 caratteri), attiva, ordine.
- Nel popup: nessuna bilancia attiva = nessun pulsante; una = un pulsante col suo nome; più = un pulsante per ciascuna.
- Il peso letto entra nel campo come **lordo**, sempre modificabile.

## 3. Tramogge (aggiunta)

- **Impostazioni › Tramogge** (pagina esistente): per ogni tramoggia due campi nuovi, **nome corto** (massimo 12 caratteri, es. «Tramoggia 1») e **ordine**. Se il nome corto è vuoto il pulsante usa il codice scheda. Porta Arduino, postazioni, lampadine e prova luci restano identiche.
- Nel popup, **accanto alle bilance, un pulsante per ogni tramoggia attiva**. Senza tramogge attive non compare nulla. La tramoggia abbinata a quel prodotto è la prima ed è evidenziata.
- Il peso arrivato dalla tramoggia entra nel campo come **lordo**, modificabile, come per le bilance.

## 4. Da dove arriva il peso

Sulla riga salvo, in modo facoltativo, **quale bilancia o tramoggia ha dato il peso** (tipo e nome al momento della lettura). Se dopo la lettura il preparatore corregge il numero a mano, resta scritto «letto da … poi corretto». Compare nello Storico dell'ordine, non sulla card.

## 5. Lettura simulata: solo in anteprima

**Il collegamento vero con bilance e Arduino non esiste.** Quindi:

- In questa bozza: due bilance «prova» e due tramogge «prova» con peso simulato (un numero inventato vicino alla quantità ordinata).
- La lettura simulata funziona **solo nell'anteprima**, mai su suitefficio.com.
- Sul sito pubblicato, finché non c'è un collegamento reale, **i pulsanti di bilance e tramogge non compaiono** anche se sono state create: nessun peso finto può finire in un ordine vero.
- La porta di sola lettura per Arduino non cambia e non riceve pesi.

## 6. Dati d'esempio (inventati, solo in questa bozza)

- Tare «Cassetta» e «Cassa legno».
- Bilance «Bilancia 1 prova» e «Banco prova».
- Tramogge «Tramoggia 1 prova» e «Tramoggia 2 prova» (nome corto sulle due tramogge d'esempio già presenti).
- Un ordine PREP-CARD nuovo con righe a peso per provare tara e letture.

## 7. Prove

- Controlli automatici: lordo / tara / netto, moltiplicatore contenitori, netto non valido, quali pulsanti compaiono (0, 1, più bilance; 0 o più tramogge; anteprima sì, pubblicato no).
- Nel browser a 375 px, con l'account demo: tara salvata, «Altra tara» salvata con nome, tara abituale proposta, lettura simulata da bilancia e da tramoggia, correzione a mano dopo la lettura, «Mancano X» calcolato sul netto, Storico con la provenienza.
- Ricontrollo che luci e porta delle tramogge diano gli stessi risultati di prima.

## Fuori da questo lavoro

Blocco 3 (lotto e fornitore), scarico Danea, collegamento reale con bilance o Arduino, tramogge senza articolo, pubblicazione.
