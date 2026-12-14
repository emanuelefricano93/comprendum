# Comprendum

> *Comprendo? Scoprilo.*

[English](README.md) · **Italiano**

Un plugin per Claude Code e GitHub Copilot CLI che ti mette alla prova su ciò di cui hai appena parlato in chat.

![Una partita ad Ascensus nel browser: quattro risposte giuste, un errore e il verdetto Comprendo!](docs/ascensus.gif)

## Ascensus, il quiz a scalata

Una domanda alla volta, quattro opzioni, difficoltà crescente.

    /comprendum:quiz                    # chiede argomento e numero di domande
    /comprendum:quiz 5 chat             # 5 domande su questa chat
    /comprendum:quiz 10 random          # 10 domande su un argomento a sorpresa
    /comprendum:quiz 15 React hooks     # 15 domande su un argomento scelto da te
    /comprendum:quiz 5 chat terminal    # si gioca nel terminale invece che nel browser

- Ogni risposta giusta sale di un gradino e raddoppia i punti.
- Un errore ti riporta all'ultimo campo raggiunto, ma la scalata continua.
- Aiuti, una volta ciascuno: **50:50**, **indizio**, **torna alla chat** (solo nei quiz sulla chat).
- Puoi contestare una domanda o fermarti quando vuoi.
- Con almeno il 70% di risposte giuste il verdetto è **Comprendo!**, altrimenti **Nondum** ("non ancora"). In ogni caso ti viene rispiegato ciò che hai sbagliato.

### Nel browser o nel terminale

La partita si apre in una pagina: scalata animata e verdetto immediato. Alla fine il risultato torna nella chat, dove l'AI ti rispiega gli errori e puoi farle domande.

Le domande sono nella lingua in cui scrivi in chat. Pulsanti e messaggi della pagina esistono in italiano e in inglese; per le altre lingue si usa l'inglese.

La pagina è servita da un piccolo programma locale: è raggiungibile solo dal tuo computer, ha un indirizzo segreto diverso a ogni partita e si spegne da solo quando finisci, o dopo 30 minuti di inattività. Le domande passano dal terminale, quindi per non rovinarti la sorpresa guarda solo il browser.

Aggiungi `terminal` per giocare senza uscire dalla chat: le domande arrivano una alla volta, senza spoiler, e puoi chiedere spiegazioni strada facendo. Si gioca così anche dove il browser non può aprirsi, per esempio via SSH.

## Installazione

Serve [Node.js](https://nodejs.org) 18 o superiore.

Claude Code:

    claude plugin marketplace add emanuelefricano93/ai-plugins
    claude plugin install comprendum@emanuelefricano93

Alla prima risposta Claude Code può chiederti il permesso di eseguire `ascensus.mjs`, lo script che tiene il punteggio: scegli l'opzione per non richiederlo più e il quiz non si interromperà.

GitHub Copilot CLI (beta, provato su Windows):

    copilot plugin marketplace add emanuelefricano93/ai-plugins
    copilot plugin install comprendum@emanuelefricano93

Copilot può chiederti di approvare il comando che avvia la partita, e quel comando contiene le risposte. Se non vuoi vederle, aggiungi `terminal` per giocare nella chat.

Se su Windows un aggiornamento fallisce con "Accesso negato" (os error 5), probabilmente qualcosa sta ancora usando la cartella del plugin. Chiudi Copilot e la pagina del quiz, aspetta che la partita si spenga (al massimo 30 minuti) o riavvia il computer, poi aggiorna di nuovo.

## Sviluppo

    node --test                  # test del motore di gioco
    claude plugin validate .     # controllo del manifest
    claude --plugin-dir .        # prova senza installare
    node skills/quiz/scripts/web.mjs demo it   # pagina web con domande di esempio

Le partite sono salvate in `~/.comprendum/games` (modificabile con `COMPRENDUM_HOME`): solo lettere e punteggi, mai il testo della chat.

## Prossimi giochi

- **Doce me**: spieghi il concetto e l'AI cerca i buchi
- **Errata**: trova l'errore nella spiegazione
- Ripasso degli errori a distanza di giorni

## Licenza

[MIT](LICENSE)
