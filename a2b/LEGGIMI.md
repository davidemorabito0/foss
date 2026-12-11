# Hey U!

(il nome di prima era «A2B»: la cartella e i nomi interni del codice restano `a2b`)

App per trovare persone con determinate caratteristiche (non è un'app di incontri). Si cerca con i filtri,
si scorrono le schede (destra = preferiti, sinistra = non la vedo più), si chiede di chattare e la chat
vive solo dentro l'app. Funziona da telefono e da computer (si può anche «installare»
sulla schermata Home).

La regola che la rende diversa: **ognuno vede i voti degli altri, mai i propri**.

**Codice 0000 (per ora uguale per tutti).**
- **Tutto il sito**: la presentazione, la conferma dei 18 anni e l'iscrizione si vedono sempre. Dopo l'accesso
  (o la prima iscrizione) tutto è oscurato finché non si scrive **0000**. Resta aperto in quella scheda del
  browser; chiudendola o entrando con un'altra persona si richiude. Si cambia in `codiceApp` dentro
  `js/config.js` (vuoto = nessun codice). Per ora è un lucchetto dell'app sul telefono, non una password vera.
- **Tutte le chat**: ogni chat chiede **0000** per aprirsi, e nell'elenco non si legge l'ultimo messaggio.
  Ognuno può scegliersi un codice suo per una chat (menu ⋯). L'amministratore lo spegne o riaccende da
  Admin › Persone («Codice 0000 su tutte le chat»). Questo controllo sta nel database.

**Segnalazioni.** Dal profilo di una persona («Segnala»), da un singolo commento (il tasto ⓘ accanto) e dal
menu ⋯ di una chat si segnala all'amministrazione, scegliendo il motivo (profilo falso, offese, sembra
minorenne, illegale, spam, altro) e scrivendo due righe se si vuole. Chi è segnalato non lo sa; chi ha scritto
un commento segnalato resta anonimo per chi segnala. In Admin › Segnalazioni: chi ha segnalato chi, motivo,
commento o chat collegata (con i messaggi a tempo già spariti), e il tasto per chiuderla con una nota.
Al massimo 20 segnalazioni al giorno a persona.

**Password.** Almeno 6 caratteri (consigliate lettere e numeri). La password non è registrata da nessuna parte
(se ne tiene solo un'impronta cifrata): all'iscrizione è scritto chiaro che **password persa = account perso**.

**Regole europee sulle piattaforme (DSA).**
- **Segnalare contenuti illegali**: la pagina «Segnala un contenuto illegale» (link in fondo all'entrata) si usa
  anche senza account: dove si trova, che cosa succede, perché è illegale, nome ed email per la risposta (non
  obbligatori per abusi su minori) e la dichiarazione di buona fede. Arriva in Admin › Segnalazioni.
- **Decisioni motivate**: quando l'amministratore sospende un account o toglie un voto deve scrivere il motivo e
  la base (termini d'uso o legge). La persona lo legge nel profilo (o nella schermata dell'account sospeso) e può
  contestarlo una volta; le contestazioni compaiono in Admin › Segnalazioni. Chiudendo una segnalazione si sceglie
  l'esito, e chi aveva segnalato viene informato.
- **Contatti**: pagina «Contatti» con chi gestisce Hey U!, l'email per persone e autorità e le lingue (italiano,
  inglese). L'email va scritta in `contattoEmail` dentro `js/config.js` (manca ancora).
- Nei termini: niente incontri a pagamento né escort, niente richieste di soldi; come funziona la moderazione.

**Lingue.** Italiano (di base), inglese, russo e spagnolo. Si sceglie subito, nella prima schermata (quella
dei 18 anni) e anche all'entrata; poi si cambia dal profilo (resta salvata anche nel profilo). L'app è scritta
in italiano e `js/lingue.js` traduce al volo ogni testo che compare, con la tabella di `js/testi.js`.
I testi si cambiano in `sviluppo-lingue/testi1.py` e `testi2.py`, poi si rigenera `js/testi.js` con
`python3 sviluppo-lingue/genera.py`. Non si traducono mai le cose scritte dalle persone (messaggi,
descrizioni, commenti), il pannello admin (resta in italiano) e i testi legali (per ora solo in italiano).

**Privacy in vetrina.** Nell'entrata, prima dell'iscrizione, un riquadro annuncia: nessuna email, nessun
nome vero, messaggi a tempo, chat con codice.

**Troppe iscrizioni.** Al massimo **5 iscrizioni ogni 2 minuti** in tutto il sito (contro le iscrizioni in
massa): lo controlla il database (sulla tabella degli account), quindi vale anche sul server vero.
L'amministratore cambia o toglie il limite da Admin › Controllo.

**Admin › Controllo.** Una pagina con tutto: iscrizioni (ultimi 2 minuti, ora, giorno, settimana, totale,
senza email), le ultime 20 iscrizioni, il limite, quante A e quante B, le lingue usate, la privacy (messaggi
a tempo inviati, non ancora aperti, spariti; chat con un codice scelto; codice 0000 su tutte le chat),
GIF e richieste delle ultime 24 ore, i filtri più usati nelle ricerche.

**A e B.** All'iscrizione si sceglie (una volta sola) cosa si è, con tre frasi di spiegazione:
- **A = chi cerca.** Usa i filtri in Scopri, sfoglia le B, le mette tra i preferiti e **scrive per prima**
  (fino a 10 richieste al giorno). Le A scrivono solo alle B, mai ad altre A.
- **B = chi si fa trovare.** Non scrive mai per prima: **risponde** a chi la contatta. Al posto di Scopri e
  Preferiti ha la **Vetrina**: quante A l'hanno tra i preferiti, quante le hanno scritto, quanto è completo
  il profilo (caratteristiche, foto, descrizione) e **le caratteristiche che le A cercano di più**, segnando
  quelle che ha già. Così sa cosa aggiungere al profilo per farsi trovare. In Scopri compaiono solo le B.
- I voti restano in tutte e due le direzioni, dopo un contatto (una chat accettata).

**Per ora è tutto su Milano**: lo dice l'entrata, Scopri e i termini; il filtro «Zona» divide la città.

Nome provvisorio. La cartella `a2b/` è indipendente da FOSS: non tocca foss.team e si può spostare in un
repository tutto suo quando vuoi.

---

## 1. Provarla subito

Apri `index.html` (o il link della prova). Prima di tutto si conferma di avere **almeno 18 anni**
(una volta sola per browser). Finché non c'è un database collegato parte la **modalità prova**: tutto resta
solo in quel browser (per ora niente Supabase).

- **Registrati** con un **nome d'arte e una password**: niente email. Per rientrare basta lo stesso nome
  d'arte (maiuscole e minuscole non contano) e la stessa password. Il nome d'arte è unico e non si cambia.
  Senza email la password, per ora, non si può recuperare.
- Oppure entra come una delle 22 persone inventate:

- Entra come **Marco** per provare una A (cerca, ha preferiti e richieste mandate) o come **Giulia** per
  provare una B (ha la vetrina, richieste ricevute e una chat).
- Entra come **Amministratore** per vedere e controllare tutto.
- Per vedere una chat dal vivo apri **due schede** con due persone diverse (per esempio Giulia e Marco):
  i messaggi passano da una all'altra senza ricaricare.
- «Ricomincia da capo» rimette tutto com'era all'inizio.

Le foto delle persone inventate sono disegni senza volto. Nella prova puoi caricare foto vere: restano nel
browser e non vanno da nessuna parte.

---

## 2. Come funziona

**Filtri.** Quando ti iscrivi scegli le tue caratteristiche. Quando cerchi accendi quelle che ti
interessano e trovi solo chi le ha. Si parte con 10 filtri, tutti con nomi provvisori:

| Filtro | Voci |
|---|---|
| Genere (obbligatorio) | Maschio, Femmina, Altro |
| Zona (di Milano) | Centro, Navigli e Porta Genova, Isola e Garibaldi, Città Studi e Lambrate, Porta Romana e Corvetto, San Siro e De Angeli, Bicocca e Niguarda, Fuori Milano |
| Altezza | meno di 160 cm … 190 cm e più (5 fasce) |
| Peso | meno di 55 kg … 100 kg e più (5 fasce) |
| Occhi | castani, azzurri, verdi, grigi |
| Capelli | neri, castani, biondi, rossi, grigi o bianchi, rasati |
| Lingue (più d'una) | italiano, inglese, spagnolo, francese, tedesco |
| Studi | licenza media, diploma, laurea, dottorato |
| Lavoro | studente, dipendente, libero professionista, imprenditore, in cerca di lavoro |
| Fumo | non fumo, ogni tanto, fumo |

In Scopri e nel profilo i filtri (e le loro voci) sono **in ordine alfabetico**. Ogni volta che una voce
viene usata in una ricerca, il database lo conta (tabella `uso_filtri`; l'amministratore vede i numeri in
Admin › Filtri). Per ordinarli **dal più usato** basta scrivere `ordineFiltri: 'uso'` in `js/config.js`.

Dentro lo stesso filtro basta una delle voci accese; tra filtri diversi devono valere tutti. Nomi, voci e
filtri nuovi si cambiano da **Admin › Filtri**, senza toccare il codice.

**Nessun nome vero.** All'iscrizione e nel profilo c'è scritto chiaro: qui nessuno usa il proprio nome.
C'è solo il campo **nome d'arte** (un soprannome inventato), niente nome e cognome; chi si iscrive spunta
anche «userò solo un nome d'arte». Nel profilo e nelle chat non vanno scritti telefono, indirizzo, social
o altri dati che riconoscono una persona. Non si chiede l'email. Dell'età si chiede **solo l'anno di
nascita** (deve dare almeno 18 anni).

**Chiedere di chattare.** Nel profilo di una persona il tasto «Chiedi di chattare» è subito sotto le foto
(porta al messaggio) e il modulo della richiesta è anche in fondo a tutto, pure quando il profilo si apre
dai preferiti. In Scopri c'è il tasto chat accanto al cuore.

**Foto.** Solo foto, niente video, al massimo 6, in una piccola galleria con le miniature sotto.
- **Una sola «foto d'arte»** si può allegare dal telefono o dal computer.
- **Tutte le altre si scattano con la fotocamera dentro l'app**, così sono vere. Se il browser non dà la
  fotocamera, sul telefono si apre quella di sistema (mai la galleria).
- Sul profilo ogni foto ha la sua etichetta: «Foto d'arte» oppure «Scattata col telefono».
- Il database rifiuta una seconda foto d'arte. Che le altre siano davvero scattate al momento lo controlla
  l'app: chi smanetta con il codice potrebbe aggirarlo (succede in tutte le app web).

**Telefono prima di tutto.** Su schermi fino a 819px (iPhone, iPhone Pro Max) tutto è più piccolo e
ordinato: testi da 15px, tasti bassi, riquadri sottili, galleria a metà schermo.

**Scopri.** Prima scegli chi cercare, poi arrivano le schede.
- Destra (o ♥): va nei **preferiti**.
- Sinistra (o ✕): **non la vedi più** (si può rimettere dal Profilo).
- Tocco sulla scheda: tutte le foto, la descrizione e le valutazioni.
- C'è il tasto per annullare l'ultima scelta. Da computer: frecce ← → ↑ e la barra spaziatrice.

**Chat come su WhatsApp.** In «Chat» c'è l'elenco dei contatti con la foto e la ricerca per nome; dentro
una chat si scrive e le risposte arrivano in tempo reale. In più:
- **Emoji**: il tasto 😊 apre le emoji (recenti e per categoria, le stesse del clone di WhatsApp).
- **GIF da GIPHY**: il tasto GIF cerca su GIPHY. **Al massimo 2 GIF ogni 5 minuti** a persona (lo controlla il
  database). Serve una chiave gratuita di GIPHY (developers.giphy.com) in `giphyChiave` dentro `js/config.js`:
  senza, nella prova ci sono 8 GIF di prova disegnate dentro l'app.
- **Messaggi a tempo**: il tasto ⏱️ sceglie 5, 10, 30 o 60 secondi. Chi riceve vede «Messaggio a tempo»,
  lo apre con un tocco, legge, e dopo quei secondi il testo sparisce dalla chat per tutti e due. Resta
  leggibile solo dall'amministratore (Admin › Chat), per poter controllare le segnalazioni.
- **Chat con codice**: dal menu ⋯ di una chat, «Proteggi con un codice» (4 numeri, facoltativo). Da quel
  momento, per aprirla serve il codice, anche nell'elenco non si vede l'ultimo messaggio. Uscendo si richiude.
  Dopo 5 codici sbagliati di fila bisogna aspettare 5 minuti. Del codice si salva solo un'impronta cifrata.
  Se lo dimentichi, per ora non si recupera.

**Valutazioni.** Si vota **solo chi si è conosciuto**: A e B possono votarsi a vicenda solo dopo che una
richiesta di chat tra loro è stata accettata. Il contatto resta per sempre, anche se poi uno blocca l'altro.
Quando voti dici anche **come vi siete conosciuti: solo scritti in chat, o anche visti dal vivo**; sul
profilo di ognuno si vede quanti voti vengono da chi l'ha visto dal vivo, e ogni commento ha l'etichetta
«dal vivo» o «in chat». Voto da 1 a 10 (cinque stelle, anche a metà) più un commento facoltativo. Una sola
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
Ognuno può mandare **al massimo 10 richieste al giorno** (nelle ultime 24 ore); una richiesta ritirata conta
lo stesso. Rispondere a chi ti ha scritto non conta.

**Privacy e termini.** Le pagine «Privacy» e «Termini d'uso» sono nell'app (in fondo all'entrata e al
Profilo); per iscriversi bisogna accettarle. Il titolare indicato è Davide Morabito, P.IVA 03606720831.
Il testo è **provvisorio**: prima di aprire l'app al pubblico va fatto controllare da un legale e va
inserita l'email per la privacy (in `js/legale.js`). I caratteri sono dentro l'app: aprendola non si
contattano server di terzi.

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
   cartella delle foto e i 10 filtri di partenza. Si può rieseguire senza danni. La regione Europa serve
anche perché l'informativa privacy dice che i dati stanno nell'Unione Europea.
3. In **Authentication › URL Configuration** metti come *Site URL* l'indirizzo dove pubblicherai l'app.
4. In `js/config.js` incolla l'indirizzo del progetto e la chiave **publishable** (o *anon*). Mai la chiave
   segreta (*service_role* o *secret*).
5. Pubblica la cartella `a2b/` (Cloudflare Pages, GitHub Pages, Netlify: va bene qualsiasi hosting di pagine).
6. Iscriviti dall'app, poi rendi amministratore il tuo account con le righe in fondo a `sql/a2b.sql`
   (metti il tuo nome d'arte ed eseguile nello SQL Editor).

Quando c'è il database l'app passa da sola alla versione vera: iscrizione con nome d'arte e password (il
nome diventa un indirizzo interno `nome@nomi.a2b.invalid` che non riceve posta), foto caricate nel cloud,
messaggi e richieste in tempo reale. Su Supabase va **spenta la conferma via email**
(Authentication › Sign In / Providers › Email › *Confirm email*), altrimenti l'iscrizione non si completa.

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
| `js/scopri.js` | filtri e schede da scorrere (per le A) |
| `js/vetrina.js` | la vetrina delle B: come farsi trovare |
| `js/persona.js` | profilo di un'altra persona: foto, voti, il tuo voto, richiesta di chat, blocco |
| `js/chat.js` | elenco chat, richieste, conversazione, emoji, GIF, messaggi a tempo, codice |
| `js/emoji.js` | emoji (dal clone di WhatsApp) e GIF di prova |
| `js/profilo.js` | il tuo profilo, modifica, preferiti, bloccati |
| `js/admin.js` | pannello amministratore |
| `js/dati.js` | collegamento ai dati (prova o Supabase) e anteprima dell'amministratore |
| `js/fotocamera.js` | la fotocamera dentro l'app per scattare le foto del profilo |
| `js/motore-prova.js` | il database finto della modalità prova: stesse regole di `sql/a2b.sql` |
| `js/prova-gente.js`, `js/foto-finte.js` | persone e foto inventate |
| `sql/a2b.sql` | il database vero: tutte le regole stanno qui |
| `js/legale.js` | informativa privacy e termini d'uso |
| `caratteri/` | i due caratteri dell'app (Outfit e Figtree, licenza libera SIL OFL) |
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

- Altri filtri o voci: si aggiungono da Admin › Filtri.
- Distanza e posizione.
- Notifiche sul telefono anche ad app chiusa.
- Segnalazioni di profili e foto, con coda per l'amministratore.
- Nome, logo e dominio definitivi; revisione legale di privacy e termini.
