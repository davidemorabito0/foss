# FOSS.chat — passaggio di consegne

Questo file serve a chi continua a sviluppare FOSS.chat (la chat del team stile WhatsApp dentro
FOSS) in un'altra conversazione. Fino all'11 novembre 2026 la chat è stata sviluppata in una
conversazione separata da quella del gestionale: da qui in poi si lavora tutto in un'unica chat.
Leggilo tutto prima di toccare la chat.

---

## 1. Dove sta cosa

| Cosa | Dove |
|---|---|
| App pubblicata | `https://foss.team/chat.html` (GitHub Pages, repo `davidemorabito0/foss`, ramo `main`) |
| **Sorgenti della chat** | `sviluppo/chat/` — `head.html`, `chat.css`, `body.html`, `js/*.js`, `fine.html` |
| Costruzione | `python3 sviluppo/chat/build.py` → riscrive `chat.html` nella radice del sito |
| Copia locale delle funzioni SQL | `sviluppo/sql/` (`chat_01.sql`, `chat_02.sql` = prima versione; `fosschat_2_funzioni.sql` = funzioni attuali) |
| Funzioni edge | `sviluppo/edge/push/` (avvisi push), `sviluppo/edge/gif/` (GIPHY) |
| Prove | `sviluppo/test/db/` (database) e `sviluppo/test/app/` (app nel browser) |
| Server dei media sul NAS | `nas/server.mjs`, `nas/avvio.sh`, `nas/docker-compose.yml` |
| Service worker comune | `sw.js` (stesso file per FOSS e per la chat) |
| Database | Supabase, progetto `suqpteanvnvvmfujlevi` |

**Regola d'oro: `chat.html` non si modifica mai a mano.** È un file generato: si cambia il
sorgente in `sviluppo/chat/`, poi si lancia `build.py`. Una modifica fatta direttamente in
`chat.html` viene cancellata alla build successiva.

Il JS è un'unica funzione chiusa `(function(){ ... })()`: i file in `js/` vengono incollati in
ordine alfabetico, quindi l'ordine dei numeri conta (`01-base.js` per primo, `99-via.js` per
ultimo). In `chat.css` la riga `</style>\n</head>` deve restare **in fondo al file** (la build
attacca il body subito dopo).

### I moduli JS

| File | Contenuto |
|---|---|
| `01-base.js` | stato `S`, costanti (`VERSIONE`, `MEDIA_NAS`, `MAX_FILE`), icone `I`, utilità (`esc`, `el`, `$`, `toast`, `conferma`, `nomeDi`, `nomeMsg`, `avatar`, `avatarMsg`, `colore`…) |
| `02-dati.js` | Supabase: caricamenti, realtime (`arrivaMessaggio`), letture, caricamento file (`caricaFile` → NAS, ripiego su bucket `chat`), avvisi del browser |
| `03-lista.js` | elenco delle chat (colonna sinistra) |
| `04-conv.js` | la conversazione: `msgHTML`, `bollaHTML`, raggruppamento, date, formattazione testo |
| `05-scrivi.js` | barra di scrittura, invio, vocali (registrazione e ascolto) |
| `06-media.js` | foto/video/file: preparazione (`prepara`), miniature, visore |
| `07-effetti.js` | effetti tipo iMessage |
| `08-editor.js` | editor foto |
| `09-pin.js` | blocco chat con PIN a 4 cifre |
| `10-pannelli.js` | info chat/gruppo, impostazioni |
| `11-emoji.js` | emoji, sticker, GIF (GIPHY via funzione `gif`) |
| `115-sfondo.js` | sfondi |
| `12-app.js` | avvio, tutti i click (`data-a="..."`), menu della chat (`menu-conv`) |
| `13-menu.js` | menu del messaggio (tocco lungo / clic destro) |
| `14-modifica.js` … `21-importanti.js` | funzioni di FOSS.chat 2: modifica, menzioni, fissati, sondaggi, lavori di FOSS, invio programmato/promemoria, colpetto, importanti |
| `22-importa.js` | **importazione di una chat esportata da WhatsApp** (lettore .zip, lettore del testo iPhone/Android, «chi è chi», caricamento a blocchi, annulla) |
| `99-via.js` | partenza |

---

## 2. Database (Supabase)

**Tabelle della chat:** `chat_conversazioni`, `chat_membri`, `chat_messaggi`, `chat_reazioni`,
`chat_letture`, `chat_nascosti`, `chat_pin`, `chat_presenza`, `chat_programmati`,
`chat_promemoria`, `chat_sticker`, `chat_voti`, `chat_importanti`. Impostazioni personali in
`profili.chat_cfg`. File nel bucket privato `chat` (quando non vanno sul NAS).

**Funzioni principali (RPC):** `chat_elenco`, `chat_apri_privata`, `chat_crea_gruppo`,
`chat_aggiungi`, `chat_togli`, `chat_esc`, `chat_modifica_gruppo`, `chat_letto`, `chat_modifica`,
`chat_elimina`, `chat_fissa`, `chat_vota`, `chat_chiudi_sondaggio`, `chat_blocca`,
`chat_imposta_pin`/`chat_verifica_pin`/`chat_reimposta_pin`, `chat_lavori`, `chat_crea_lavoro`,
`chat_importa`, `chat_importa_annulla`; dal lato FOSS `foss_completa_da_chat`,
`chat_gruppo_lavoro`, `chat_lavoro_c_e` (queste ultime due fatte dalla chat del gestionale: il
tasto «Crea chat / Entra in chat» del lavoro).

**Cose da sapere prima di cambiare il database:**

- **La verità è il database in produzione, non i file `.sql`.** La copia locale può restare
  indietro. Prima di riscrivere una funzione, leggila com'è adesso:
  `select pg_get_functiondef('public.nome_funzione(...)'::regprocedure);`, modifica quella e
  aggiorna anche `sviluppo/sql/fosschat_2_funzioni.sql`.
- **Due trigger su `chat_messaggi`:**
  - `chat_prima_del_messaggio` (BEFORE INSERT): mette `creato_il = clock_timestamp()`,
    `autore = auth.uid()` e controlla ogni tipo di messaggio (testo, sondaggio, lavoro,
    colpetto, file con `path`/`url`).
  - `chat_dopo_il_messaggio` (AFTER INSERT): aggiorna `ultimo_il` e le letture, poi manda i
    push via `pg_net` alla funzione edge `push` (chiave VAPID nel Vault, segreto `foss_vapid`).
- **Due interruttori interni (GUC)**, accesi solo dentro funzioni `security definer`:
  - `chat.interno = '1'` permette di scrivere a nome di un altro: lo usa l'orologio per i
    messaggi programmati.
  - `chat.importa = '1'` tiene la data e l'autore dei messaggi importati da WhatsApp e salta
    avvisi e letture. Lo accende solo `chat_importa`, e il trigger ricontrolla comunque che chi
    importa sia amministratore di FOSS e membro della chat.
- **Regex di Postgres:** le ripetizioni `{n,m}` arrivano al massimo a 255. `{1,300}` dà errore
  2201B e blocca tutti i messaggi con file (è già successo). Per gli URL si usa `{1,250}`.
- **Orologio:** il cron `fosschat-orologio` gira ogni 20 secondi (`chat_orologio`: programmati e
  promemoria); `fosschat-pulizia-orologio` gira di notte.
- **Amministratore di FOSS:** `e_admin_foss()` (tabella `admin_foss`). Oggi l'import da WhatsApp
  è riservato a lui.
- **Regole di sicurezza (RLS):** un messaggio lo legge solo chi è nella chat (`chat_membro`); si
  scrive solo come se stessi e mai di tipo `sistema`. Tutto il resto passa da funzioni
  `security definer` che controllano chi chiama. Le funzioni nuove vanno chiuse:
  `revoke execute ... from public, anon; grant execute ... to authenticated;`.
- Le migrazioni della chat si chiamano `fosschat_*` (ultima: `fosschat_importa_whatsapp`).

### Messaggi importati da WhatsApp

Hanno `media.importato = {n: nome su WhatsApp, k: chiave anti-doppione, da: chi ha importato,
l: lotto}`. Se l'autore WhatsApp non è collegato a nessuno su FOSS, `autore` è `null` e in chat
si mostra `importato.n` con un'iniziale colorata (`importatoDa`, `chiaveAutore`, `nomeMsg`,
`avatarMsg` in `01-base.js`). C'è un indice su `(conv_id, media->'importato'->>'k')`. Quando un
messaggio importato arriva in diretta non suona e non conta come non letto: la chat si ricarica
da capo (`arrivaImportato`).

---

## 3. Funzioni edge

- **`push`** (versione 10, `verify_jwt` spento perché la chiama il database):
  `sviluppo/edge/push/index.ts` + `webpush.js`. Serve sia FOSS sia la chat (tipo `fosschat`).
  Negli avvisi della chat passano la foto di chi scrive (`foto`/`foto_chat`) e l'anteprima della
  foto (`img`/`img_url`).
- **`gif`** (`verify_jwt` acceso): cerca su GIPHY. La chiave sta nel segreto `GIPHY_KEY`, non nel
  codice.
- **I segreti li inserisce Davide.** Chiavi API e token non si scrivono mai al suo posto: gli si
  dice dove incollarli.

---

## 4. Server dei media sul NAS

- NAS QNAP TS-464 in casa (`192.168.1.25:8080`). In Container Station c'è l'app **«fosschat»**:
  un solo container `node:22-alpine` con comando
  `wget -qO /tmp/avvio.sh https://foss.team/nas/avvio.sh && exec sh /tmp/avvio.sh`, volume
  `/share/FOSSchat:/data`, variabili `PUBBLICO=https://media.foss.team` e `CF=<comando
  cloudflared incollato da Davide>`.
- Si raggiunge da fuori con il tunnel Cloudflare `fosschat-nas`: `media.foss.team` →
  `http://localhost:8080`.
- In `01-base.js`: `MEDIA_NAS = 'https://media.foss.team'`. Limite di 2 GB a file sul NAS e 50 MB
  sul bucket Supabase. Se il NAS non risponde, `caricaFile` ripiega da solo sul bucket `chat`. Se
  un file già caricato non arriva, la chat mostra «Il server dei media sembra offline» con il
  tasto Riprova.
- `avvio.sh` legge il token del tunnel con `grep -oE 'eyJ[A-Za-z0-9_=-]+'`: così funziona anche
  quando Davide incolla il comando intero.
- Per aggiornare il server basta pubblicare `nas/server.mjs`/`avvio.sh` e riavviare il container
  (lo scarica a ogni avvio).

---

## 5. Avvisi e notifiche

- **Service worker** `sw.js`, cache `foss-guscio-vNN`. A ogni pubblicazione che tocca la chat o FOSS
  si **alza il numero** (il numero attuale è in cima a `sw.js`).
- Il SW non mostra l'avviso se la chat è già aperta e in primo piano (`chatDavanti()`; su
  Safari non è affidabile, quindi lì l'avviso arriva sempre).
- **Nel browser:** numero nel titolo della scheda e avvisi a comparsa in basso (stile WhatsApp
  Web). Si chiudono da soli quando la chat viene letta (`chiudiAvvisi`, `pulisciAvvisi`).
- **Ancora da provare dal vivo:** il push vero sul telefono. Davide non ha ancora attivato
  «Avvisi su questo dispositivo», quindi non ha dispositivi registrati.

---

## 6. Come si prova (obbligatorio prima di consegnare)

Davide vuole **prove vere con esito positivo**, non «dovrebbe funzionare».

1. **Database** (Postgres finto in memoria, PGlite):
   `cd sviluppo/test/db && npm install && node prova.mjs`. Oggi: 122 prove riuscite, 0 fallite.
   Il file `prelude.sql` simula il necessario di Supabase (auth, profili, `admin_foss`…), poi
   carica `../../sql/fosschat_2_funzioni.sql`. Ogni funzione nuova va aggiunta lì con le sue prove.
2. **App nel browser con un Supabase finto** (Playwright + Chrome):
   - servire la radice del sito: `python3 -m http.server 8123` (dalla cartella del repo);
   - poi `python3 sviluppo/test/app/prova7.py` (menu e reazioni), `prova8.py` (modifica,
     telefono), `prova9.py` (FOSS.chat 2), `prova11.py` (avvisi), `prova13.py` (import da
     WhatsApp: 24 controlli).
   - `mock-supabase.js` sostituisce supabase-js. Se servono RPC nuove, vanno aggiunte nel suo
     oggetto `RPC`. Gli screenshot finiscono in `sviluppo/test/app/shot/`.
3. **Dal vivo** su foss.team con Claude in Chrome (scheda di Davide, già collegato):
   - creare un gruppo di prova con dentro solo Davide, provare lì, controllare il risultato
     nel database con SQL e poi cancellare il gruppo;
   - **mai** provare nelle chat vere con le altre persone.
   - Il vecchio gruppo «Prova FOSS.chat (Claude)» è rimasto senza membri: Davide ne è uscito.
   - Nota: dentro l'estensione `fetch` verso `media.foss.team` fallisce per un limite
     dell'estensione, ma le immagini si caricano. Si controlla con `img.naturalWidth`.

---

## 7. Pubblicare

1. `python3 sviluppo/chat/build.py`
2. Alzare la versione della cache in `sw.js`.
3. Lanciare le prove (sezione 6).
4. `git pull` di `main` prima di tutto (ci lavorano due conversazioni), commit, `git push` su
   `main`. GitHub Pages pubblica in circa un minuto.
5. Se c'è una migrazione: prima il database, poi l'app. Altrimenti l'app nuova chiama funzioni che
   non esistono ancora. L'assistente può chiedere conferma a Davide per toccare la produzione;
   lui ha detto di procedere.

---

## 8. Cosa c'è già (in breve)

L'elenco completo è nel `README.md` del sito, sezioni «FOSS.chat» e «FOSS.chat 2».

- Chat private e gruppi tra persone dei propri team, stesso account di FOSS.
- Messaggi, risposte, reazioni, inoltro, eliminazione, modifica entro 15 minuti.
- Menzioni `@nome`/`@tutti`, fissati, sondaggi, invio programmato, invio senza suono,
  «Ricordamelo», importanti, selezione multipla.
- Foto (con editor), video, vocali con onda, documenti, sticker, GIF (GIPHY), effetti tipo iMessage.
- Formattazione `*grassetto*`/`**grassetto**`, `_corsivo_`, link.
- Lavori di FOSS in chat: `#lavoro` come scheda viva e «Crea un lavoro di FOSS» dalla chat
  (nasce in FOSS e si completa con `foss_completa_da_chat`). In più il gruppo del lavoro creato
  da FOSS (`chat_gruppo_lavoro`).
- Colpetto, blocco chat con PIN, silenzia, blocca, svuota, archivia.
- Grafica desktop simile a WhatsApp Web; tema chiaro e scuro.
- Avvisi push e del browser con foto di chi scrive e anteprima.
- File sul NAS (`media.foss.team`) con ripiego su Supabase.
- **Import da WhatsApp** (solo amministratore di FOSS): .zip o .txt da iPhone e Android, in
  italiano e in inglese. Si sceglie «chi è chi» (nome WhatsApp → persona FOSS, oppure tieni il
  nome, oppure non importare). I messaggi entrano con la loro data e senza avvisi, non si doppiano
  se si reimporta, e l'importazione si può annullare.

---

## 9. Ancora aperto

- Provare dal vivo il push sul telefono (serve che Davide attivi gli avvisi su un dispositivo).
- Provare dal vivo la creazione di un lavoro dalla chat. Finora è stata provata solo con
  annullamento, senza scrivere davvero.
- I vocali di WhatsApp sono `.opus`: su Chrome e Android si sentono, sugli iPhone con iOS vecchi
  forse no (non provato).
- Il gruppo vuoto «Prova FOSS.chat (Claude)» si può cancellare quando Davide lo chiede.

---

## 10. Come lavorare con Davide

- Italiano, del tu, risposte brevi ma educate, prima la risposta.
- Una sola strada consigliata, non menu di opzioni. «vai», «procedi» e «via» vogliono dire: esegui.
- Il lavoro lo fa l'assistente (migrazioni, pubblicazione, prove), non gli si passano i passaggi.
  Lui non programma: niente spiegazioni tecniche.
- Si consegna solo a lavoro finito e provato, con le prove positive. Niente consegne a metà.
- Detta a voce: gli errori di trascrizione si interpretano dal contesto.
- File in chat solo se li chiede. Sul suo PC si toccano solo le cartelle che ha collegato.

---

## 11. Aggiornamenti dopo il passaggio (chat del gestionale, 11-12 novembre 2026)

- **2.1 Temi colore di FOSS** (`colori` in `profili.chat_cfg`, predefinito `brand`): regole `:root[data-colori=…][data-tema=…]` in fondo a `chat.css`, generate dai temi del sito (Autunno e Limoni ritoccati solo nella chat: Autunno marrone scuro, Limoni giallo limone e verde foglia). Variabili nuove: `--pieno`/`--su-pieno` (tasti pieni), `--verde-ios`, `--cit-mio`, `--su-verde`. Il visore si chiude toccando fuori dalla foto.
- **2.2 Tempo reale che si ricollega da solo** (`02-dati.js`: `riavviaTempoReale`, `controllaTempoReale`, `canaliVivi`): al ritorno sulla chat, quando torna la rete, su errore del canale, al rinnovo dell'accesso e con un controllo leggero ogni 20 s. Prova: `prova15.py`.
- **2.3** (`prova16.py`):
  - grandezza del testo: moltiplicatore `--tk` (vale anche sul telefono, lista e campo di scrittura);
  - «Rendi privata» / «Togli privata» (era «Blocca chat»): chiede sempre il codice;
  - **Super notifica** (solo `e_admin_foss`): menu del messaggio → Altro → Super notifica. Funzione edge `chat-supernotifica` (`sviluppo/edge/supernotifica/`), tabella `chat_super_notifiche` (una volta per messaggio, 20 al giorno). Usa `RESEND_API_KEY` come `avvisa-email`;
  - chat con te stesso: `chat_apri_privata(te stesso)` crea una privata con un solo membro (coppia `io:io`); in «Nuova chat» c'è «Nome (tu)».
- FOSS v72: barra in basso del telefono a tre voci (Home, Chat, Profilo) come quella della chat.
- **2.4 Idee di MSN** (`js/24-msn.js`, `prova17.py`):
  - messaggio personale (`chat_cfg.frase`, 140 caratteri): sotto il nome in testata, in «Nuova chat» e nelle info;
  - cornice della foto a scelta (`chat_cfg.cornice`, elenco `CORNICI` in `01-base.js`, classi `.av.cr-*`), la vedono tutti: `chat_contatti`/`chat_persone` restituiscono `frase` e `cornice`;
  - «è appena entrato»: avviso in basso (in alto sul telefono) con suono quando un collega entra, una volta ogni 15 minuti per persona (`notaEntrati`, si spegne in Impostazioni);
  - sfondi animati (`chat_cfg.vivo`: bolle, stelle, neve, lucciole, coriandoli) su canvas dietro ai messaggi; col colpetto fanno un salto (`vivoScossa`). Fermi con «riduci movimento».
- **2.5 Trillo** (colpetto): suono forte `suonoTrillo` (tre ronzii + campanello, con limitatore), lo sente chi lo riceve e chi lo manda; l'audio si sblocca al primo tocco sulla pagina.
- **2.6 Colori del gruppo** (`js/25-stile.js`, `prova18.py`): colonna `chat_conversazioni.stile` = {primario, secondario, palette}; li cambia solo chi ha creato il gruppo (se è uscito, un amministratore) con `chat_stile_gruppo(conv, stile)`, che scrive anche il messaggio di sistema. `chat_elenco` restituisce `stile`. Primario = accenti e tasti, secondario = bolle dei propri messaggi, palette = una delle 10 (`PALETTE`) disegnate in SVG come sfondo. Valgono per tutti, sopra al tema; uno sfondo personale scelto per quella chat resta più forte.
- **2.6.1** iPhone dall'icona: `--alto` (altezza della tastiera) si usa solo quando la tastiera c'è davvero; prima la pagina restava corta della barra di stato (`prova19.py`).
- **2.7** (`prova20.py`): i suoni della chat sono «di contorno» (`navigator.audioSession.type = 'ambient'`, motore audio sospeso dopo ogni suono) e non fermano Spotify; i vocali usano `playback` mentre suonano. File non partiti: sotto la bolla «Non inviato · Riprova» (anche documenti e vocali), caricamento fermo per 45 s interrotto da solo, anello/giro toccabile per fermarlo, riprova automatica quando torna la rete.
- **2.7.1** microfono: prima di `getUserMedia` la sessione audio passa a `play-and-record` (con `ambient` l'iPhone nega il microfono), poi torna `ambient`; se il microfono è negato, `spiegaMicrofono` mostra dove sbloccarlo (iPhone, Android, computer). Prova: `prova21.py`.
- **2.7.2** vocali: il pallino scorre con `requestAnimationFrame`; la durata usata è quella salvata (`media.dur`) quando quella dichiarata dal file non torna (l'iPhone dichiara durate sbagliate); l'onda si calcola dal file registrato (`ondaDalFile`), e i vocali vecchi con onda piatta la ricalcolano mentre li ascolti. Prova: `prova22.py`.
- **2.7.3** iPhone dall'icona (correzione vera della fascia vuota): la pagina crede di essere alta come lo schermo meno la barra di stato. `--schermo` = altezza vera (su iPhone in modalità icona `screen.height`), usata da html, body e #app; `--alto` solo con la tastiera aperta. Prova: `prova23.py` (con la versione vecchia fallisce: 873 invece di 932).

### 2.7.4 / FOSS v73 — fascia vuota in basso sull'iPhone (app dall'icona)
- Causa vera (iOS 26, bug WebKit 301108): se la pagina è più corta dello schermo, l'app aperta dall'icona viene disegnata più corta della barra di stato. Allungare la chat (2.7.3, `--schermo`) era sbagliato: iOS taglia comunque al bordo corto e le etichette della barra sparivano. Tolto.
- Soluzione (frappe-ui #1284/#1289, verificata nel simulatore iOS 26.2): `html{min-height:min(100lvh, calc(100% + env(safe-area-inset-top)))}` solo dall'icona (`display-mode: standalone` o classe `html.da-icona` messa da uno script nel `<head>`). In chat `html` non è più `position:fixed` (solo `body`).
- Le chat finiscono sopra la barra (`.lato` con spazio in basso); in FOSS `--nav-h` conta anche il bordo del telefono.
- Prova: `sviluppo/test/app/prova24.py` (sostituisce prova23).

### 2.7.5 — due icone separate sul telefono
- La chat ha il suo manifest `manifest-chat.json` (id e start_url `./chat.html`, nome FOSS.chat, icone `chat-icona-*.png` nella radice, condivisione da altre app). `manifest.json` di FOSS ha ora `"id": "./"`.
- Prima la chat usava il manifest di FOSS (start_url `./`) e l'icona aperta portava a FOSS.
- Sorgente dell'icona: `sviluppo/chat/chat-icona.svg` (il LOGO della chat).

### 2.8.1 — le date in alto non si accavallano più
- I separatori dei giorni (`.giorno`) non sono più `position:sticky` (si incollavano tutti in cima, uno
  sull'altro). Mentre scorri compare una sola data in alto (`#dataFluttua`, `mostraDataFluttua` in
  `04-conv.js`), quella del primo messaggio che vedi, e sparisce da sola dopo 1,3 s (come WhatsApp).

### FOSS — copertine degli spazi (13 novembre 2026)
- In Safari e nell'app per computer l'icona degli spazi di lavoro nella Home era tagliata: la copertina (`.hm-spc .cop`) restava larga
  e alta zero perche' la scheda (un `<button>`) allinea i figli a sinistra (`align-items:flex-start`). Ora ha
  `width:100%` e l'altezza dal padding (`padding-bottom: calc(100% / 3.6)`), che funziona ovunque.

### FOSS v75 e chat 2.9.10 — due rinforzi (20 novembre 2026)
**1. Niente script da fuori (Content-Security-Policy).** In testa a `index.html` e a `sviluppo/chat/head.html`
(quindi in `chat.html`) c'è ora una riga di regole del browser:
`script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'none'`.
Anche se qualcuno riuscisse a infilare del codice in una pagina, il browser non caricherebbe uno script da un
altro sito, non aprirebbe plugin, non potrebbe cambiare la base dei link né spedire un modulo altrove.
Provato: FOSS (compresa la mappa, che è Leaflet da cdnjs) e FOSS.chat non segnalano nessuna violazione.
Resta aperto il passo più stretto (togliere `'unsafe-inline'` con i nonce): tocca tutto il codice scritto dentro
le pagine e va fatto con calma, verificando anche l'app per computer (Tauri) e quella Android.

**Nota sulle prove automatiche.** La `prova22` («il pallino scorre in avanti mentre ascolti») ogni tanto
fallisce sulla macchina di GitHub e passa al rilancio: il microfono finto di quel Chrome a volte consegna
l'audio in ritardo e il pallino resta a zero per i primi secondi. Succedeva anche prima della CSP (provato:
con la CSP attiva la stessa prova passa in locale). Se fallisce solo lei, rilanciare il controllo.

**2. Oltre mille lavori.** Supabase restituisce al massimo 1000 righe per lettura: i lavori, i conti e i modelli
venivano letti in un colpo solo, quindi oltre quella soglia sparivano senza dirlo. Ora passano tutti da
`tutteLeRighe` (blocchi da 1000, con un ordinamento stabile), come già facevano gli `elementi`. Vale sia al
primo caricamento sia nelle riletture (`aggiornaDaCloud`). Conti e modelli, se il database li nega, restano
vuoti come prima invece di far fallire tutto il caricamento.

### FOSS — la scheda «Riepilogo» del progetto (20 novembre 2026)
Richiesta: i lavori pieni di note e riferimenti hanno bisogno di un posto solo dove tenerli sott'occhio.
- Dentro un lavoro, il tasto **Riepilogo** nell'intestazione (sul telefono un passo nella barra in basso)
  sostituisce il centro della pagina con la scheda: `state.riep`, `riepilogoHTML(p)` in index.html.
  «Torna alle fasi» rimette le task. Cambiando lavoro si riparte sempre dalle fasi.
- Dieci carte, quelle vuote mostrano un invito e il tasto «+»: **Descrizione** (`p.descrizione`, testo
  formattato), **Obiettivi** (`p.obiettivi` = [{t, done}], si spuntano), **A che punto siamo** (le fasi),
  **Informazioni** (tipo, cliente, stato, priorità, `p.inizio`, consegna, scadenza, dove, responsabile, team),
  **Tag**, **Colori del progetto** (`p.palette`, scelti col selettore del sistema, solo colori veri),
  **Immagini e file** (gli allegati del lavoro: le immagini come miniature, l'indirizzo arriva dopo con
  `idrataRiepilogo`), **Link utili** (`p.rif` = [{t, url}], solo `https://`, controllati con `urlSicura`),
  **Soldi** (dai conti, solo a chi li può vedere), **Note** (`p.nota`).
- I campi nuovi stanno nel nucleo del lavoro, quindi si salvano e si sincronizzano da soli. Nuovi campi
  modificabili in `CAMPI`: `descrizione` (testo formattato) e `inizio` (data).
- Alla creazione del progetto c'è il campo **Descrizione** (`np_descr` nel wizard), così la scheda nasce
  già con qualcosa dentro.
- Chi guarda da fuori (ospite), i lavori bloccati e i lavori completati: la scheda si legge ma non si cambia.
  Gli obiettivi si spuntano anche con il solo permesso «spunta».
- Nuovo capitolo della guida: «La scheda del progetto (Riepilogo)».
- ~~**È il modo normale di aprire i lavori**~~ (tolto in FOSS v77: la scheda con tutte le
  informazioni sta nello spazio di lavoro, non dentro al singolo lavoro; i lavori tornano ad aprirsi
  sulle fasi). Il testo di prima: ogni lavoro si apriva sulla
  scheda. In «Modifica lo spazio», sotto «Scheda progetto», l'interruttore **«Apri i progetti sulla
  scheda»** (acceso di partenza, comando `sp-riep`) si può spegnere per uno spazio: allora quei lavori
  si aprono sulle fasi. Il campo salvato è il contrario, `sp.riepOff`, così il valore normale è «campo
  assente» e vale anche per gli spazi già esistenti e per i lavori senza spazio:
  `apriProgetto` fa `state.riep = !(spz && spz.riepOff)`. Nell'interfaccia si chiama **Scheda**
  (prima «Riepilogo»). Il tasto
  «Torna alle fasi» resta sempre lì, e l'impostazione vale per spazio, non per persona: si salva nel
  nucleo dello spazio e si sincronizza con gli altri.

### Piattaforme gemelle per i clienti (25 novembre 2026)
Richiesta: poter creare un sito nuovo con un altro nome, con la stessa base di FOSS, da personalizzare per
un cliente — **solo la struttura, nessun dato** (utenti, progetti, messaggi restano in FOSS).
- Guida: **`NUOVA-PIATTAFORMA.md`** (radice).
- `sviluppo/strumenti/nuova-piattaforma.pl <impostazioni> <cartella>`: copia il progetto in una cartella
  nuova e sostituisce nome, nome della chat, dominio, riferimento e chiave pubblica di Supabase, chiave
  VAPID pubblica, colore (con le sfumature), email, dati legali, identificativo delle app, repository.
  Senza Supabase indicato la copia resta in modalità locale (`SUPA_URL = ''`): non può toccare il database
  di FOSS. Senza server dei media `MEDIA_NAS = ''` e i file vanno su Supabase. I nomi delle persone vere
  nei dati dimostrativi e nelle prove diventano inventati con le stesse iniziali; non copia il diario
  tecnico, `assetlinks.json` né gli strumenti per creare gemelle. Alla fine segnala resti di vecchio
  nome/dominio/dati personali. Provato con «Atelier»: `prova-foss.py` 13/13 e le prove della chat
  14, 15, 16, 17, 20, 26 passano sulla copia.
- Modello delle impostazioni: `sviluppo/strumenti/piattaforma-esempio.txt`.
- `sviluppo/strumenti/chiavi-avvisi.pl`: crea una coppia VAPID con openssl; la privata è stampata come
  `select vault.create_secret('{"jwk":{...}}', 'foss_vapid');` (il formato che leggono i trigger e la
  funzione `push`), da incollare solo nel Vault del progetto nuovo.
- `.github/workflows/esporta-struttura.yml` (solo a mano): `supabase db dump` dello schema public + bucket,
  regole dei file, realtime, cron, trigger `al_nuovo_utente` su `auth.users`, nomi dei segreti del Vault;
  controlla che non ci siano dati e prova il file su un Supabase vuoto (`supabase start`). Richiede il
  segreto GitHub `SUPABASE_DB_URL`, da inserire dal titolare. **Non ancora lanciato.**
- Nota: la struttura **non** si è potuta esportare passando da una funzione edge temporanea (permesso
  negato); 71 delle 73 migrazioni registrate coprono quasi tutto, ma `vede_spazio` e
  `creatore_nel_lavoro` furono create fuori dalle migrazioni: per questo si usa il dump vero.

### FOSS v81 — correzioni dal controllo generale (25 novembre 2026)
Dopo un controllo di FOSS e della chat (errori registrati in `errori_app`, segnalazioni, advisors di
Supabase, peso delle pagine), il titolare ha approvato queste correzioni:
- **Invito ad accendere gli avvisi per tutti** (`invitaAvvisi`): prima compariva solo nell'app (APK /
  icona sulla Home), ora anche nel browser del computer e del telefono. Su iPhone nel browser, dove gli
  avvisi non esistono (`statoPush() === 'ios-home'`), spiega come aggiungere FOSS alla Home. Sempre una
  volta ogni 3 giorni al massimo (`localStorage.foss_avvisi_invito`). Motivo: su 9 persone solo 3
  dispositivi avevano gli avvisi accesi.
- **Scheda dello spazio richiudibile**: in cima alla scheda «Chiudi ›»; al suo posto resta una linguetta
  verticale «Scheda dello spazio» per riaprirla (`scheda-chiudi`/`scheda-apri`, ricordato per dispositivo in
  `localStorage.foss_scheda_chiusa`). Larghezza `clamp(340px, min(44vw, 100vw - 1180px), 860px)`: grande
  sugli schermi grandi, sugli schermi medi lascia ai progetti il posto per le tre colonne.
- **Versione nel Profilo** (`.pf-ver`, sotto il cestino): «FOSS v81», più «app per computer» dentro l'app.
  La chat la mostrava già nelle impostazioni.
- **Controllo automatico di FOSS**: `sviluppo/test/app/prova-foss.py` (senza database: blocca supabase-js e
  usa i dati dimostrativi; Home, spazio, scheda che si chiude e riapre, lavoro, fumetto dei commenti
  visibile, versione nel Profilo, telefono, nessun errore nella pagina: 13 controlli) e il workflow
  `.github/workflows/controllo-foss.yml`, che lo lancia a ogni modifica di `index.html` o `sw.js`.
- **Database** (migrazione `foss_pulizie_indici_regole`): indici sulle chiavi esterne `inviti.org_id`,
  `notifiche.org_id`, `organizzazioni.titolare`, `progetti.aggiornato_da`; nella regola DELETE di
  `modelli` `auth.uid()` diventa `(select auth.uid())`. **`migra_progetti` resta**: oggi nessun lavoro è
  nel formato vecchio, ma `aggiornaDaCloud` la chiama se ne compare uno, quindi è una rete di sicurezza.
  Gli indici «mai usati» restano (servono alle chiavi esterne e alle cancellazioni).

### FOSS v80 — il fumetto dei commenti sempre visibile (24 novembre 2026)
Segnalazione: «l'icona per commentare task e subtask è invisibile, il tasto funziona ma non si vede».
Dalla v48 sul computer (`@media (hover:hover)`) il tasto `.cm-btn` di una task o subtask **senza commenti**
aveva `opacity:0` e compariva solo passando sopra la riga. Tolte quelle due regole: il fumetto con la
graffetta resta sempre visibile (colore `--dim`, sulle subtask `opacity:.7`), pieno passandoci sopra.

Nella radice c'è ora **`LAVORARE-SU-FOSS.md`**: la guida completa per lavorare al progetto fuori da
Claude Code (mappa del repository, regole, prove, pubblicazione, segreti, app, cose aperte). Va tenuta
aggiornata insieme a questo file.

### FOSS v77 — la scheda dello spazio di lavoro (20 novembre 2026)
Richiesta: «entrando in uno spazio di lavoro devono vedersi i progetti in corso **e** tutte le
informazioni», con la scheda **a fianco** della bacheca (riferimento visivo mandato in chat). La scheda
delle informazioni non deve stare dentro al singolo episodio.

Cosa c'è ora, nello spazio di lavoro:
- `carteSpazio(sp)` disegna le stesse carte della scheda di un lavoro, ma sullo spazio: descrizione,
  obiettivi (spuntabili), «a che punto siamo» (progetti da fare / in corso / completati + numeri),
  informazioni (cliente, professione, inizio, consegna, responsabile, team), tag, colori, link utili,
  soldi (somma dei preventivi, incassi e spese dei lavori dello spazio) e note.
- `schedaSpazio(sp)` è la colonna a destra dei progetti (`.sp2-info`, larga `clamp(380px,44%,860px)`, dai 1280px in su; le carte vanno su più colonne quando c'è spazio): copertina e membri
  come prima, poi le carte, poi le attività recenti. Riaccesa in `renderHome` con
  `conScheda = largo0 && !sp.schedaOff`.
- Sul telefono le stesse carte compaiono **sotto** ai progetti (classe `.tel-rp`), così entrando si
  vede tutto senza cambiare schermata.
- Interruttore in «Modifica lo spazio» → **Scheda dello spazio** → «Mostra la scheda accanto ai
  progetti» (acceso di partenza, comando `sp-scheda`, campo salvato `sp.schedaOff`).
- I dati stanno nel nucleo dello spazio (`sp.descrizione`, `sp.obiettivi`, `sp.tags`, `sp.palette`,
  `sp.rif`, `sp.nota`, `sp.cliente`, `sp.inizio`, `sp.consegna`, `sp.responsabile`) e si sincronizzano
  come tutto il resto dello spazio. Comandi: `sps-edit`/`sps-campo-ok`, `sps-ob-*`, `sps-pal-via`,
  `sps-rif-*`, più il colore scelto con `data-sp-col`. Scrive solo chi ha il permesso `spazi`.

### 2.9.9 e FOSS — cambiare la propria password (17 novembre 2026)
Segnalazione: «non trovo il pannello per cambiare la password». Non esisteva: in FOSS non c'era nessun modo di
cambiarla, né un «password dimenticata» nella schermata di accesso.
- **Profilo → «Accesso e password»** (`cartaAccesso` in index.html, subito dopo «Dati personali»):
  tasto «Cambia password» → `modaleCambiaPw`/`cambiaPassword`. Chiede la password attuale, la verifica con
  `signInWithPassword` (così nessuno la cambia a chi lascia FOSS aperto), poi `auth.updateUser`. Stessi
  controlli della registrazione (`passwordDebole`, `passwordRubata`). A fine cambio una finestra di conferma,
  perché in FOSS le conferme a comparsa sono spente.
- **Schermata di accesso → «Password dimenticata?»**: `modaleRecuperoPw`/`mandaRecuperoPw` →
  `auth.resetPasswordForEmail` con `redirectTo` alla pagina stessa. La risposta non dice mai se quell'email ha
  un account. Aperto il link, `onAuthStateChange` riceve `PASSWORD_RECOVERY` e apre `modaleNuovaPw`.
- **Chat** (Impostazioni → Privacy e sicurezza): voce «Cambia la password» che porta a `#/profilo` di FOSS
  (`pw-foss` in 12-app.js). È lo stesso account.
- Nuovo capitolo della guida: «Cambiare la password».
- **Nota**: le mail di recupero le manda Supabase. Sul piano gratuito sono poche all'ora: se un collaboratore
  non la riceve subito, deve aspettare un po' o farsi cambiare la password a mano dal pannello Supabase.

### 2.9.8 — seconda revisione di sicurezza e download dei file (17 novembre 2026)
Revisione del codice di chat, FOSS e pannello admin. Il rischio è un collaboratore che scrive dati costruiti
apposta (direttamente nel database) che poi vengono mostrati agli altri.
- **Chat**
  - L'emoji delle reazioni ora passa da `esc()` (04-conv.js). Nel database `chat_reazioni_emoji_check` vieta
    anche `< > " ' & = /` e gli spazi.
  - Gli effetti dei messaggi (`media.bolla`, `media.anim`) vengono accettati solo se esistono in
    `EFF_BOLLA`/`EFF_ANIM`: prima finivano nella classe della pagina senza protezione.
  - `media.url` è accettato solo se è `https` del server dei media o di Giphy (`urlNasOk` in 02-dati.js). Prima
    un indirizzo `javascript:` o di un altro sito veniva aperto o caricato.
  - I colori del gruppo passano da `hexOk` (`stileDi` in 25-stile.js).
- **FOSS**
  - `D()` ora protegge i valori.
  - I colori di spazi e foglietti passano da `coloreOk` anche quando arrivano in tempo reale.
  - L'id di una riga lo decide sempre il database (`senzaId`): un `id` scritto dentro i dati non può più
    sostituirlo, perché finiva negli attributi della pagina.
  - **«Annulla» non cancella più il lavoro degli altri**: un lavoro cambiato o creato da un collega dopo il
    punto da annullare resta com'è (`arrivoRemoto`). Prima veniva riportato indietro e il database perdeva le
    modifiche altrui.
- **Download dei file della chat.** Il NAS rispondeva senza `Vary: Origin` quando il file veniva chiesto da
  `<img>`/`<audio>`, così il browser riusava quella copia (senza permesso CORS) per `fetch` e il download
  falliva con «server dei media offline». Ora `scaricaMedia`, l'onda dei vocali e la modifica di una foto
  chiedono sempre una copia nuova (`cache: 'reload'`); se non riesce si apre il file direttamente.
  `nas/server.mjs` manda `Vary: Origin` sempre: **va aggiornato sul NAS** (riavvio del container) perché
  valga. La chat però funziona già senza.
- **Rimasto aperto, da valutare:**
  - Manca la Content-Security-Policy per index.html e chat.html: è un lavoro grosso, a causa degli script
    nella pagina.
  - I canali «online/sta scrivendo» sono comuni a tutti gli utenti.
  - Se arriva un aggiornamento in tempo reale prima della sincronizzazione, un lavoro appena messo nel
    cestino potrebbe ricomparire.
  - In `aggiornaDaCloud` i lavori si leggono senza pagine: oltre circa 1000 lavori ne mancherebbero alcuni.

### Revisione di sicurezza — 16 novembre 2026
Controllati: regole e permessi del database (consulente di Supabase, tutte le regole RLS, le funzioni
«security definer»), l'archivio dei file, le funzioni sul server, il server dei media del NAS, il codice del
sito (testi inseriti nella pagina, segreti nel repository), l'app per computer (link aperti), gli errori
registrati dall'app e i registri del database.
- **Falla chiusa — entrare da soli in un team.** La regola «membri: si entra solo da se'» su `membri_org`
  permetteva a chiunque avesse un account di inserirsi in un team qualsiasi conoscendone l'identificativo,
  anche come titolare. Il sito non la usava (in un team si entra con invito, richiesta accettata o alla
  registrazione, tutte funzioni del database): **tolta**. Nessun team aveva più di un titolare.
- **Lavoro senza team.** `sincronizza_membri` lasciava che un collaboratore si mettesse da solo in un lavoro che
  in quel momento non aveva nessuno nel team: tolto (chi crea un lavoro ci entra già col trigger
  `creatore_nel_lavoro`).
- **Funzioni richiamabili senza accesso**: `chat_fissa`, `chat_modifica`, `chat_vota`, `chat_chiudi_sondaggio`,
  `chat_dove_creare`, `chat_crea_lavoro` ora si possono chiamare solo da utenti entrati (rifiutavano già gli
  estranei). Restano aperte, per scelta, quelle a codice segreto: `pagina_cliente`, `risposta_cliente`,
  `feed_calendario`, `togli_iscrizioni_push`.
- `nome_di` non è più richiamabile da fuori (serviva solo ad altre funzioni; dava il nome di chiunque dall'id).
- Tolti a `anon` e `authenticated` i permessi inutili sulle tabelle (TRUNCATE, TRIGGER, REFERENCES);
  `membri_org_fisso` ha il percorso di ricerca fissato.
- **Trascrizione** (`trascrivi`): il file deve essere di quella conversazione (prima un messaggio costruito
  apposta poteva indicare il file di un'altra chat, conoscendone l'indirizzo) e pesare al massimo 4 MB.
- **Difetto trovato nei registri**: il salvataggio del profilo falliva se la foto non era nel formato che il
  database accetta (`profili_foto_sicura`). Ora `salvaProfiloCloud` in quel caso salva tutto il resto e lascia
  la foto com'è.
- **Da fare a mano nel pannello di Supabase** (non si può da qui): Authentication → «Leaked password
  protection» (rifiuta le password note per essere state rubate). Segnalato anche: l'estensione `pg_net` sta
  nello schema `public` (innocuo, spostarla è delicato: lasciata).
- A posto senza modifiche: tutte le tabelle hanno le regole attive; i file della chat e gli allegati si
  leggono solo se si è nella chat o nel lavoro; il NAS chiede a Supabase chi sei e firma gli indirizzi;
  nessuna chiave segreta nel repository; l'app per computer apre fuori solo link http/https/mailto/tel.
- Migrazioni: `sicurezza_16_novembre`, `sicurezza_team_solo_su_invito`.

### 2.9.7 e FOSS — 16 novembre 2026
- **Tema «Personalizzato»** (FOSS: Profilo → Tema dell'interfaccia; chat: Impostazioni → Colori): tre colori
  scelti da ognuno, **sfondo, pannelli, accento**; da quelli si ricavano tutte le altre tinte (`coloriMio`) e si
  mettono direttamente sulla pagina, quindi l'app cambia **mentre si muove il colore**. Chiaro o scuro lo decide
  lo sfondo (l'interruttore chiaro/scuro sparisce col tema personalizzato). FOSS: `state.cfg.tema = 'mio'`,
  colori in `state.cfg.temaMio` (salvati in `profili.cfg`); chat: `S.cfg.colori = 'mio'`, colori in `S.cfg.mio`
  (`profili.chat_cfg`). Sono due scelte separate, come gli altri temi.
- **«Torna a FOSS» nell'app per computer**: dalla chat, senza un punto preciso a cui andare, l'app ricaricava
  FOSS da capo (si vedeva la schermata di prima e poi il caricamento). Ora la chat va a `./#/` e l'app porta
  FOSS solo davanti (`vaiAFoss` in 12-app.js; FOSS toglie `#/` dall'indirizzo). Corretto anche in
  `apri_indirizzo` (lib.rs) per le prossime versioni dell'app.
- **Cestino dei progetti**: «Elimina progetto», «Rimuovi» sui completati e «Rimuovi tutti» non cancellano più
  senza rimedio: prima una copia intera va in `cestino_progetti` (`rimuoviNelCestino`), poi il lavoro si toglie
  come prima. In **Profilo → Cestino dei progetti** («Mostra il cestino») si ripristina o si elimina per sempre.
  Il ripristino rimette il lavoro con lo stesso id (la sua chat lo ritrova); il link per il cliente va rifatto.
  Se la copia non riesce, non si rimuove niente. Il cestino è di chi rimuove (gli altri non lo vedono).
- **Pannello admin → «Chat dei progetti»** (`admin.html`): elenco dei lavori con la chat collegata; «Collega a
  una chat» lega il lavoro a un gruppo che esiste già (creato a mano), «Scollega» lo stacca. Funzioni nel
  database: `admin_chat_lavori`, `admin_collega_chat` (solo amministratore, con i due passaggi).
  Promemoria in `sviluppo/sql/foss_cestino_chat_admin.sql`.

### 2.9.6 — niente cornici colorate, vocali che non si perdono (16 novembre 2026)
- **Cornici della foto tolte** (erano della 2.4: oro, argento, neon…): intorno alla foto resta solo il cerchio
  dello stato, **verde online, rosso occupato, niente se offline**. Tolta la scelta dalle impostazioni, il codice
  (`CORNICI`, `corniciHTML`, `scegliCornice`) e gli stili `.av.cr-*`. Chi ne aveva una non la vede più
  (il vecchio valore resta in `chat_cfg.cornice`, ignorato). Vale per sito, app per computer e Android.
- **Vocali in sospeso** (`js/29-sospesi.js`): un vocale compare subito ma, finché il file non è salito e il
  messaggio non è salvato, viveva solo nella memoria della pagina: chiudendo l'app in quel momento spariva.
  Ora viene anche messo da parte sul dispositivo (IndexedDB `fosschat`, archivio `sospesi`) e tolto a invio
  riuscito; alla riapertura (e quando torna la rete) quelli rimasti ricompaiono nella loro chat e ripartono
  da soli (`riprendiSospesi`), senza doppioni (stesso id; se era già arrivato lo riconosce). Sul computer,
  chiudendo mentre un vocale sale, il browser chiede conferma. Prova: `prova27.py`.
- Segnalazione «il vocale non si vede più» (15 novembre): nel database il vocale c'era ed era integro
  (messaggio salvato, file sul NAS raggiungibile). Nessun vocale risultava cancellato o nascosto.

### 2.9.5 — trascrizione dei vocali, velocità, «Torna a FOSS» (15 novembre 2026)
- **Trascrizione** (`js/28-trascrivi.js`): due tocchi su un vocale (non sul play) aprono in basso il testo;
  anche dal menu del messaggio, «Trascrivi». Un tocco solo fa quello di sempre dopo 300 ms (per capire se
  arriva il secondo); mentre il vocale suona risponde subito. Oltre **2 minuti** non si trascrive (messaggio).
- Server: funzione `trascrivi` (`sviluppo/edge/trascrivi/index.ts`) e tabella `chat_trascrizioni`
  (una riga per vocale, la scrive solo la funzione, la legge chi è nella chat): si trascrive **una volta sola**
  e chi apre dopo trova il testo pronto. Servizio compatibile «audio/transcriptions», di serie **Groq**
  (`whisper-large-v3-turbo`, italiano). Segreto da inserire nelle Edge Functions di Supabase:
  **`TRASCRIZIONE_CHIAVE`** (la chiave di Groq). Facoltativi: `TRASCRIZIONE_URL` (per usare OpenAI:
  `https://api.openai.com/v1/audio/transcriptions` + `TRASCRIZIONE_MODELLO` = `whisper-1`),
  `TRASCRIZIONE_LINGUA` (`it` di serie, `auto`). Senza chiave la finestra dice che non è ancora attiva.
- **In anticipo**: ogni dispositivo ricorda quanto ci mette (millisecondi per secondo di audio, ultime 10 volte,
  `memoria('trascrRitmo')`); se per un vocale appena arrivato la stima supera **5 secondi**, la trascrizione
  parte subito (`anticipaTrascrizione`): la fa chi l'ha mandato, gli altri solo se dopo qualche secondo
  nessuno ha cominciato (la funzione comunque non la fa due volte).
- **Velocità** 1× / 1,5× / 2×: il tasto si vede sempre, non solo durante l'ascolto.
- **Torna a FOSS**: tasto giallo come quello della chat dentro FOSS, «‹ Torna a FOSS» accanto al titolo
  (chat larga) e «‹ FOSS» in alto accanto al menu (telefono).
- Prova: `sviluppo/test/app/prova26.py`.

### FOSS (index.html), 15 novembre 2026
- I **tre puntini** dentro un progetto (e il menu dei progetti) non si aprivano con il database collegato:
  `vociMenuProgetto` usava `p.id` invece di `pr.id` (errore, menu mai mostrato).
- **Le mie task**: niente più completate (quelle appena spuntate restano barrate finché non esci), niente
  filtri; i progetti sono **chiusi** e dicono quante task aspettano te («3 per te», in rosso quelle in ritardo
  o di oggi); si aprono toccandoli o scegliendoli dal menu a tendina (`state.mieAperti`).
- **Campanella**: tasto **Svuota** (con conferma) che toglie tutte le mie notifiche, anche dal database
  (la regola «notifiche: tolgo le mie» lo permette già).
- **Consegna** nella scheda del progetto: toccando la data (o «Scaduto…/Tra…») si apre il calendario
  (`scegliDataConsegna`, `showPicker`); scelto il giorno chiede conferma e poi sposta anche l'evento in
  calendario. Dove il calendario a comparsa non c'è, si apre la solita finestra con il campo data.

### 2.9.4 — vocali: scorri in su per bloccare, più reattivi (15 novembre 2026)
- Registrazione (`avviaRegistrazione` in 05-scrivi.js): la barra compare **subito** al tocco, il microfono si
  accende dopo (il pallino rosso lampeggia quando si sente davvero: classe `.pronta`). Tenendo premuto:
  lasci = invia, scorri a sinistra = annulla, **scorri in su sul lucchetto = bloccata** (mani libere, poi
  cestino o invia). Tocco breve, o dito lasciato prima che il microfono sia acceso: resta aperta bloccata.
- Il dito non si perde più: `touch-action:none` sul tasto e sulla barra (prima il telefono poteva prendersi il
  gesto, `pointercancel`, e la registrazione restava appesa), cattura del dito sulla barra
  (`setPointerCapture`, il tasto premuto viene sostituito) e `pointercancel` = bloccata, così non si perde niente.
- Invio: il vocale compare subito con l'onda presa dal vivo; quella vera dal file (`ondaDalFile`) si calcola
  intanto e viene salvata col messaggio (`p.ondaDopo` in `inviaFilePronto`, al massimo 4 s di attesa).
- Ascolto: rotellina sul play finché il file non parte (`.vocale.carica`); gli indirizzi dei vocali su Supabase
  si chiedono già quando la chat si apre (`idrataMedia`); il pallino si trascina col dito lungo l'onda
  (`touch-action:pan-y`: in verticale la chat scorre ancora, prima sull'onda non scorreva), e trascinare
  sull'onda non attiva più «scorri per rispondere»; durante l'ascolto si aggiornano solo le parti che cambiano.
- Prova nel browser: `sviluppo/test/app/prova25.py` (anche su GitHub, «Controllo chat»).

### 2.9.3 — foto profilo non quadrate con la cornice (15 novembre 2026)
- Con una cornice (`.av.cr-*`, anche «Nessuna» nella scelta delle cornici) la foto ha `overflow:visible`, e una foto
  piu' alta che larga usciva dal cerchio come un ovale: `.av` e' una griglia e l'altezza `100%` dell'immagine
  seguiva la foto, non il cerchio. Ora `.av img` e' `position:absolute; inset:0` (chat.css), sempre tonda.

### 2.9.2 — reazioni, sticker e tasto per tornare a FOSS (14 novembre 2026)
- Reazioni: nel database l'UPDATE su `chat_reazioni` e' permesso solo su `emoji` e `creata_il`; l'upsert di
  supabase-js riscriveva anche le altre colonne e veniva rifiutato («permission denied», 403). Ora `reagisci`
  (04-conv.js) prima aggiorna la mia reazione e, se non c'era, la inserisce.
- Sticker, sfondi e foto dei gruppi: si ritrovano dal loro percorso su Supabase, ma `caricaFile` li mandava al NAS
  (che accetta solo `<chat>/<file>` e restituisce un indirizzo suo): gli sticker davano errore, la foto del gruppo
  finiva dove la chat non la cerca. Ora usano `caricaPerPercorso` (02-dati.js), sempre su Supabase. Le foto di
  gruppo caricate tra l'11 e il 14 novembre sono sul NAS: vanno ricaricate.
- Tasto «‹ FOSS» accanto al titolo FOSS.chat con la chat larga (`.vai-foss`); stretta c'e' gia' la barra in basso.

### 2.9 — stato: online, occupato, invisibile (`js/27-stato.js`)
- Intorno alla foto di chi è online un cerchio **verde**; chi si è messo «occupato» un cerchio **rosso**
  (colori fissi, non del tema). Al posto del vecchio pallino. Con una cornice scelta, il cerchio va dentro la foto.
- Il proprio stato si sceglie in Impostazioni → «Come ti vedono gli altri» → «Il tuo stato»; sta in
  `profili.chat_cfg.stato` e passa agli altri nella presenza del tempo reale (`canaleOnline.track({... stato})`),
  quindi **nessuna modifica al database**. «Invisibile» fa `untrack()` e non chiama `chat_ping`
  (niente «online» e niente «ultimo accesso» aggiornato).
- Su GitHub `.github/workflows/controllo-chat.yml` fa girare le prove della chat nel browser (sezione 6)
  a ogni modifica della chat (anche nei rami `prova-*`) e controlla che `chat.html` sia uguale ai sorgenti.

---

## 12. App per computer (Mac e Windows) — cartella `desktop/`

Dal 13 novembre 2026 FOSS ha un'app per Mac e Windows fatta con **Tauri 2**. Non contiene una
copia del sito: apre le pagine pubblicate (`https://foss.team/` e `https://foss.team/chat.html`),
quindi **ogni pubblicazione del sito arriva subito anche all'app**. Stesso database, stesso
accesso. Il sito per il resto del team non cambia.

### Com'è fatta

- Una finestra con **due pagine**: FOSS (pagina «foss») e la chat (pagina «chat»). **Di serie sono separate**
  (una alla volta; dalla 1.0.3, anche per chi aveva l'app: `schema` 2 in `impostazioni.json`). Si possono avere
  **affiancate** (chat a destra o a sinistra: `lato`) oppure **una alla volta a tutta finestra** (`modo = pieno`,
  `davanti` = quale si vede): il tasto FOSS.chat di FOSS porta alla chat, il logo/tasto FOSS della chat riporta
  a FOSS, ⌘1/⌘2 (Ctrl+1/2) scelgono, ⌘J scambia, ⌘\ passa da affiancate a una alla volta. Si sceglie anche
  nel pannellino dell'app e dal menu dell'icona (`disponi`, `porta_davanti`, `cambia_modo`, `cambia_lato` in `lib.rs`).
  Affiancate: la chat si allarga/stringe tirando il suo bordo verso FOSS, si nasconde con
  ⌘J/Ctrl+J o con la linguetta «›» (o «‹») sul bordo, si riapre col tasto FOSS.chat di FOSS.
- Partono da `desktop/locale/avvio.html`, che aspetta la rete e poi apre il sito.
- In cima a entrambe l'app mette il **ponte** `desktop/src-tauri/src/ponte.js` (prima di ogni altro
  script). Il ponte: definisce `window.fossDesktop`; manda nel browser i link esterni e porta
  FOSS↔chat nella colonna giusta (`window.open`, link, `location`); prende il numero dei non letti
  da `navigator.setAppBadge` (quello che la chat già calcola in `aggiornaTitolo`); in FOSS gestisce
  i file trascinati, le scadenze del giorno e la **freccia gialla dell'aggiornamento** (in basso a destra).
- `src-tauri/src/lib.rs`: finestra, disposizione delle due colonne, navigazione, download (cartella
  Download + avviso), aggiornamenti, comandi che le pagine possono chiamare (elenco `COMANDI`, uguale a
  `build.rs`; solo le pagine del sito li possono chiamare). `avvisi.rs`: avvisi di sistema col clic che
  porta al punto giusto. `vassoio.rs`: icona nella barra dei menu (Mac) / vicino all'orologio (Windows)
  col numero, menu del Mac (FOSS, Modifica, Vista, Finestra).
- Prima dell'accesso la chat mostra «entra prima in FOSS»: il ponte della chat controlla ogni 2 s se compare la sessione
  di Supabase (`sb-…-auth-token` nel localStorage, comune alle due colonne) e allora ricarica la chat.
- **Impostazioni dell'app**: un tasto in FOSS in alto a destra, subito a sinistra della foto del profilo
  (`#fdAppBtn`, messo dal ponte prima di `#meBtn`), apre un pannellino sotto il tasto (`#fdPannello`): FOSS e la
  chat separate/affiancate, lato della chat (sinistra, destra, nascosta), avvio all'accensione, avvisi, prova
  avviso, collega il browser, versione e aggiornamento. ⌘, (Ctrl+,) e «Impostazioni…» del menu aprono lo stesso
  pannellino (`apri_impostazioni` → messaggio `impostazioni` al ponte). Niente finestre a parte.
- Sul Mac l'avviso compare anche con FOSS in primo piano (il delegato risponde sì a `shouldPresentNotification`):
  quando mandarlo lo decide `avvisi::mostra`, che lo salta se la pagina giusta è già davanti a te.
- Icone: sorgenti in `desktop/grafica/` (`icona.svg` dal logo di FOSS), file finali in `src-tauri/icons/`
  (`cargo tauri icon desktop/grafica/icona-1024.png -o desktop/src-tauri/icons`).

### Il patto tra sito e app (non rinominare senza aggiornare `ponte.js`)

- **`window.fossDesktop`** esiste solo nell'app. Nel sito si usa solo così: `if(window.fossDesktop) ...`.
  `avviso({titolo, testo, foto, hash, notifica, azione, suono, vista})`, `attenzione()` (il trillo:
  icona che salta/lampeggia), `impostazioni()`, `imposta(k, v)`, `aggiorna()`, `collegaBrowser()`, `mostraChat()`.
- **`window.fossApp`** (in `index.html`, blocco «APP PER COMPUTER» in fondo allo script): `pronto()`,
  `cerca()` (⌘K), `nuovaTask()` (⌘N; risponde `ok` / `serve-progetto` / `non-puoi`), `dove()`,
  `allega(files)` (usa `allegaAlLavoro`), `apriNotifica(id)` (come la campanella), `apriMie()`, `scadenze()`.
- Agganci nel sito: `index.html` → `<script src="apri-app.js">` nel `<head>`, `avvisoSulComputer` chiamato da
  `arrivaNotifica`, stato `'desktop'` in `statoPush`/`rigaAvvisi`. Chat → `head.html` (`apri-app.js`),
  `js/26-desktop.js` (`avvisoDesktop`), chiamate in `02-dati.js` (`arrivaMessaggio`), `20-colpetto.js`,
  `19-tempo.js` (promemoria), stato `'desktop'` in `10-pannelli.js`.
- Gli avvisi della chat seguono le stesse regole del suono: niente se la chat è silenziata (salvo
  menzioni), niente se stai guardando quella chat; nelle chat protette col codice niente testo.
  FOSS manda tutte le notifiche della campanella (non durante «silenzia», salvo menzioni e tag).
  Con la finestra davanti e la pagina in vista l'avviso di sistema non parte (la pagina lo mostra già).

### Link di foss.team aperti nell'app

Il sistema non permette a un'app di «prendersi» i link `https://`. Quindi: l'app registra `foss://`
(`foss://apri?u=<indirizzo foss.team>`), e `apri-app.js` (nel sito) passa il link all'app **solo nei
browser collegati**: al primo avvio l'app apre `https://foss.team/#app-collega` nel browser
predefinito, che si segna `localStorage.foss_app_pc = '1'`. Da lì ogni pagina di FOSS aperta in quel
browser prova ad aprire l'app e mostra «Ti ho aperto FOSS nell'app» con «Continua nel browser»
(vale per la scheda) e «Non aprire più i link nell'app». `?browser=1` resta nel browser.
`#app-scollega` scollega. Sul telefono e nell'app `apri-app.js` non fa nulla.

**Tolto in FOSS v93 (2 dicembre 2026), su richiesta di Davide:** i link aperti nel browser restano nel browser.
`apri-app.js` ora toglie solo `foss_app_pc` e ripulisce `#app-collega`/`#app-scollega` dall'indirizzo. L'app per
computer al primo avvio apre ancora il sito con `#app-collega`: è innocuo (si apre FOSS nel browser). `foss://` resta
registrato ma nessuno lo chiama più dal sito. Prova: `prova38.py`.

### Avvisi, icona, avvio

- **Rispondi dall'avviso** (1.0.5): gli avvisi dei messaggi hanno il campo «Scrivi una risposta…» (Mac:
  `setHasReplyButton`; Windows: avviso costruito a mano con `<input>` e «Invia»). La risposta va a `rispondi` →
  ponte della chat (`rispondi`) → `window.__fossChatRispondi` in `26-desktop.js`, che la manda come un messaggio
  normale (nei gruppi cita il messaggio) senza aprire la finestra.
- **Non disturbare** (1.0.5): nel pannellino «Per 1 ora», «Fino a domani», «Riprendi» e «Ogni giorno dalle … alle …»
  (`silenzio_orario`, `silenzio_da`, `silenzio_a`, `pausa_fino` in `impostazioni.json`; `in_silenzio`, `metti_pausa`,
  `annuncia_silenzio` in `lib.rs`, controllato ogni 30 s). Niente avvisi e niente suoni della chat
  (`fossDesktop.silenzio()` in `suono()` di `01-base.js`); il numero sull'icona resta; sul Mac accanto al numero c'è ☾.

- I clic sui menu li gestisce un solo gestore (quello dell'icona, che in Tauri riceve tutti i menu): con due
  gestori ogni voce partiva due volte (⌘J apriva e richiudeva la chat).
- Mac: avvisi del Centro notifiche con un delegato nostro (`avvisi.rs`, modulo `mac`): ogni avviso ha un
  identificativo, il clic lo restituisce e da li' l'app sa dove portarti. Windows: avvisi «toast» con
  `tauri-winrt-notification`, nome app `team.foss.app` (lo registra l'installer). Su Windows il clic da
  Centro notifiche, molto dopo, può solo aprire l'app.
- Chiudere la finestra la nasconde: l'app resta nella barra in alto (Mac) o vicino all'orologio
  (Windows) e continua a ricevere. Si esce da «Esci da FOSS» (menu dell'icona o ⌘Q).
- Avvio automatico acceso al primo avvio (parte nascosta, `--nascosta`); si spegne dalle impostazioni o
  dal menu dell'icona. Su Windows le pagine nascoste restano sveglie con gli argomenti di WebView2 in
  `lib.rs` (audio senza tocco, niente rallentamento in secondo piano).
- Microfono/fotocamera: concessi solo alle pagine di FOSS; testi per il Mac in `src-tauri/Info.plist`.

### Aggiornamenti dell'app

- A ogni avvio (e ogni 6 ore) l'app legge
  `https://github.com/davidemorabito0/foss/releases/latest/download/latest.json`. Se c'è una versione
  nuova compare la **freccia gialla**: un clic scarica, installa e riapre l'app (anche dal menu
  dell'icona e dalle impostazioni).
- Gli aggiornamenti sono firmati: la chiave pubblica sta in `tauri.conf.json`, la **privata** solo nel
  segreto GitHub `TAURI_SIGNING_PRIVATE_KEY` (e nella copia di Davide). Se si perde, le app installate
  non accettano più aggiornamenti: serve una chiave nuova e reinstallare a mano.
- Le modifiche al sito NON richiedono una versione nuova dell'app. Serve solo quando cambia `desktop/`.

- Il sito lo pubblica Cloudflare Pages a ogni push su `main` (di solito in meno di un minuto). Se resta fermo
  (stato «Cloudflare Pages» del commit su GitHub in corso da molto o fallito), un nuovo commit lo fa ripartire.
  Le funzioni nuove della chat usate dall'app (es. `__fossChatRispondi`) arrivano solo quando il sito è pubblicato.

### Pubblicare una versione nuova dell'app

`.github/workflows/app-desktop.yml`: con un tag `vX.Y.Z` (oppure GitHub → Actions → «App per computer» →
Run workflow → numero di versione) costruisce `.dmg` (Mac universale, Intel e Apple Silicon) e
`-setup.exe` (Windows), li mette in **Releases** e scrive `latest.json` alla fine. Il numero di versione
lo scrive il workflow in `tauri.conf.json`/`Cargo.toml`: in `main` può restare quello vecchio.
Firma Apple facoltativa (segreti `APPLE_*`, vedi in cima al workflow): senza, al primo avvio sul Mac
l'app va autorizzata in Impostazioni di Sistema → Privacy e sicurezza → «Apri comunque». Windows senza
certificato: SmartScreen → «Ulteriori informazioni» → «Esegui comunque».

### Come si prova (obbligatorio prima di consegnare)

1. Strumenti: Rust (`rustup`) e `cargo install tauri-cli --version "^2"`.
2. `cd desktop/src-tauri && cargo build`, poi dalla radice `python3 sviluppo/test/desktop/prova_app.py`:
   apre l'app vera con FOSS e la chat **finti** (server `sviluppo/test/desktop/server.py` sulla porta
   8124: al posto di supabase-js mette `../app/mock-supabase.js` + `mock-foss.js`) e controlla 39 cose
   (avvisi chat/FOSS e clic, gruppo silenziato e @tutti, trillo, numero, colonna della chat, link,
   ⌘K/⌘N, file trascinati, scadenze, freccia di aggiornamento, avvisi spenti, impostazioni).
   Variabili: `FOSS_SITO` (solo `http://localhost`), `FOSS_PROVA` (registro), `FOSS_PROVA_JS` (script di
   prova messo nel ponte), `FOSS_PROVA_AVVISI_VERI=1` (mostra anche gli avvisi veri).
3. Le prove della chat nel browser (sezione 6) devono restare tutte come prima.
   Su GitHub il controllo `.github/workflows/controllo-app.yml` costruisce l'app per Mac, fa le stesse 39
   prove e lascia l'app da provare negli «Artifacts»; per Windows controlla che si costruisca.
4. Costruzione completa sul Mac: `TAURI_SIGNING_PRIVATE_KEY="$(cat <chiave>)" cargo tauri build`.

---

## 13. App per Android (APK, fuori dallo store) — cartella `android/`

Un file `.apk` che Davide passa a mano ai collaboratori con telefono Android. Non è una copia del sito:
è un «guscio» (Trusted Web Activity) che apre `https://foss.team` a tutto schermo con il motore di Chrome
del telefono. Quindi **ogni pubblicazione del sito arriva anche all'app** e tutto funziona come nel browser
(accesso, avvisi push, vocali, fotocamera, allegati). **Un'app sola** per FOSS e la chat: dalla barra in basso
di FOSS il tasto «Chat» porta alla chat, e dalla chat il tasto «FOSS» riporta indietro (niente seconda icona,
niente scorciatoie: Davide le ha escluse).

### Com'è fatta
- `android/app/src/main/AndroidManifest.xml` e `res/`: solo configurazione (nome «FOSS», pacchetto
  `team.foss.app`, colori, icona degli avvisi). Le classi sono quelle della libreria
  `com.google.androidbrowserhelper:androidbrowserhelper` (LauncherActivity); di nostro c'è un solo file:
- `android/app/src/main/java/team/foss/app/Avvisi.java` (dalla 1.1.0): **avvisi come un'app di messaggi**.
  Gli avvisi del sito (web push, sia FOSS sia FOSS.chat: li manda la funzione `push`, urgenza alta)
  passano dall'app; di serie finirebbero su un canale «normale» (suono ma niente comparsa in alto), qui vanno
  sul canale «Messaggi e avvisi» ad **alta importanza**: compaiono in alto, suonano, vibrano. Il suono è quello
  degli avvisi del telefono; si cambia da Impostazioni → App → FOSS → Notifiche. I messaggi mandati «senza
  suono» restano muti. Se qualcosa va storto l'avviso arriva nel modo di serie (non si perde).
- Nel sito (`invitaAvvisi` in index.html): chi apre FOSS come app (APK o icona sulla Home) e non ha gli avvisi
  accesi riceve l'invito «Accendi gli avvisi» appena entra; «Non ora» = richiesto dopo 3 giorni.
- `android/icone.py`: prima di costruire prepara le immagini dell'app dalle icone del sito
  (`foss-icona-512.png`, `chat-icona-192.png`). Le immagini generate non stanno nel repository.
- `.well-known/assetlinks.json` (nel sito): dice a Chrome che l'app firmata con la nostra firma è
  «di foss.team». **È quello che toglie la barra dell'indirizzo** e fa arrivare gli avvisi a nome dell'app.
  Dentro c'è l'impronta della firma: se la firma cambia, va aggiornata lì (e l'azione di GitHub si ferma
  se le due non coincidono).
- I link `https://foss.team/...` toccati sul telefono si aprono nell'app.

### Firma (segreti: non stanno nel repository)
- File sul Mac di Davide, cartella `Downloads/FOSS-chiavi/`: `foss-android.p12` (la firma),
  `foss-android-password.txt`, `foss-android-base64.txt` (la firma in testo, per GitHub),
  `foss-android-cert.pem` (la parte pubblica). **Da tenere al sicuro con una copia**: se la firma si perde,
  un APK nuovo non può aggiornare quello installato (andrebbe disinstallato e rimesso).
- Segreti su GitHub (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64` e
  `ANDROID_KEYSTORE_PASSWORD`. Li inserisce Davide.

### Costruire e pubblicare un APK
- `.github/workflows/app-android.yml`. A mano: Actions → «App Android» → Run workflow con la versione
  (es. `1.0.0`): costruisce, firma, prova su un telefono finto (si installa, si apre, schermate negli
  «Artifacts») e crea la release **`android-v1.0.0`** con `FOSS-1.0.0.apk`.
- La release Android **non è mai «latest»**: quella resta dell'app per computer, che da
  `releases/latest/download/latest.json` prende gli aggiornamenti. Non cambiare questa cosa.
- A ogni modifica di `android/` l'azione costruisce e prova soltanto (APK negli «Artifacts»).
- Un APK nuovo serve solo se cambia il guscio (nome, icona, scorciatoie): il sito si aggiorna da solo.
  Senza store l'APK non si aggiorna da solo: si ripassa il file, che si installa sopra quello vecchio.

### Cosa serve sul telefono
- Chrome (c'è quasi sempre). Senza un browser adatto l'app si apre lo stesso ma con la barra dell'indirizzo.
- Alla prima installazione: consentire le app da «origini sconosciute» per l'app da cui si apre il file
  (WhatsApp, Drive, File…). Play Protect può mostrare un avviso: è normale fuori dallo store.
- Gli avvisi: al primo ingresso l'app invita ad accenderli (poi Profilo → Avvisi). Su alcuni telefoni
  (Xiaomi, Huawei, Oppo, Samsung con risparmio energetico) conviene togliere a FOSS **e a Chrome** le
  restrizioni della batteria, altrimenti gli avvisi possono arrivare in ritardo ad app chiusa.

### Strumenti per pubblicare senza git (`sviluppo/strumenti/`)
Sul Mac di Davide git e python non ci sono più: `pubblica.pl` carica le modifiche su GitHub con `gh`
(anche su un ramo di prova: `RAMO=prova-x`), `build.pl` ricostruisce `chat.html` come `build.py`.

## FOSS v82

- Home del computer: tolti i quattro riquadri numerici sotto il saluto (blocco «quattro numeri» in `renderSpazi`). Lo stile `.hm-stat*` resta nel CSS, inutilizzato.

## Pubblicazione protetta (26 nov 2026)

- Un caricamento a mano su GitHub (chat.html 2.9.12 e sw.js) era stato sovrascritto da una pubblicazione da questo Mac: ripristinato subito, e le modifiche sono state riportate nei sorgenti `sviluppo/chat/` (la ricostruzione dà lo stesso file caricato).
- `pubblica.pl` ora ricorda l'ultima pubblicazione (`sviluppo/strumenti/.ultima-pubblicazione-main`, mai pubblicato) e si FERMA se un file che cambierebbe è stato modificato su GitHub nel frattempo. `FORZA=1` lo scavalca.

## FOSS.chat 2.9.14 — misura del rimbalzo sull'iPhone (TEMPORANEA)

- `js/30-misura.js`: solo per l'account del titolare, a tutto schermo e su touch. Dal tocco su invio annota per 1,8 s a ogni fotogramma le misure (visualViewport, --alto, scrollTop/altezze di #msgs, posizione dell'ultima bolla, fuoco) e le manda con `segnala_errore` (dove = `misura-rimbalzo`). Solo numeri, nessun testo.
- Già visto in Chromium: a ogni invio la casella perde e riprende il fuoco (`disegnaScrivi` ricrea la textarea) → probabile chiusura/riapertura della tastiera su iOS.
- Da togliere appena trovata la causa, e cancellare le righe `misura-rimbalzo` da `errori_app`.

## FOSS.chat 2.9.15 — causa del rimbalzo trovata e corretta

- Misure dal telefono vero (iPhone, app dalla Home, 26 nov 2026): all'invio `disegnaScrivi` ricreava la casella; la casella nuova prendeva il fuoco (focusin al fotogramma 5) e iOS spostava la pagina per mostrarla: `visualViewport.offsetTop` 0→204→0, `#app` traslato di 204 px per due fotogrammi (ultima bolla da 394 a 636 px e ritorno). In più `#msgs.scrollTop` scendeva di ~60 px prima di risalire.
- Correzione: `ripulisciScrivi()` in `05-scrivi.js` svuota la barra IN POSTO (toglie solo «rispondi a», segno effetti, aggiorna i tasti) e tiene la stessa textarea con il fuoco; `focus({preventScroll:true})` dove serve ancora ridisegnare.
- La misura (`30-misura.js`) resta attiva per una seconda verifica sul telefono.

## FOSS.chat 2.9.16 — rimbalzo risolto, misura tolta

- Seconda misura sull'iPhone con la 2.9.15 (26 nov 2026): nessun focusin, `visualViewport.offsetTop` fermo a 0, `#app` mai traslato, `#msgs.scrollTop` sale in modo continuo (299→349 in ~17 fotogrammi). Davide conferma: «ora è perfetto».
- Tolto `js/30-misura.js` e cancellate le righe `misura-rimbalzo` da `errori_app`. Service worker `foss-guscio-v119`.
- Regola per il futuro: all'invio NON ricreare la textarea e non darle il fuoco con scorrimento; su iOS ogni fuoco nuovo sposta la pagina.

## FOSS.chat 2.9.17 — misura del rimbalzo del tasto «vai in fondo» sul computer (TEMPORANEA)

- Davide segnala sul computer (app per computer = Tauri, cioè il motore di Safari) un rimbalzo premendo la freccia «vai in fondo». In Chromium non si riproduce: lo scorrimento sale sempre.
- `js/30-misura.js`: solo account del titolare, solo schermi senza tocco. Dal clic sulla freccia annota per 1,6 s a ogni fotogramma scrollTop/altezze di #msgs, posizione dell'ultima bolla (anche «assoluta», per vedere se il contenuto si sposta da solo), animazione in corso, tasto, separatore non letti, fuoco, eventi wheel/scroll. Manda con `segnala_errore` (dove = `misura-fondo`).
- Già visto in Chromium: il clic sulla freccia toglie il fuoco alla casella (va sul tasto, poi sul BODY quando il tasto sparisce).
- Da togliere appena trovata la causa, e cancellare le righe `misura-fondo` da `errori_app`.

## FOSS.chat 2.9.18 — misura del tasto «vai in fondo» tolta

- Davide: «al momento mi funziona». Nessuna misura arrivata; tolto `js/30-misura.js` (copia in archivio di lavoro, non pubblicata). Service worker `foss-guscio-v121`.
- Se il rimbalzo torna: ripristinare la misura 2.9.17 (registra dal clic sulla freccia, dove = `misura-fondo`). Notato in Chromium: il clic sulla freccia toglie il fuoco alla casella.

## FOSS.chat 2.9.19 — le richieste dal sito arrivano in chat («Richieste dal sito»)

- Il modulo di contatto di davidemorabito.com (repo `davidemorabito-sito`, `index.html`, oggetto `FOSS_INBOX`) oltre alla mail (web3forms) scrive una copia in `richieste_sito` con la chiave pubblica: solo inserimento, nessuno la legge da fuori (la vede solo l'amministratore di FOSS).
- Prima di salvare (`richieste_sito_prima`): pulisce e accorcia i campi; senza nome/email/messaggio non salva; robot (casella nascosta `botcheck` o modulo compilato in meno di 3 s) → salvata come `spam`, niente messaggio; più di 3 richieste in 10 minuti dalla stessa email o più di 30 in un'ora → non salva. Il sito non riceve mai un errore.
- Dopo (`richieste_sito_in_chat`): mette il messaggio, SENZA autore, nella chat `solo_avvisi` chiamata «Richieste dal sito» (gruppo con dentro solo il titolare). La notifica parte come per gli altri messaggi, con il nome della chat come mittente (`chat_dopo_il_messaggio` ora avvisa anche per i messaggi senza autore).
- `chat_conversazioni.solo_avvisi`: nessuno ci scrive (`chat_prima_del_messaggio` blocca chiunque sia collegato); `chat_elenco` lo restituisce.
- Nella chat: al posto della casella una riga «Qui arrivano solo avvisi…», niente nome/foto del mittente, niente «Rispondi» (si può inoltrare, fissare, ecc.). In tutte le chat un indirizzo email nel testo ora si tocca e apre la mail.
- SQL in `sviluppo/sql/richieste_sito.sql`. Prova automatica: `prova28.py` (il finto Supabase crea la chat di avvisi con `window.__AVVISI = true`).

## FOSS.chat 2.9.20 — negli avvisi non si scrive da nessuna parte; data nella richiesta

- Davide non vuole poter scrivere negli avvisi e poi ricevere un errore: ogni via è chiusa PRIMA di partire (`soloAvvisi()` in `01-base.js`): testo, file incollati o trascinati (niente velo «Lascia qui»), anteprima foto/video, GIF, sticker, lavori («Crea un lavoro di FOSS» e «Importa chat di WhatsApp» tolti dal menu della chat), risposta dall'avviso dell'app per computer (`risposta: false` e `rispondiDaAvviso` non manda), e la chat non compare tra le destinazioni di «Inoltra» e «Invia a…» (condivisione). Il blocco nel database resta come ultima difesa.
- La richiesta riporta la data: nel messaggio in chat «📩 Nuova richiesta dal sito · GG/MM/AAAA HH:MM» (ora di Roma), e la data dell'evento ora è «Data o periodo». Nell'oggetto della mail (sito, `index.html`): «Nuovo contatto del GG/MM/AAAA: nome · tipo · periodo».

## FOSS.chat 2.9.21 — «in linea» e «sta scrivendo» su canali privati

- Prima: `fosschat-online` (presenza) e `fosschat-scrive` (broadcast) erano canali **pubblici**. Chiunque avesse la chiave
  pubblica poteva ascoltarli, e ogni utente riceveva il «sta scrivendo» di tutte le chat; la chat scartava solo quelli
  delle chat non sue.
- Ora la presenza è su `fosschat-presenza` con `config.private: true`. Le regole RLS su `realtime.messages` permettono
  di ascoltarla e di farsi vedere solo a chi ha una riga in `profili`.
- Il «sta scrivendo» (`'scrive'` o `'registra'`) non si manda più dal browser. La chat chiama `chat_scrivo(p_conv, p_cosa)`,
  una funzione SECURITY DEFINER che controlla che io sia membro della chat e che non sia di soli avvisi. Poi, con
  `realtime.send(..., private => true)`, lo manda agli altri membri, ognuno sul suo canale `fosschat-scrive:<id utente>`.
  Ognuno può ascoltare solo il proprio canale (regola RLS su `realtime.topic()`).
- Il ritmo è lo stesso di prima: al massimo una chiamata ogni 2,5 secondi mentre si scrive.
- Passaggio: chi ha ancora la versione vecchia (v123) resta sui canali pubblici finché l'app non si aggiorna da sola.
  Fino ad allora i due gruppi non si vedono «in linea» a vicenda.
- SQL: `sviluppo/sql/canali_privati.sql`. Prova: `sviluppo/test/app/prova29.py`, che copre anche il cestino di FOSS v83.
  Il finto Supabase (`mock-supabase.js`) ha `__mock.canali()` e `__mock.scrive(conv, chi)`.

## FOSS.chat 2.9.22 — «LAVORO FINITO»

- **Chi.** Solo i gruppi, non le chat di soli avvisi. Lo segna chi è amministratore del gruppo (`ruolo = 'admin'`) o l'amministratore di FOSS che ne fa parte: menu della chat → «Segna «Lavoro finito»». Dallo stesso posto, o dal tasto **Riapri** in basso, si riapre.
- **Database.** `chat_conversazioni.finito_il` e `finito_da`. La funzione `chat_lavoro_finito(p_conv, p_finito)` cambia lo stato e scrive il messaggio di sistema («✅ … ha segnato il lavoro come finito: la chat è chiusa» oppure «… ha riaperto la chat»), con `chat.interno = 1`. `chat_prima_del_messaggio` rifiuta ogni messaggio degli utenti, anche di sistema, nelle chat finite. `chat_elenco` restituisce `finito_il`.
- **Chat.** `chiusa(c)` vale sia per le chat di soli avvisi sia per quelle finite, e chiude tutte le strade per scrivere: casella, file, inoltro, rispondi, risposta dall'avviso del computer, «sta scrivendo». Il nome e la foto di chi scrive restano, perché lì le persone ci hanno scritto davvero.
- **Etichetta** `.lav-finito`. Nell'elenco sta accanto al nome. In alto sta accanto al nome sul computer e sotto al nome sul telefono, dove il posto non basta.
- **Lavori completati.** Una chat finita e archiviata (`chat_membri.archiviata`, personale) non va tra le «Archiviate» ma nella sezione «Lavori completati» in cima all'elenco (`S.vista = 'completati'`). Riaprendo la chat, chi la riapre la toglie dall'archivio.
- Codice in `js/30-finito.js`. Prova: `sviluppo/test/app/prova30.py`.

## FOSS.chat 2.9.23 — download visibili, immagine del gruppo inquadrata

- **Download.** `scaricaMedia()` e `apriDocumento()` chiamano `statoScarico(m, 'via'|'ok'|'errore')`. Sulla bolla del file c'è la rotellina, poi la spunta per 1,8 secondi. Lo stato sta in `statiScarico` e non in un'animazione sul nodo, perché l'aggiornamento in tempo reale del contatore ridisegna subito il messaggio. Se non c'è una bolla (visore, menu «Salva») compare il messaggio «File scaricato». `contaScarico(m)` chiama `chat_scaricato(p_msg)`: per chi è nella chat fa +1 su `chat_messaggi.scaricato` e restituisce il nuovo numero, e tutti lo vedono in tempo reale. Sotto il nome del file compare «Scaricato una volta» oppure «Scaricato N volte».
- **Immagine del gruppo.** `chat_modifica_gruppo` non chiama più `chat_sistema` quando l'immagine cambia o viene tolta.
- **Inquadratura.** `ritagliaFoto(file|blob)` restituisce un JPEG quadrato di 640 px oppure null (Annulla). Si usa quando si crea un gruppo, quando si carica una foto e con «Cambia inquadratura», che riparte dall'immagine già caricata.
- **Lavoro finito + server.** `chat_sistema()` ora imposta `chat.interno`, così `chat_prima_del_messaggio` lascia passare i messaggi di sistema del server (nome o descrizione cambiati, persone aggiunte) anche nelle chat finite. `chat_sistema` non è eseguibile dagli utenti.


## FOSS v92 — lo spazio sul telefono (2 dicembre 2026)
Richiesta di Davide: dentro uno spazio il saluto, i tag e «Tocca a te» erano grandi e parlavano di altri spazi; le carte
dello spazio stavano in fondo, dove non si arriva. Ora in cima ci sono solo i lavori dello spazio, in tre viste
(Colonne, Elenco, Agenda) sempre divise per stato, e le carte stanno in un pannello «Dettagli» che entra da destra.
«A che punto siamo» tolto: lo dice già la bacheca. L'Agenda segue il «Programma» dei calendari: in ritardo, oggi,
giorno per giorno con le consegne e le giornate di ripresa future, poi senza data e completati. Prova: `prova37.py`.

## FOSS v93 — i link restano nel browser (2 dicembre 2026)
Tolto il passaggio automatico dei link di foss.team all'app per computer: vedi «Link di foss.team aperti nell'app».
Poi: Chrome teneva in cache il vecchio `apri-app.js` (i .js non hanno `no-cache`) e chiedeva ancora «Aprire FOSS?». Ora la pagina lo carica come `apri-app.js?v=93` (index.html e `sviluppo/chat/head.html`): se lo cambi di nuovo, cambia anche il numero.

## FOSS v94 — GIF e sticker nei commenti delle subtask (2 dicembre 2026)
Gli stessi della chat: GIPHY tramite la funzione `gif`, la Goccia di FOSS (copia di `11-emoji.js` in `STK_FOSS` dentro index.html) e gli sticker personali di `chat_sticker` (lo storage `chat/sticker/<autore>/` li fa vedere a chi condivide un team). Nel commento si salva solo l'id della GIF o il nome/percorso dello sticker. Notifica: «🎞️ GIF» / «✨ Sticker» (`gif_commenti.sql`). Prova: `prova39.py`.

## FOSS v95 — «Data» delle subtask (2 dicembre 2026)
Davide: «clicco Data e non funziona». Il campo data nascosto stava dentro la riga che `render()` ricrea: un ridisegno mentre il calendario era aperto lo staccava e il `change` non arrivava più. Ora il calendario a comparsa usa un campo sul `<body>` (`#voceCal`, come la consegna) e sul tocco sempre la finestra. Prova: `prova40.py`.
v96: su Safari e nell'app per Mac (WebKit) il calendario nascosto non si apre: lì «Data» apre la finestra (campo già a fuoco, Invio salva). Non provato con il motore WebKit vero (non installato per le prove).
v97: Home, «I tuoi spazi di lavoro»: limite da 6 a 10; ogni spazio può essere scheda grande o icona piccola (scelta personale `hmPiccoli`, sincronizzata). Si cambia con il tasto frecce, il tasto destro o il menu ⋯ sul telefono. Prova: prova41.

## FOSS v104 / FOSS.chat 2.9.27 — protezione (12 dicembre 2026)

- Ci si registra solo su invito (trigger `prima_solo_su_invito` su `auth.users`); nell'accesso resta solo «Registrati con l'email dell'invito».
- Librerie servite da foss.team (`lib/`): supabase-js, Leaflet, MediaPipe, font. La CSP non ammette più CDN.
- Link del NAS a 7 giorni (`/f/<scadenza>.<firma>/…`), rinnovati dalla chat con `POST /firma` (`nasFresco`). Prove: `prova49.py`, `sviluppo/test/nas/prova-nas.mjs`.
- Online solo `pubblico/`, costruita e compattata da `sviluppo/pubblica/pubblica.mjs`; repository del codice privato (`foss-sorgenti`), `foss` pubblico solo per le release. Prova: `prova48.py`.
