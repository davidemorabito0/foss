# A2B

App per conoscere persone nuove. Si cerca con i filtri, si scorrono le schede come su Tinder, si chiede di
chattare e la chat vive solo dentro l'app. Funziona da telefono e da computer (si può anche «installare»
sulla schermata Home).

La regola che la rende diversa: **ognuno vede i voti degli altri, mai i propri**.

Nome provvisorio. La cartella `a2b/` è indipendente da FOSS: non tocca foss.team e si può spostare in un
repository tutto suo quando vuoi.

---

## 1. Provarla subito

Apri `index.html` (o il link della prova). Finché non c'è un database collegato parte la **modalità prova**:
22 persone inventate, tutto resta solo in quel browser.

- Entra come **Giulia** per usarla come una persona normale (ha già richieste, una chat e dei preferiti).
- Entra come **Amministratore** per vedere e controllare tutto.
- Per vedere una chat dal vivo apri **due schede** con due persone diverse (per esempio Giulia e Marco):
  i messaggi passano da una all'altra senza ricaricare.
- «Ricomincia da capo» rimette tutto com'era all'inizio.

Le foto delle persone inventate sono disegni senza volto. Nella prova puoi caricare foto vere: restano nel
browser e non vanno da nessuna parte.

---

## 2. Come funziona

**Filtri.** Quando ti iscrivi scegli le tue voci. Quando cerchi accendi le voci che ti interessano e trovi
solo chi le ha. Il primo filtro è il genere, con i nomi provvisori:

| Voce | Significa |
|---|---|
| **Antonio** | maschio |
| **Silvia** | femmina |
| **Andrea** | altro |

Dentro lo stesso filtro basta una delle voci accese; tra filtri diversi devono valere tutti. Nomi, voci e
filtri nuovi si cambiano da **Admin › Filtri**, senza toccare il codice.

**Scopri.** Prima scegli chi cercare, poi arrivano le schede.
- Destra (o ♥): va nei **preferiti**.
- Sinistra (o ✕): **non la vedi più** (si può rimettere dal Profilo).
- Tocco sulla scheda: tutte le foto, la descrizione e le valutazioni.
- C'è il tasto per annullare l'ultima scelta. Da computer: frecce ← → ↑ e la barra spaziatrice.

**Valutazioni.** Voto da 1 a 10 (cinque stelle, anche a metà) più un commento facoltativo. Una sola
valutazione per persona, che puoi cambiare o togliere quando vuoi. Sono anonime: chi le riceve non sa chi
le ha date. Di ogni persona vedi media, quante valutazioni ha, come sono distribuite e i commenti. Sul tuo
profilo invece c'è solo «La tua valutazione è un mistero», anche quando guardi il tuo profilo «visto dagli
altri».

**Richieste di chat.** Le chat partono solo su richiesta. A scrive un primo messaggio; B lo riceve insieme
alla valutazione di A e decide:
- **Rispondi**: la chat si apre per tutti e due.
- **Lascia in attesa**: non succede niente, A vede «in attesa di risposta».
- **Blocca**: vedi sotto.

Finché B non risponde, A non può mandare altri messaggi (può solo ritirare la richiesta).

**Blocco invisibile.** Chi viene bloccato non lo scopre mai: per lui la richiesta resta «in attesa di
risposta», e se la chat era già aperta i suoi messaggi gli sembrano inviati ma non arrivano. Chi blocca non
lo vede più: resta solo nell'elenco «Bloccati» del Profilo, da dove si può sbloccare.

**Amministratore.** Vede tutto: persone, valutazioni con chi le ha date, tutte le chat (anche i messaggi
fermati da un blocco), i blocchi. Può sospendere un profilo, cancellare valutazioni, nominare altri
amministratori e gestire i filtri. Con **«Guarda l'app come…»** vede l'app esattamente con gli occhi di una
persona: il suo profilo (con la valutazione nascosta, come la vede lei), Scopri, preferiti e chat. È in sola
lettura: niente di quello che fa lì viene salvato.

---

## 3. Metterla online

Servono un progetto **Supabase** (database, accessi, foto) e un posto dove pubblicare la cartella.

1. Crea un progetto su Supabase (regione Europa).
2. Apri **SQL Editor**, incolla tutto `sql/a2b.sql` ed eseguilo. Crea tabelle, regole di sicurezza, la
   cartella delle foto e il filtro Genere con Antonio, Silvia e Andrea. Si può rieseguire senza danni.
3. In **Authentication › URL Configuration** metti come *Site URL* l'indirizzo dove pubblicherai l'app.
4. In `js/config.js` incolla l'indirizzo del progetto e la chiave **publishable** (o *anon*). Mai la chiave
   segreta (*service_role* o *secret*).
5. Pubblica la cartella `a2b/` (Cloudflare Pages, GitHub Pages, Netlify: va bene qualsiasi hosting di pagine).
6. Iscriviti dall'app, poi rendi amministratore il tuo account con le righe in fondo a `sql/a2b.sql`
   (cambia l'email e eseguile nello SQL Editor).

Quando c'è il database l'app passa da sola alla versione vera: iscrizione con email e password (con
conferma via email e casella «ho almeno 18 anni»), foto caricate nel cloud, messaggi e richieste in tempo
reale.

Quando avrà un indirizzo definitivo, l'hosting deve aggiungere le intestazioni di sicurezza (come fa il
file `_headers` di FOSS).

---

## 4. Dove sta cosa

| File | Cosa fa |
|---|---|
| `index.html` | la pagina dell'app |
| `css/a2b.css` | grafica (chiaro e scuro, telefono e computer) |
| `js/config.js` | indirizzo e chiave del database: **vuoti = modalità prova** |
| `js/app.js` | schede in basso / barra laterale, navigazione |
| `js/accesso.js` | entrata, iscrizione, password dimenticata |
| `js/scopri.js` | filtri e schede da scorrere |
| `js/persona.js` | profilo di un'altra persona: foto, voti, il tuo voto, richiesta di chat, blocco |
| `js/chat.js` | elenco chat, richieste, conversazione |
| `js/profilo.js` | il tuo profilo, modifica, preferiti, bloccati |
| `js/admin.js` | pannello amministratore |
| `js/dati.js` | collegamento ai dati (prova o Supabase) e anteprima dell'amministratore |
| `js/motore-prova.js` | il database finto della modalità prova: stesse regole di `sql/a2b.sql` |
| `js/prova-gente.js`, `js/foto-finte.js` | persone e foto inventate |
| `sql/a2b.sql` | il database vero: tutte le regole stanno qui |
| `test/` | prove automatiche: database, regole d'oro, app nel browser, carico |

Sicurezza in breve: nessuno legge le tabelle direttamente. L'app chiama solo funzioni del database che
controllano chi sei; per questo le valutazioni di una persona non arrivano mai al suo telefono.

Prove automatiche (serve Node; una volta sola `cd a2b/test && npm install`). Ognuna deve finire con
«controlli passati»:

| Comando (dentro `a2b/test`) | Cosa controlla |
|---|---|
| `node prova.mjs` | ogni funzione del database vero, una per una (Postgres in memoria) |
| `node mondo.mjs` | tutto il mondo della prova, persona per persona: database vero e prova rispondono uguale; nessuno vede i propri voti; i commenti sono anonimi; il blocco resta invisibile |
| `node app.cjs` | l'app nel browser (serve Playwright con Chromium): ogni schermata e azione, accesso vero simulato, 7 misure di schermo, chiaro e scuro, leggibilità |
| `node carico.mjs 100000` | velocità con 100.000 iscritti (ci mette qualche minuto) |

---

## 5. Prossimi passi possibili

- Altri filtri (età, città, interessi…): si aggiungono da Admin › Filtri.
- Distanza e posizione.
- Notifiche sul telefono anche ad app chiusa.
- Segnalazioni di profili e foto, con coda per l'amministratore.
- Limite di richieste al giorno per chi ha valutazioni molto basse.
- Nome, logo e dominio definitivi; privacy e termini d'uso.
