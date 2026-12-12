# Lavorare su FOSS (fuori da Claude Code)

Guida completa per chi riprende in mano il progetto con un altro strumento (un editor, un'altra IA, uno
sviluppatore). Si legge dall'inizio alla fine prima di toccare qualcosa.

Aggiornata all’**11 dicembre 2026**: FOSS **v103**, FOSS.chat **2.9.26**, app per computer **1.0.6**,
service worker `foss-guscio-v147`. La versione che gira su un dispositivo si legge in fondo al **Profilo**
(FOSS) e nelle impostazioni della chat.

Il diario tecnico dettagliato, con la storia di ogni versione e i motivi delle scelte, è
[`sviluppo/FOSS-CHAT.md`](sviluppo/FOSS-CHAT.md). Questo file è la mappa; quello è il registro.

---

## 1. Cos'è

| Pezzo | Cos'è | Dove si vede |
|---|---|---|
| **FOSS** | Gestionale di produzione per lavori creativi (video, foto, social, eventi): spazi di lavoro → progetti → fasi → task → subtask, calendario, mappa, note, soldi, notifiche | `https://foss.team/` |
| **FOSS.chat** | Chat del team stile WhatsApp, stesso account di FOSS | `https://foss.team/chat.html` |
| **Pannello admin** | Gestione utenti e segnalazioni per l'amministratore | `https://foss.team/admin.html` |
| **App per computer** | Tauri 2 (Mac e Windows): apre le pagine pubblicate, aggiunge avvisi di sistema, icona, aggiornamenti | Releases di GitHub |
| **App Android** | APK «guscio» (Trusted Web Activity) che apre foss.team a tutto schermo | Releases `android-vX.Y.Z` |
| **Server dei media** | Node sul NAS di casa, raggiunto con un tunnel Cloudflare: foto, video e file della chat | `https://media.foss.team` |
| **Database** | Supabase, progetto `suqpteanvnvvmfujlevi` (eu-central-1): Postgres, Auth, Storage, Realtime, Edge Functions | dashboard Supabase |

Principio di fondo: **nessuna build per FOSS, nessun framework**. Le app per computer e Android non
contengono il sito: lo caricano da internet. Quindi una pubblicazione del sito arriva subito ovunque.

---

## 2. Regole che non si discutono

1. **Mai segreti nel codice.** Chiavi API, token, password: il titolare li inserisce da sé nel posto
   giusto (sezione 9). Nel codice ci sono solo la URL di Supabase e la chiave *pubblica* (anon), che sono
   fatte per stare nel browser.
2. **Mai prove nelle chat vere con altre persone.** Per provare la chat dal vivo si crea un gruppo di prova
   con dentro solo il titolare, si prova lì, si controlla nel database e poi si cancella.
3. **`chat.html` non si modifica a mano.** È generato da `sviluppo/chat/` (sezione 5).
4. **A ogni pubblicazione si alza la versione** della cache in `sw.js` (`foss-guscio-vNN`) e la costante
   `VERSIONE` della pagina toccata (`index.html` e/o `sviluppo/chat/js/01-base.js`).
5. **Si consegna solo ciò che è provato** con esito positivo (sezione 7). «Dovrebbe funzionare» non basta.
6. **Il database vero è quello in produzione, non i file `.sql`.** Prima di riscrivere una funzione SQL si
   legge com'è adesso (sezione 8).
7. **Prima il database, poi l'app**: se una modifica richiede una funzione o una colonna nuova, si applica
   la migrazione prima di pubblicare la pagina che la usa.
8. La documentazione si aggiorna in `sviluppo/FOSS-CHAT.md` a ogni modifica non banale.
9. **Online va solo la cartella `pubblico/`** (dalla v104): i file dell'app, compattati. Documentazione,
   SQL, prove, strumenti e sorgenti restano nel repository privato (sezione 10).

### Come lavorare con il titolare (Davide)

- Italiano, del tu, risposte brevi, prima la risposta.
- Non programma: si spiega **il risultato** e **cosa deve fare lui**, senza spiegazioni tecniche.
- Una strada consigliata, non menu di opzioni. «vai», «procedi», «via» = esegui.
- Detta a voce: gli errori di trascrizione si interpretano dal contesto.
- Se un lavoro richiede tempo, lo si dice prima.

---

## 3. Mappa del repository

Repository GitHub: **`davidemorabito0/foss-sorgenti`** (privato, dalla v104; prima `davidemorabito0/foss`), ramo **`main`**.
`pubblica.pl` sceglie da solo `foss-sorgenti` appena esiste.

```
index.html              FOSS: tutto in un file (~1 MB): HTML, CSS e JS. Si modifica direttamente.
chat.html               FOSS.chat GENERATA: non toccare, si rigenera da sviluppo/chat/
admin.html              pannello dell'amministratore
sw.js                   service worker comune a FOSS e chat (cache del "guscio", push, condivisione)
apri-app.js             dalla v93 non passa più i link all'app: toglie solo il vecchio collegamento
manifest.json           PWA di FOSS        manifest-chat.json   PWA della chat
_headers                intestazioni di sicurezza per Cloudflare Pages
lib/                    librerie servite da foss.team (v104): supabase, leaflet, mediapipe, font
pubblico/               COSTRUITA, non nel repository: la cartella che va online (sezione 10)
.well-known/            assetlinks.json: lega l'APK Android al dominio (impronta della firma)
privacy.html, termini.html, robots.txt, icone/, *.png, favicon.*
mail/                   modelli delle email
nas/                    server dei media: server.mjs, avvio.sh, docker-compose.yml
desktop/                app per computer (Tauri 2)
  locale/avvio.html     pagina di partenza che aspetta la rete
  src-tauri/src/        lib.rs (finestra e viste), avvisi.rs, vassoio.rs, ponte.js
android/                APK (Trusted Web Activity) + Avvisi.java + icone.py
sviluppo/
  FOSS-CHAT.md          diario tecnico completo
  chat/                 SORGENTI della chat: head.html, chat.css, body.html, js/NN-*.js, fine.html
  sql/                  copia locale delle funzioni SQL (può essere indietro rispetto alla produzione)
  edge/                 funzioni edge: push, gif, supernotifica, trascrivi
  strumenti/            pubblica.pl (pubblica senza git), build.pl (costruisce chat.html)
  pubblica/             pubblica.mjs: costruisce pubblico/ (copia solo i file dell'app e li compatta)
  test/app/             prove nel browser (Playwright): prova-foss.py (FOSS), prova*.py + mock-supabase.js (chat)
  test/db/              prove del database in memoria (PGlite): prova.mjs
  test/desktop/         prove dell'app per computer
  test/nas/             prova-nas.mjs: server dei media (link a 7 giorni)
.github/workflows/      controllo-foss.yml, controllo-chat.yml, controllo-app.yml, app-desktop.yml, app-android.yml
```

---

## 4. FOSS (`index.html`)

### Com'è scritto

- JavaScript «vanilla», nomi e commenti **in italiano**. L'HTML si costruisce concatenando stringhe e lo si
  mette in `innerHTML`: ogni testo che viene dall'utente passa da `esc()` (testo semplice) o `sicuro()`
  (HTML ammesso ripulito).
- Tutto lo script sta dentro `(function(){ "use strict"; … })();`: dalla console del browser **non** si
  raggiungono le variabili della pagina.
- Stato in memoria: oggetto `state` (spazi, progetti, utenti, notifiche, vista corrente…). Si cambia lo
  stato e si chiama `render()`.
- **Clic**: un solo gestore. Ogni tasto ha `data-action="nome"` e il comando sta in un grande `switch` con
  `case 'nome':`. Per i dati si usa l'helper `D({pid:…, sid:…})` che scrive gli attributi `data-*`.
- Annulla: `snap('descrizione')` prima di ogni modifica, Ctrl+Z ripristina. `azione(...)` scrive nel
  registro, `logga(progetto, ...)` nella storia del lavoro, `toast(...)` mostra il messaggio.
- Permessi: `puo('modifica' | 'spunta' | 'spazi' | 'soldi' | …)`; `state.ospite` = chi guarda da un link
  in sola lettura.

### Modello dei dati

- **Spazio** (`state.spazi[]`, tabella `spazi`, colonna `dati` jsonb): nome, descrizione, icona, colore,
  copertina, membri, preset… e dalla v77 la **scheda dello spazio** (`descrizione`, `obiettivi`, `tags`,
  `palette`, `rif`, `nota`, `cliente`, `inizio`, `consegna`, `responsabile`; `schedaOff` la nasconde).
- **Progetto** (lavoro): il *nucleo* sta in `progetti.dati` (jsonb), i *pezzi* (task, subtask, commenti…)
  sono righe della tabella `elementi`. Funzioni chiave: `aggiornaDaCloud`, `applicaNucleo`,
  `applicaPezzi`, `sincronizza`, con le mappe «ombra» (`ombraNucleo`, `ombraEl`, `ombraConti`, `ombraSp`)
  che ricordano l'ultima versione salvata per scrivere solo ciò che cambia.
- **Soldi** dei lavori: tabella `conti` (preventivo, incassi, spese).
- Le letture grandi passano da `tutteLeRighe(fai)`, che legge a blocchi di 1000 (limite di Supabase)
  e vuole un `.order()` stabile.
- Copia locale nel browser: `localStorage.foss_v1` (con `foss_backup`). Senza Supabase (per esempio
  aprendo il file da disco) l'app gira in **modalità locale** con dati dimostrativi.

### Dove sono le cose principali (cerca il nome nel file)

| Cosa | Funzione |
|---|---|
| Schermata di uno spazio (bacheca, lista, calendario, mappa, note) | `renderHome`, `bachecaColonne`, `tessera` |
| Scheda dello spazio (accanto ai progetti) | `schedaSpazio`, `carteSpazio`, comandi `sps-*` |
| Impostazioni dello spazio | `case 'modifica-spazio'`, `salva-spazio`, `sp-scheda` |
| Dentro un lavoro | `apriProgetto`, la sezione `work`, `riepilogoHTML` (tasto «Scheda» del lavoro) |
| Commenti di task e subtask | `tastoCommenti`, `apriCommenti`, comandi `cm-*` |
| Modifica di un campo | `apriEdit` / `applicaEdit` |
| Profilo | `renderProfilo` |
| Guida dentro l'app | array dei capitoli vicino a `const VERSIONE` |
| Connessione a Supabase | `SUPA_URL`, `SUPA_KEY`, `sb` |
| Ponte con l'app per computer | blocco «APP PER COMPUTER» in fondo (`window.fossApp`) |

### Sicurezza nella pagina

C'è una **Content-Security-Policy** in un `<meta>` all'inizio di `index.html` e di
`sviluppo/chat/head.html`. Volutamente **senza** `default-src`, `connect-src` e `media-src` (altrimenti si
rompono l'app per computer, i media e i blob). Dalla v104 **nessuno script da altri siti**: le librerie
stanno in `lib/` (copiate da npm, versioni fisse: supabase-js 2.45.4, leaflet 1.9.4, @mediapipe/tasks-vision
in `lib/mediapipe`, font in `lib/font/font.css`). Una libreria nuova va copiata lì, non presa da un CDN.
Ci si registra **solo su invito**: il trigger `prima_solo_su_invito` su `auth.users` rifiuta chi non ha un
invito aperto (90 giorni) e la pagina lo dice con `erroreAccesso`.

---

## 5. FOSS.chat (`sviluppo/chat/` → `chat.html`)

- I file in `sviluppo/chat/js/` vengono **incollati in ordine alfabetico** dentro un'unica funzione: il
  numero all'inizio del nome decide l'ordine (`01-base.js` per primo, `99-via.js` per ultimo).
- In `chat.css` la riga `</style>` + `</head>` deve restare **in fondo**.
- Costruire `chat.html` (dalla radice del repository):

```bash
perl sviluppo/strumenti/build.pl sviluppo/chat chat.html
```

  (equivalente: `python3 sviluppo/chat/build.py`).
- I clic della chat usano `data-a="..."` (non `data-action`). Moduli principali: `01-base.js` (stato `S`,
  utilità, `VERSIONE`, `MEDIA_NAS`), `02-dati.js` (Supabase, realtime, caricamento file), `04-conv.js`
  (messaggi), `05-scrivi.js` (scrittura, vocali), `12-app.js` (avvio e clic). Elenco completo in
  `sviluppo/FOSS-CHAT.md`, sezione 1.
- I file vanno sul NAS (fino a 2 GB); se il NAS non risponde ripiegano sul bucket Supabase `chat` (50 MB).

---

## 6. Preparare il computer

| Strumento | A cosa serve | Note |
|---|---|---|
| `gh` (GitHub CLI) collegato all'account | pubblicare, guardare i controlli | sul Mac del titolare sta in `~/.local/bin/gh` |
| `perl` | `pubblica.pl`, `build.pl` | c'è già su macOS |
| `python3` + Playwright | prove nel browser | `python3 -m pip install --user playwright`, poi `CHROME=` col percorso di Chrome |
| Node 20+ | prove del database (`sviluppo/test/db`) | `npm install` nella cartella |
| Rust + `cargo install tauri-cli --version "^2"` | solo per l'app per computer | |
| JDK 17 + Android SDK | solo per l'APK in locale | di solito lo costruisce GitHub |
| Accesso a Supabase | migrazioni, SQL, funzioni edge, log | dashboard o CLI `supabase` |

Sul Mac del titolare **git non è installato**: si pubblica con `pubblica.pl` (sezione 10). Su un
computer con git si può anche clonare e fare `git push` su `main` normalmente.

---

## 7. Provare (obbligatorio prima di pubblicare)

### FOSS nel browser, in locale

```bash
python3 -m http.server 8123
```

Poi apri `http://localhost:8123/index.html`. Per provare l'interfaccia **senza toccare i dati veri**,
usa una copia di `index.html` senza il tag `<script>` di supabase-js: l'app parte in modalità locale
con i dati dimostrativi (spazi «Video Milano», «Social & Food»…). Ricorda che quei dati restano nel
`localStorage` del browser: tra una prova e l'altra svuotalo, o le impostazioni di prima falsano il
risultato.

Controlla sempre: console senza errori nuovi, schermo largo (1500 px e oltre) e telefono (375 px).

### Controllo automatico di FOSS

Con il server sulla porta 8123 attivo:

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" python3 sviluppo/test/app/prova-foss.py
```

Apre FOSS senza database (dati dimostrativi), entra in uno spazio, apre un lavoro e il Profilo, prova il
telefono, e si ferma su qualunque errore della pagina. Su GitHub lo lancia `controllo-foss.yml` a ogni
modifica di `index.html` o `sw.js`. Quando aggiungi una funzione importante, aggiungi lì il suo controllo.

### Prove automatiche della chat

Con il server sulla porta 8123 attivo:

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" python3 sviluppo/test/app/prova7.py
```

Ci sono `prova7.py` … `prova27.py`; `mock-supabase.js` finge Supabase (se servono RPC nuove vanno
aggiunte lì). Le stesse prove girano da sole su GitHub (`controllo-chat.yml`) a ogni modifica della chat.
**`prova22` a volte fallisce solo sulla macchina di GitHub** (microfono finto): se fallisce solo lei,
si rilancia il controllo.

### Database

```bash
cd sviluppo/test/db && npm install && node prova.mjs
```

Postgres in memoria con le funzioni della chat: ogni funzione nuova va aggiunta con le sue prove.

### Dal vivo

Solo in un **gruppo di prova** con dentro il titolare, mai nelle chat vere. Dopo la prova si controlla
nel database e si cancella il gruppo.

---

## 8. Database (Supabase)

- Progetto `suqpteanvnvvmfujlevi`. Tabelle di FOSS:
  - lavoro: `organizzazioni`, `membri_org`, `spazi`, `progetti`, `membri_progetto`, `elementi`, `conti`,
    `modelli` (preset), `calendari`, `cestino_progetti`, `link_cliente`; file nei bucket `allegati`, `avatar`
    e `chat`;
  - persone e accessi: `profili`, `admin_foss`, `inviti`, `inviti_codici`, `richieste_team`;
  - avvisi: `notifiche`, `push_iscrizioni`, `avvisi_email`, `comunicazioni`;
  - servizio: `segnalazioni`, `errori_app` (errori del browser mandati da `segnalaErrore`),
    `backup_giornalieri`.
  Tabelle della chat: `chat_*` (elenco completo e regole in `sviluppo/FOSS-CHAT.md`, sezione 2).
  `spazio_lavoro` (nome storico) tiene le preferenze personali di ogni utente: filtri, vista, letture,
  registro; si sincronizza fra i suoi dispositivi.
- **Sicurezza a livello di riga (RLS)** su tutte le tabelle. Le operazioni delicate passano da funzioni
  `security definer` che controllano chi chiama. Ogni funzione nuova va chiusa:

```sql
revoke execute on function public.nome(...) from public, anon;
grant execute on function public.nome(...) to authenticated;
```

- Prima di cambiare una funzione, leggi la versione in produzione:

```sql
select pg_get_functiondef('public.nome_funzione(...)'::regprocedure);
```

  e dopo aggiorna anche la copia in `sviluppo/sql/`.
- Le migrazioni della chat si chiamano `fosschat_*`.
- Regex di Postgres: le ripetizioni `{n,m}` arrivano al massimo a 255 (`{1,300}` blocca i messaggi).
- Cron: `fosschat-orologio` ogni 20 secondi (messaggi programmati e promemoria), pulizia di notte.
- Dopo ogni modifica guarda gli *advisors* di Supabase (sicurezza e prestazioni). Quelli noti e voluti:
  9 tabelle «RLS senza regole» (chiuse a tutti apposta) e `togli_iscrizioni_push` chiamabile da anon
  (protetta dalla chiave VAPID nel Vault).

### Funzioni edge (`sviluppo/edge/`)

| Funzione | Cosa fa | Segreto che usa |
|---|---|---|
| `push` | manda gli avvisi push di FOSS e della chat (la chiama il database) | chiave VAPID nel **Vault** (`foss_vapid`) |
| `gif` | cerca le GIF su GIPHY | `GIPHY_KEY` |
| `supernotifica` | avvisi e email importanti | vedi il codice |
| `trascrivi` | trascrive i vocali (Groq) | `TRASCRIZIONE_CHIAVE` (**ancora da inserire**) |

---

## 9. Segreti: dove stanno (i valori non sono mai qui)

| Segreto | Dove | Chi lo inserisce |
|---|---|---|
| Chiavi delle funzioni edge (`GIPHY_KEY`, `TRASCRIZIONE_CHIAVE`, …) | Supabase → Edge Functions → Secrets | il titolare |
| Chiave VAPID degli avvisi | Supabase → Vault (`foss_vapid`) | già presente |
| Firma degli aggiornamenti dell'app per computer | GitHub → Settings → Secrets → `TAURI_SIGNING_PRIVATE_KEY` | già presente |
| Firma dell'APK | GitHub Secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`; file in `Downloads/FOSS-chiavi/` sul Mac del titolare | già presente |
| Firma Apple (facoltativa) | GitHub Secrets `APPLE_*` | non attiva |
| Tunnel Cloudflare del NAS | variabile `CF` del container sul NAS | il titolare |

Se si perde la firma dell'app per computer o dell'APK, le app installate non accettano più
aggiornamenti: vanno reinstallate a mano. Tenere sempre una copia.

---

## 10. Pubblicare il sito

Il sito si pubblica **a ogni push su `main`**: lo serve Cloudflare Pages (dominio `foss.team`, intestazioni
da `_headers`). Di solito in un paio di minuti.

Dalla v104 il repository è **privato** e online non va la radice ma la cartella `pubblico/`, che
Cloudflare costruisce da sé a ogni push:

- comando di build: `npm ci --prefix sviluppo/pubblica && node sviluppo/pubblica/pubblica.mjs`
- cartella di uscita: `pubblico`

`pubblica.mjs` copia solo i file dell'app (html, js, json, immagini, `_headers`, `icone/`, `mail/`, `lib/`,
`.well-known/`, e `nas/avvio.sh` + `nas/server.mjs` che il NAS scarica) e compatta HTML, script e stili.
Si ferma se nella cartella finisce un `.md`, `sviluppo/`, `desktop/`, `android/` o `.github/`.
In locale: stesso comando, poi `cd pubblico && python3 -m http.server 8124` e le prove con
`BASE=http://localhost:8124/` (`prova-foss.py`, `prova48.py`).

### Con git

```bash
git pull
git add -A && git commit -m "FOSS v81: ..." && git push
```

### Senza git (come sul Mac del titolare)

Dalla radice del repository. Prima una prova a vuoto, che dice solo cosa cambierebbe:

```bash
perl sviluppo/strumenti/pubblica.pl . "" "messaggio" --prova
```

Poi la pubblicazione vera:

```bash
perl sviluppo/strumenti/pubblica.pl . "" "FOSS v81: cosa cambia"
```

Per pubblicare su un ramo di prova (creato da `main`): `RAMO=prova-x perl sviluppo/strumenti/pubblica.pl . "" "..."`.

### Lista di controllo

1. Modifica fatta e provata (sezione 7).
2. Se hai toccato la chat: `perl sviluppo/strumenti/build.pl sviluppo/chat chat.html`.
3. Alzata `VERSIONE` (in `index.html` e/o `01-base.js`) e la cache in `sw.js`.
4. Se serve, migrazione del database **prima**.
5. Pubblica, poi controlla che sia online:

```bash
curl -s https://foss.team/ | grep -o "VERSIONE = 'v[0-9]*'"
```

6. Guarda i controlli automatici su GitHub («Controllo FOSS» e, se hai toccato la chat, «Controllo chat»):

```bash
gh run list -R davidemorabito0/foss-sorgenti -L 5
```

7. Aggiorna `sviluppo/FOSS-CHAT.md`.

---

## 11. App per computer (`desktop/`)

- Tauri 2. Una finestra con due viste: FOSS e la chat (separate, affiancate o una alla volta). Il **ponte**
  `src-tauri/src/ponte.js` entra in cima alle due pagine e definisce `window.fossDesktop`; il sito usa solo
  `if(window.fossDesktop) …`. Non rinominare quello che usa il ponte senza aggiornarlo.
- `lib.rs` dispone le due viste (`disponi`) e ha un controllo (`sorveglia_misura`) che le rimette a posto
  se la finestra cambia misura senza avvisare (schermo intero su Windows).
- **Una versione nuova serve solo se cambia `desktop/`.** Le modifiche al sito arrivano da sole.
- Pubblicare una versione: tag `vX.Y.Z`, oppure GitHub → Actions → «App per computer» → Run workflow con
  il numero. Costruisce `.dmg` e `-setup.exe`, crea la release e scrive `latest.json`, da cui le app
  installate prendono l'aggiornamento (freccia gialla).
- **Repository privato (v104)**: le app installate leggono `github.com/davidemorabito0/foss/releases/latest/…`,
  che deve restare pubblico. Per questo il codice sta nel repository privato `davidemorabito0/foss-sorgenti` e `davidemorabito0/foss`
  è un repository pubblico vuoto che tiene solo le release. I workflow ci pubblicano con la variabile
  `RILASCI` (= `davidemorabito0/foss`) e il segreto `RILASCI_TOKEN`; senza, pubblicano nel repository stesso.
- Prove: `cd desktop/src-tauri && cargo build`, poi `python3 sviluppo/test/desktop/prova_app.py`
  (39 controlli). Su GitHub lo fa `controllo-app.yml` a ogni modifica di `desktop/`.

## 12. App Android (`android/`)

- Guscio Trusted Web Activity che apre `https://foss.team`. Di nostro c'è solo `Avvisi.java` (avvisi ad
  alta importanza).
- Costruzione: GitHub → Actions → «App Android» → Run workflow con la versione. Crea la release
  `android-vX.Y.Z`, che **non deve mai essere «latest»** (quella è dell'app per computer).
- Un APK nuovo serve solo se cambia il guscio. Se cambia la firma va aggiornato `.well-known/assetlinks.json`.

## 13. Server dei media sul NAS (`nas/`)

- NAS QNAP in casa, Container Station, app «fosschat»: container `node:22-alpine` che a ogni avvio
  scarica `https://foss.team/nas/avvio.sh` e `server.mjs`. Volume `/share/FOSSchat:/data`.
- Raggiunto da fuori con il tunnel Cloudflare: `media.foss.team`.
- **Per aggiornarlo**: pubblicare `nas/server.mjs` / `nas/avvio.sh` e riavviare il container.
- **Link a 7 giorni (v104)**: `/f/<scadenza base36>.<firma>/<chat>/<file>`; la firma copre anche la scadenza
  (`GIORNI_LINK`, di base 7). I link vecchi senza scadenza non si aprono più. La chat rinnova i link da sola
  con `POST /firma` (`nasFresco` in `02-dati.js`): il NAS li rilascia solo a chi è nella chat o vede il
  messaggio (anche inoltrato). Prova: `node sviluppo/test/nas/prova-nas.mjs`.
- Se il NAS è spento la chat ripiega da sola su Supabase per i nuovi file; i file già sul NAS non si
  aprono finché non torna acceso.

---

## 14. Stato attuale e cose aperte

### Da fare da parte del titolare (servono le sue credenziali)

- Inserire `TRASCRIZIONE_CHIAVE` (Groq) in Supabase → Edge Functions → Secrets: la trascrizione dei
  vocali è pronta ma spenta finché manca.
- Accendere **Leaked password protection** in Supabase → Authentication.
- Provare sui dispositivi veri: avvisi su Android e iPhone (icona sulla Home), email di recupero password.
- Gli avvisi accesi sono pochi (3 dispositivi su 9 persone a fine novembre 2026): dalla v81 FOSS invita
  tutti ad accenderli; vale la pena ricordarlo anche a voce ai collaboratori.

### Miglioramenti noti, non ancora fatti

- Stringere la Content-Security-Policy togliendo `'unsafe-inline'` (richiede di spostare tutto il codice
  in linea e di riprovare app per computer e Android).
- Il modello per scontornare (`magic_touch.tflite`) arriva ancora da storage.googleapis.com.

### Ultime modifiche

- **FOSS v105 — task e subtask si riordinano trascinandole.** Prova: `prova50.py`.
  - Tenendo premuto (mouse o dito, 0,5 s) una task dalla sua riga o una subtask e trascinandola, va sopra o sotto le altre. Stessa «presa» di tessere e spazi (`iniziaPresa` … `rilasciaPresa`): le righe hanno la classe `trasc` solo se si può modificare; `muoviInLista` le sposta solo in verticale e cambia posto a metà della vicina; `salvaOrdineLista` riscrive `p.subs` (solo i posti della fase) o `s.items`, con «Annulla». Le checklist aperte (`listeAperte`) seguono la loro subtask. Tenuto senza muovere esce il menu, come prima.
- **FOSS v104 e FOSS.chat 2.9.27 — protezione.** Prova: `prova48.py`, `prova-nas.mjs`. SQL: migrazione `foss_v104_solo_su_invito`.
  - *Solo su invito*: niente più «Registrati» libero nell'accesso; resta «Registrati con l'email dell'invito». Il database rifiuta chi non ha un invito (`solo_su_invito()`, trigger `prima_solo_su_invito`).
  - *Niente siti esterni*: supabase-js, Leaflet, MediaPipe e i font sono in `lib/`; la CSP non ammette più cdnjs, jsdelivr e Google Fonts.
  - *Foto e vocali*: i link del NAS scadono dopo 7 giorni e la chat li rinnova (vedi sezione 13). Prova: `prova49.py`.
  - *Codice e documentazione*: online solo `pubblico/`, compattata (sezione 10); `robots.txt` chiude la porta ai programmi che copiano i siti per le intelligenze artificiali. Tolta l'email personale dai dati di esempio.
- **FOSS v103 — in Home «Oggi e scadenze», un blocco solo.** Prova: `prova47.py`.
  - `scadenzeHomeHTML(tel)` (computer e telefono) sostituisce «Task in scadenza» e «Oggi»: in alto il calendario di oggi, sotto i lavori uno per uno con le subtask che scadono (max 6 lavori e 4 subtask per lavoro; «Altre N» e «Tutti i lavori» aprono il resto).
  - «Tutti i progetti» (di base, salvato in `localStorage.foss_hm_scad`): le subtask di tutti con una data (loro o della task), in ritardo e nei prossimi 14 giorni. «Le mie»: solo le mie, anche senza data.
  - `vociInScadenza(tutti)` usa la scadenza vera (giorno e ora della subtask, poi della task; senza data in fondo); `quandoVoce` scrive «Oggi · 20:00». Così anche Le mie task, FOSS mini e gli avvisi del computer hanno l'ordine giusto.
- **FOSS v102 e FOSS.chat 2.9.26 — FOSS mini per il Rabbit R1 (Android, schermo piccolissimo).** Prova: `prova46.py`.
  - *L'app*: `sviluppo/r1/` (`costruisci.sh` fa `foss-mini.apk`, pacchetto `team.foss.mini`). È solo un guscio: una WebView che apre https://foss.team con « FOSSmini/1» in fondo al nome del browser. Le pagine di foss.team restano dentro, i link esterni si aprono fuori; il tasto Indietro torna alla schermata di prima. Scritta in smali (niente Android SDK: Apktool + uber-apk-signer, firma di prova).
  - *Il sito*: con «FOSSmini» nel nome del browser (o `?mini=1`; `?mini=0` lo toglie) `render()` chiama `renderMini()`: Home (le mie task da spuntare + spazi), spazio (lavori), lavoro (task della fase o di tutte, subtask da spuntare con l'azione `check`), Le mie task, Avvisi; in basso Home, Task, Avvisi, Chat. Navigazione con `history.pushState` (`mv`, `miniVai`, azioni `mini-*`). Stessi dati, azioni e permessi di FOSS. CSS sotto `html.mini`.
  - *La chat*: su schermo più stretto di 340 px con «FOSSmini» si disegna larga 360 e si rimpicciolisce (meta viewport, in `sviluppo/chat/head.html`).
- **FOSS v101 — priorità delle subtask e «+» per gli spazi.** Prova: `prova45.py`.
  - Ogni subtask ha la sua priorità (`i.prio`: 'alta' / 'media' / 'bassa', si sincronizza da sola come gli altri campi della voce). Le azioni sono quelle della task (`prio-task`, `prio-task-set`) con `data-i`. Vuota («+ Priorità») compare solo passando il mouse sulla sua cella (vale anche per le task); c'è anche «Cambia la priorità…» nel menu della subtask, l'unico modo su tablet e telefono.
  - In Home, accanto a «I tuoi spazi di lavoro» (e a «I tuoi spazi» sul telefono), il «+» (`.hm-piu`, azione `nuovo-spazio`) crea un nuovo spazio su tutti gli schermi.
- **FOSS v100 — i soldi di un lavoro sono di chi l'ha creato.** Prova: `prova44.py`. SQL: `sviluppo/sql/soldi_privati.sql`. Edge `push` aggiornata (testi di `compenso` e `soldi_condivisi`).
  - *Chi li vede*: il titolare dell'archivio e chi ha creato il lavoro (`p.creatore`; il database lo scrive alla nascita e non lo lascia cambiare: trigger `fissa_creatore`). Funzioni lato pagina `padroneSoldi(p)`, `vedeSoldiDi(p)`, `scriveSoldiDi(p)`; `vedeSoldi()` resta solo per Home e Profilo e conta solo i lavori propri. Il ruolo «Collaboratore con soldi» e l'interruttore «Vedere i soldi» sono stati tolti (`pm.soldi` non apre più niente).
  - *Condividere*: nel pannello dei soldi, in alto a destra, «Condividi» (`modaleCondividiConti`, azioni `conti-cond`, `conti-cond-set`). Si sceglie fra chi lavora al progetto: Niente / Vede / Modifica, salvato in `conti.dati.condivisi = {uuid: 'vede'|'scrive'}`. Chi li ha in condivisione non può cambiare la condivisione (trigger `difendi_condivisi`). RLS di `conti`: `padrone_soldi()` o `condivisi_soldi()`.
  - *Avviso subito*: chi viene segnato in «Pagata a» o in «Fatturato da» riceve subito la notifica `compenso` (trigger `notifiche_conti`, con importo e lavoro; tocco → Profilo). Chi riceve i soldi in condivisione riceve `soldi_condivisi`. Nel Profilo, «Guadagnato lavorando insieme» mostra a parte anche i compensi con una data futura («In arrivo»).
- **FOSS v99 — la pagina del lavoro ridisegnata.** (Fatta da una chat di Claude senza accesso al repository: consegnata a mano, sorgenti con una patch.) Prova: `prova43.py`; `prova34.py` aggiornata (prima scorre, poi apre il menu).
  - *Schede* sopra il lavoro (`.lav-tabs`, azione `tab-lavoro`, variabile `tabLavoro`): Attività, Timeline, File, Note, Budget (solo per chi vede i soldi, `vedeSoldi()`), Team. Le schede diverse da Attività mostrano solo dati che il lavoro ha già (`pannelloLavoro`). «Scheda» in alto apre come prima il riepilogo (`state.riep`).
  - *Riquadri con i numeri* (`kpiLavoroHTML`): avanzamento con anello (subtask fatte su tutte), task totali, subtask, da fare, in corso, completate.
  - *Task in tabella*: colonne Attività, Stato, Scadenza, Assegnata a, Priorità, Azioni (larghezze in `--tt-cols` su `.proj`). Nuovi campi della task (si sincronizzano da soli con `pezziDi`): `s.stato` ('corso' / 'fatta', usato quando le subtask non dicono il contrario: `statoTask`), `s.prio` ('alta' / 'media' / 'bassa'), `s.d` e `s.ora` (scadenza della task; se manca vale la prima fra le subtask aperte: `scadenzaTask`). Azioni: `task-spunta` (casella), `stato-task(-set)`, `prio-task(-set)`, `data-task(-ok)` / `togli-data-task` (`apriDataTask`), `espandi-tutto`, `menu-task` (apre il menu del tasto destro), `duplica-task`. Permessi in `PERM_AZIONE`, blocco in `PROTETTE`.
  - *Colonna di destra* (`infoLavoroHTML`, `.info-r`) da 1440 px in su: dettagli, team, file recenti (`rigaFileLavoro`, `menu-file`), note. Sotto i 1440 px la tabella prende tutto lo spazio.
  - *Barra delle fasi*: ogni fase dice quante task ha. Accanto al nome del lavoro lo stato (In corso / Completato / Bloccato, `.ph-stato`).
  - *Telefono* (≤820 px): le righe diventano carte, schede ferme in alto, riquadri su 3 colonne; priorità e scadenza si cambiano dal menu ⋯ della task.
  - Non aggiunti perché non c'è una funzione vera dietro: stella dei preferiti ed esportazione.
- **FOSS v98 — persone esterne, ora delle subtask, nuovo pannello dei soldi.** (Fatta da una chat di Claude senza accesso al repository: consegnata a mano, sorgenti con una patch.)
  - *Persone che non sono su FOSS*: in «Chi fa…» di una subtask e nel responsabile di una task si scrive un nome. Diventa un id `est_xxxxxxxx` con il nome in `p.esterni` {id: nome} (dati del lavoro). `U(id)` lo risolve (`esternoU`), `isEst(id)` lo riconosce; non entra in `p.team`, niente notifiche né email (il database considera solo id uuid: `ass_voce`, `notifiche_elementi`). `idEsterno(p, nome)` ritrova lo stesso nome senza doppioni; `nomiEsterniUsati()` li suggerisce.
  - *Ora della scadenza di una subtask*: `i.ora` («HH:MM», facoltativa) accanto a `i.d`; `dataVoce()` la mostra («Domani · 15:30»). «Data» apre sempre la finestra con giorno e ora (`apriDataVoce`; il calendario a comparsa della v95 non ha l'ora).
  - *Soldi del lavoro* (`modaleConti`): 4 riquadri (preventivo, incassato, da incassare, margine: stesse formule di `riassuntoConti`), preventivo, poi le sezioni Incassi, Collaboratori («Fatturati al cliente») e Spese con totale, righe con modifica ed elimina, informativa in fondo. «Fatturato da» e «Pagata a» sono caselle con suggerimenti (`sceltaPersona`, `vociChi`, `leggiChi`; tastiera e ARIA): una persona su FOSS resta `m.a` (come prima, la vede nel suo profilo con `miei_compensi`), un nome libero va in `m.an` (solo testo, nessun account). «Pagato ai collaboratori» nel Profilo conta anche i nomi esterni. Niente doppioni con il doppio tocco (`contiUltimo`). Prove: `prova42.py`, `prova31.py` e `prova40.py` aggiornate.
- **FOSS v97 — Home: fino a 10 spazi, grandi o piccoli.** In «I tuoi spazi di lavoro» se ne vedono fino a 10 (`MAX_SPAZI_HOME`, prima i grandi), gli altri dietro «Mostra altro». Ognuno sceglie quali spazi tenere come scheda grande e quali come icona piccola (`.hm-mini`): tasto con le frecce sulla scheda o sull'icona, tasto destro, menu ⋯ sul telefono (azione `hm-taglia`, `cambiaTaglia`). La scelta è personale, in `state.hmPiccoli`, salvata anche nel cloud (`spazio_lavoro.stato`). Prova: `prova41.py`.
- **FOSS v96 — «Data» su Safari e nell'app per Mac.** WebKit non apre il calendario di un campo nascosto con `showPicker()`: lì (`window.fossDesktop` o Safari) `scegliDataVoce` e `scegliDataConsegna` aprono la finestra col campo data, che sul computer prende subito il fuoco e salva con Invio. Prova: `prova40.py`.
- **FOSS v95 — la «Data» delle subtask non si perde più.** Prima il calendario era un campo nascosto (`.vd-in`) dentro la riga: se FOSS ridisegnava la pagina mentre sceglievi (un aggiornamento dal team, un salvataggio), il campo spariva e la data non si salvava. Ora `scegliDataVoce()`: sul computer il calendario a comparsa è un campo `#voceCal` attaccato al `<body>` e la data va alla subtask ritrovata per id; su tablet, telefono e iPad con trackpad si apre la finestra con il campo data (`apriDataVoce`). Prove: `prova40.py`, `prova34.py` aggiornata.
- **FOSS v94 — GIF e sticker nei commenti delle subtask.** Prova: `prova39.py` (telefono 390 e 360, computer).
  - Nella finestra dei commenti, accanto a graffetta e @, il tasto sticker apre un pannello con due schede: **GIF** (tendenze e ricerca da GIPHY con la funzione `gif` della chat, più «Le tue GIF» di FOSS.chat) e **Sticker** («I tuoi sticker» di FOSS.chat dalla tabella `chat_sticker` e i 12 della Goccia di FOSS). Un tocco manda subito; il testo che stai scrivendo resta.
  - Nel commento: `gif = {id, w, h}` (l'indirizzo `https://media.giphy.com/media/<id>/200w.mp4` lo ricostruisce `gifUrl`, mai dai dati) oppure `stk = {foss:'nome'}` / `stk = {path:'sticker/<uuid>/...'}` (controllato da `RE_STK_PATH`, indirizzo firmato con `urlStk`). Funzioni: `mediaCommento`, `disegnaPick`, `cercaGifCm`, `inviaMediaCommento`.
  - Il codice degli sticker della Goccia è copiato da `sviluppo/chat/js/11-emoji.js` dentro `STK_FOSS`: se cambi uno, cambia anche l'altro.
  - SQL `sviluppo/sql/gif_commenti.sql` (applicato): la notifica di un commento senza testo dice «🎞️ GIF» o «✨ Sticker».
- **FOSS v93 — i link restano nel browser.** Sul computer un link di foss.team non apre più l'app FOSS (prima i browser «collegati» la aprivano con `foss://`). `apri-app.js` ora pulisce soltanto. Prova: `prova38.py`.
- **FOSS v92 — lo spazio sul telefono.** Prova: `prova37.py` (telefono 390 e 360, tablet).
  - Dentro uno spazio non ci sono più saluto, «ti hanno taggato» e «Tocca a te» (erano di tutti gli spazi; la Home del telefono ha i suoi). Tolta `testataTelefono()`.
  - In cima: quanti lavori aperti, il tasto **Dettagli** e le viste **Colonne** (`colonneTel`, tre colonne strette nello schermo), **Elenco** (`elencoTel`, le tessere per stato) e **Agenda** (`agendaTel`: in ritardo, poi giorno per giorno con consegne e giornate di ripresa, oggi segnato, senza data, completati), più le Note. Sempre divise per stato: niente «Dividi per» sul telefono. La scelta sta in `localStorage` `foss_vista_tel`.
  - Le carte dello spazio non stanno più sotto ai lavori: **Dettagli** apre `pannelloDettagli()` (`.tel-det`, entra da destra, copre lo schermo; si chiude con la freccia, Esc o trascinandolo a destra). Stato in `dettTel`.
  - «A che punto siamo» tolto dalle carte dello spazio (anche su tablet e computer).
- **FOSS v91 + FOSS.chat 2.9.25 — controllo completo** su telefono, tablet (verticale e orizzontale, a tocco) e computer. Prove: `prova34.py`, `prova35.py`, `prova36.py`.
  - **Date su tablet.** Prima c'era un campo data invisibile aperto con `showPicker()`, che su iPad non si apre. Ora:
    - sul tocco il campo `.vd-in` copre la «Data» e si tocca direttamente;
    - su iPad/iPhone, e dove manca `showPicker`, si apre la finestra `apriDataVoce()`;
    - la consegna, sul tocco, si cambia nella finestra con il campo data (`suTocco()`);
    - nel menu della subtask c'è «Aggiungi/Cambia la scadenza»: sul telefono è l'unico modo per mettere una data.
  - **Conferme.** `toast()` torna a mostrare anche le conferme «ok», e può avere un tasto (`azione`). Eliminando subtask, task, eventi e voci dei soldi compare **Annulla** (prima c'era «Ctrl+Z», che sul tocco non c'è).
  - **Soldi del lavoro.**
    - «Fatto» non perde più in silenzio un importo scritto ma non aggiunto, o un preventivo cambiato e non salvato: lo dice e lascia la finestra aperta.
    - Una voce tolta si rimette con Annulla.
  - **Scheda del lavoro.** Cliente, inizio, consegna e luogo si toccano per cambiarli (`.rp-kv.mod`).
  - **Scheda dello spazio sotto i 1280 px** (tablet): si apre sopra i progetti dalla linguetta e parte chiusa (`schedaStretta()`, `sessionStorage` `foss_scheda_stretta`).
  - **Calendario sul telefono.** Prima era tagliato a destra: ora ha colonne `minmax(0,1fr)`, i nomi dei giorni corti e la testata su due righe.
  - **Parole e tasti.**
    - «Dividi per: Stato» anche sul telefono.
    - «Segna tutte come lette».
    - «N in ritardo · M in scadenza» detti separati (`testoScad()`).
    - Il secondo «Scheda» in un lavoro su tablet ora si chiama «Dettagli».
    - Le ✕ di obiettivi e colori si vedono sul tocco.
    - I tasti piccoli hanno un'area più grande sul tocco.
    - Esc chiude «Nuovo spazio».
  - **Chat.**
    - Gli effetti (coriandoli, eco…) non partono se c'è una finestra aperta, stanno sotto le finestre (z-index 45) e le copie dell'eco si tolgono comunque dopo pochi secondi. Era il «messaggio sotto il cursore» di «Inquadra la foto».
    - Lo sfondo dietro le finestre è più scuro.
    - Esc chiude solo la finestra in cima (`foglio()` e il ritaglio ascoltano in cattura e fermano il tasto).
    - Il menu dei propri messaggi resta nello schermo.
    - Quando la casella cresce, l'ultimo messaggio resta visibile (`tieniFondoSeCresce()`).
    - Con le info aperte tra 900 e 1280 px il pannello è più stretto, e la durata dei vocali sta su una riga.
    - Tasti più grandi sul tocco.
    - «Immagine del gruppo aggiornata/tolta».
    - Rispondendo sparisce «N messaggi non letti».
- **FOSS.chat 2.9.24** — cancellati dal database i 3 vecchi avvisi «… ha cambiato l'immagine del gruppo» del 1 dicembre 2026. La chat non mostra più avvisi di questo tipo, nemmeno se un dispositivo li aveva già caricati (`FOTO_GRUPPO_VECCHIO` in `msgVisibili()`).
- **FOSS.chat 2.9.23** — (1) Scaricando o aprendo un file, sull'icona gira la rotellina e poi compare la spunta; sul file c'è «Scaricato N volte» (`chat_messaggi.scaricato`, che cresce con `chat_scaricato()`). (2) Cambiare o togliere l'immagine del gruppo non scrive più il messaggio in chat. (3) L'immagine del gruppo si inquadra prima di caricarla (`js/31-ritaglio.js`: si trascina, si ingrandisce con il cursore, la rotella o due dita) e c'è «Cambia inquadratura». Inoltre `chat_sistema()` scrive con `chat.interno`, quindi nelle chat con il lavoro finito si possono di nuovo cambiare il nome e la descrizione del gruppo. SQL in `sviluppo/sql/chat_2_9_23.sql`, prova in `prova33.py`.
- **v90** — la card «Incassi totali» nella Home è più piccola: circa 280 px di larghezza e la cifra a 22–28 px. Tolto il sottotitolo sotto il saluto.
- **v89** — nel saluto della Home il nome torna a capo dopo la virgola («Buonanotte,» e sotto «Davide»). Il sottotitolo ha una leggera ombra, così si legge anche sui paesaggi chiari.
- **v88** — **nuovo saluto della Home sul computer** (`renderSpazi()`). Lo sfondo resta il paesaggio di sempre. A sinistra ci sono l'etichetta «👋 Bentornato», il saluto, che cambia con l'ora e usa il nome di chi è entrato, e il sottotitolo «Ecco cosa sta succedendo nei tuoi spazi di lavoro.». A destra c'è la card **Incassi totali** (`cardIncassi()`) con il menu Ultimi 3, 6 o 12 mesi. Il periodo scelto si ricorda sul dispositivo (`foss_periodo_home`) e cambiandolo si aggiorna solo la cifra. La cifra mostra gli incassi dei lavori per il titolare e i compensi per gli altri (`miei_compensi()`). **Tolti l'orologio e la data.** Niente grafici, percentuali o confronti. Sul telefono resta la cifra piccola sotto il saluto, con lo stesso periodo. Prova: `prova32.py`.
- **v87** — **Fatturato dai collaboratori al cliente**: una sezione nella finestra dei soldi del lavoro (`conti.dati.dirette`, ogni voce con il collaboratore `a`, che è obbligatorio). Queste voci non entrano in incassato, spese e margine. `miei_compensi()` le restituisce al collaboratore insieme alle spese pagate a lui. Nel Profilo di chi paga compaiono a parte, sotto «Pagato ai collaboratori». SQL aggiornato in `sviluppo/sql/compensi.sql`, prova in `prova31.py`.
- **v86** — nella Home, accanto al saluto, una cifra piccola: quanto si è incassato negli **ultimi 12 mesi** (`boxIncassi()`). Il titolare vede gli incassi di tutti i lavori; gli altri vedono i compensi segnati per loro, letti con `miei_compensi()`. È solo il numero con «ultimi 12 mesi» sotto, senza grafico. Se non ci sono soldi da mostrare non compare. Toccandola si apre il Profilo. Prova: `sviluppo/test/app/prova32.py`.
- **v85** — **compensi ai collaboratori**. In una spesa c'è **Pagata a**: si sceglie la persona, che viene salvata nel campo `a` della spesa dentro `conti.dati.spese`. Nel Profilo di chi paga c'è la carta «Pagato ai collaboratori», calcolata dai conti locali. Nel Profilo di chi è stato pagato c'è «Guadagnato lavorando insieme», che si legge con `miei_compensi()` (SECURITY DEFINER): restituisce solo le sue spese, cioè giorno, importo, nome del lavoro e chi ha pagato, senza note. Entrambe hanno un grafico a colonne con i periodi 30 giorni, 3 e 6 mesi, 1, 2 e 4 anni. Incassi e spese si **correggono** con la matita, senza cancellarli. SQL in `sviluppo/sql/compensi.sql`, prova in `sviluppo/test/app/prova31.py`.
- **FOSS.chat 2.9.22** — **«LAVORO FINITO»**: chi amministra un gruppo (o l'amministratore di FOSS) lo segna dal menu della chat. Accanto al nome compare l'etichetta verde (sul telefono sotto al nome), al posto della casella c'è «Lavoro finito · la chat è chiusa» con **Riapri**, e il database non accetta più messaggi (`chat_lavoro_finito()`, colonne `finito_il`/`finito_da`, SQL in `sviluppo/sql/lavoro_finito.sql`). Dopo la chiusura si sceglie se lasciarla tra le chat o spostarla nei **Lavori completati**, una sezione in cima all'elenco; usa l'archivio personale `chat_membri.archiviata`, quindi ognuno decide per sé. Prova: `sviluppo/test/app/prova30.py`.
- **FOSS.chat 2.9.21** — «in linea» e «sta scrivendo» su canali **privati** del tempo reale (prima erano pubblici: li poteva ascoltare chiunque avesse la chiave pubblica). La presenza è sul canale `fosschat-presenza`, riservato a chi ha un profilo. Il «sta scrivendo» parte con la funzione `chat_scrivo()` del database, che lo manda solo agli altri membri della chat, ognuno sul suo canale `fosschat-scrive:<id>`. Regole in `sviluppo/sql/canali_privati.sql`, prova in `sviluppo/test/app/prova29.py`.
- **v84** — **immagini e file nella scheda dello spazio** (carta «Immagini e file»): stesso archivio `allegati` dei lavori, cartella `<org>/spazi/<id spazio>/`; li vede chi vede lo spazio, li carica chi può modificare gli spazi (`carica_allegato_ok()`), li toglie chi li ha caricati o il titolare. SQL in `sviluppo/sql/allegati_spazio.sql`. Pulizia dell'aspetto: riquadri del Profilo che non si schiacciano più; sul telefono tasto «Scheda» piccolo nella barra delle fasi, saluto intero in Home e via i quattro numeri (come sul computer dalla v82); colonne della bacheca che si adattano quando la scheda dello spazio è aperta, viste su una riga sola, fondo delle carte dei progetti che va a capo invece di tagliarsi; tolta la scritta «NUOVO» accanto a FOSS.chat. Prove in `sviluppo/test/app/prova29.py`.
- **v83** — un lavoro appena messo nel cestino non ricompare più per un attimo: finché il server non l'ha cancellato (o per 30 secondi) FOSS ignora gli aggiornamenti arrivati in ritardo e le riletture (`appenaTolto()` in `index.html`).
- **FOSS.chat 2.9.20** — nella chat «Richieste dal sito» non si può scrivere in nessun modo (nemmeno inoltrando o rispondendo da un avviso); data della richiesta nel messaggio e nell'oggetto della mail.
- **FOSS.chat 2.9.19** — le richieste dal modulo di contatto di davidemorabito.com arrivano anche nella chat «Richieste dal sito» (solo avvisi, non si risponde), con la notifica; le email nei messaggi si toccano.
- **FOSS.chat 2.9.16** — niente più «rimbalzo» quando si manda un messaggio dall'iPhone: la casella dove si scrive non viene più ricreata a ogni invio (dettagli in `sviluppo/FOSS-CHAT.md`).
- **v82** — tolti dalla Home i quattro riquadri numerici (progetti attivi, task aperte, consegne, collaboratori).
- **v81** — invito ad accendere gli avvisi per tutti (anche nel browser); scheda dello spazio
  richiudibile e più stretta sugli schermi medi; versione nel Profilo; controllo automatico di FOSS;
  indici e una regola del database ottimizzati.
- **v80** — il fumetto per commentare task e subtask è sempre visibile (prima compariva solo passandoci
  sopra col mouse).
- **v77–v79** — scheda dello spazio di lavoro accanto ai progetti (a destra, larga circa il 44% della
  finestra, carte su più colonne), sotto ai progetti sul telefono; interruttore in Modifica spazio.
- **v75** — Content-Security-Policy; lettura a blocchi oltre i 1000 progetti.
- **App 1.0.6** — corretta la fascia vuota quando la finestra viene ingrandita.

---

## 15. Creare una piattaforma gemella per un cliente

Tutto in [`NUOVA-PIATTAFORMA.md`](NUOVA-PIATTAFORMA.md): un comando copia il progetto con un altro nome,
dominio, colore e database, senza nessun dato di FOSS; un'azione di GitHub esporta la struttura del
database.

## 16. Problemi già visti e come si riconoscono

| Sintomo | Causa | Cosa fare |
|---|---|---|
| Una modifica non si vede dopo la pubblicazione | pagina vecchia ancora aperta (l'app per computer resta aperta nella barra) | ricaricare (Ctrl+R) o uscire del tutto dall'app e riaprirla |
| In prova locale un'impostazione «non funziona» | il `localStorage` conserva le prove di prima | svuotarlo (`localStorage.clear()`) e ricaricare |
| Messaggi con file bloccati, errore 2201B | regex Postgres con `{n,m}` oltre 255 | usare al massimo `{1,250}` |
| Il controllo della chat su GitHub fallisce solo su `prova22` | microfono finto instabile | rilanciare il controllo |
| Elenco progetti incompleto con tanti lavori | lettura senza `tutteLeRighe` (limite di 1000 righe) | passare sempre da `tutteLeRighe` con un `.order()` |
| Una libreria esterna non si carica | la CSP non ammette quel sito | aggiungerlo alla CSP in testa alla pagina |
| Download dal NAS che non partono nel browser | intestazioni CORS del server | `nas/server.mjs` deve rispondere con `Vary: Origin`; riavviare il container |
