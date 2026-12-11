/* Hey U! · informativa privacy e termini d'uso (#privacy, #termini). Si leggono anche senza accesso.
 * Testo provvisorio: da far rivedere a un legale prima del lancio pubblico. */
(function () {
  'use strict';
  const A = window.A2B;
  const app = A.app;

  const TITOLARE = 'Davide Morabito · P.IVA 03606720831';
  const EMAIL = (window.A2B_CONFIG || {}).contattoEmail || '';
  const CONTATTO = EMAIL ? '<a href="mailto:' + A.esc(EMAIL) + '">' + A.esc(EMAIL) + '</a>' : '[email per i contatti, da inserire]';
  const AGGIORNATO = '11 dicembre 2026';

  const PRIVACY = [
    ['Chi tratta i tuoi dati', '<p>Il titolare del trattamento è <b>' + TITOLARE + '</b>. Per qualsiasi domanda o richiesta sui tuoi dati scrivi a ' + CONTATTO + '.</p>'],
    ['Quali dati raccogliamo', '<ul>' +
      '<li><b>Account</b>: nome d’arte e password (della password si conserva solo un’impronta cifrata: nessuno può leggerla). Non chiediamo l’email. Per la tua privacy la password non viene registrata in nessun sistema: per questo, se la perdi, l’account non si può più recuperare.</li>' +
      '<li><b>Profilo</b>: un <b>nome d’arte</b> inventato (non chiediamo mai nome e cognome veri), solo l’anno di nascita (per l’età e per verificare che tu sia maggiorenne), foto, descrizione e le caratteristiche che scegli nei filtri (per esempio città, altezza, peso).</li>' +
      '<li><b>Attività</b>: le persone che metti tra i preferiti o scarti, le richieste di chat, i messaggi, i blocchi.</li>' +
      '<li><b>Valutazioni</b>: i voti e i commenti che dai e che ricevi, con l’indicazione se vi siete solo scritti o anche visti dal vivo.</li>' +
      '<li><b>Segnalazioni e decisioni</b>: le segnalazioni che fai o che ti riguardano e le decisioni dell’amministrazione, con i motivi. Chi segnala dal modulo pubblico senza account ci lascia nome ed email solo per ricevere la risposta.</li>' +
      '<li><b>Dati tecnici</b>: data di iscrizione e dell’ultimo accesso.</li></ul>' +
      '<p><b>Su Hey U! tutto è fittizio.</b> Non registriamo nomi veri: non scrivere mai nel profilo o nelle chat nome, cognome, telefono, indirizzo, profili social o altri dati che permettono di riconoscerti.</p>' +
      '<p>Non chiediamo e non vogliamo dati sulla salute, sulle opinioni politiche o religiose o altri dati particolari: non inserirli nel profilo né nelle chat.</p>'],
    ['Perché li usiamo', '<ul>' +
      '<li>Per far funzionare Hey U!: mostrarti le persone che cerchi, le chat, le valutazioni (esecuzione del contratto, cioè di questi termini).</li>' +
      '<li>Per la sicurezza della comunità: limite di richieste, blocchi, controllo delle segnalazioni e sospensione di chi viola le regole (legittimo interesse).</li>' +
      '<li>Per rispettare la legge, se un’autorità lo chiede (obbligo legale).</li></ul>' +
      '<p>Non vendiamo i tuoi dati, non li usiamo per pubblicità e non facciamo profilazione commerciale.</p>'],
    ['Chi li vede', '<ul>' +
      '<li><b>Le altre persone iscritte</b> vedono il tuo profilo e le valutazioni che hai ricevuto, sempre anonime.</li>' +
      '<li><b>Tu</b> non vedi le valutazioni che ricevi: è una regola di Hey U!, uguale per tutti.</li>' +
      '<li><b>Chi ti blocca</b> non vede più i tuoi messaggi; tu non vieni avvisato.</li>' +
      '<li><b>L’amministratore</b> può vedere tutti i dati per controllare che le regole siano rispettate.</li>' +
      '<li><b>Dove stanno i dati</b>: per ora, nella versione di prova, restano solo nel tuo browser. Quando Hey U! sarà online saranno conservati da un fornitore tecnico (database, accesso e foto) che li tratta per nostro conto, su server nell’Unione Europea.</li></ul>'],
    ['Per quanto tempo', '<p>Finché il tuo account esiste. Se lo elimini (Profilo › Elimina l’account) cancelliamo subito profilo, foto, messaggi, valutazioni date e ricevute. Le copie di sicurezza tecniche si cancellano da sole entro 30 giorni.</p>'],
    ['I tuoi diritti', '<p>Puoi chiedere in ogni momento di accedere ai tuoi dati, correggerli, cancellarli, limitarne l’uso, opporti al trattamento e riceverne una copia in un formato leggibile (portabilità). Profilo e foto li correggi da solo in «Modifica profilo»; l’account lo elimini da solo. Per il resto scrivi a ' + CONTATTO + ': rispondiamo entro 30 giorni.</p>' +
      '<p>Se pensi che i tuoi dati siano trattati in modo scorretto puoi fare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).</p>'],
    ['Età minima', '<p>Hey U! è solo per maggiorenni: per iscriverti devi avere almeno 18 anni. Se scopriamo un account di un minore lo eliminiamo.</p>'],
    ['Cookie e memoria del browser', '<p>Hey U! non usa cookie di profilazione né strumenti di pubblicità o statistica. Salva nel tuo browser solo ciò che serve a farlo funzionare (per esempio restare collegato). I caratteri tipografici sono dentro l’app: aprendola non contatti server di terzi. Solo se cerchi una GIF in chat, la ricerca passa da <b>GIPHY</b> (servizio esterno), che riceve le parole cercate e il tuo indirizzo di rete.</p>'],
    ['Messaggi a tempo e codici', '<p>I messaggi a tempo spariscono dalla chat pochi secondi dopo che chi li riceve li ha aperti: da quel momento le due persone non li vedono più. Restano leggibili solo dall’amministrazione, per poter controllare eventuali segnalazioni. Ricorda però che chi li legge potrebbe fotografare lo schermo. Il codice di 4 numeri delle chat protette non è salvato in chiaro: teniamo solo un’impronta cifrata.</p>'],
    ['Sicurezza', '<p>I collegamenti sono cifrati. Nessuno può leggere i dati direttamente: l’app passa da controlli che verificano chi sei, e le tue valutazioni non arrivano mai al tuo telefono.</p>'],
    ['Modifiche', '<p>Se cambiamo questa informativa lo diremo nell’app. Ultimo aggiornamento: ' + AGGIORNATO + '.</p>']
  ];

  const TERMINI = [
    ['Cos’è Hey U!', '<p>Hey U! serve a conoscere persone con le caratteristiche che cerchi, attraverso i filtri, a parlarci dentro l’app e, se lo volete tutte e due, a incontrarvi. Non è un servizio di incontri a pagamento. <b>Per ora Hey U! è attivo solo a Milano.</b> Ci sono due tipi di persone, scelti all’iscrizione e non modificabili: la <b>A</b> cerca con i filtri e scrive per prima; la <b>B</b> si fa trovare inserendo le sue caratteristiche e risponde. Una B non contatta mai per prima e una A scrive solo alle B. Il servizio è offerto da <b>' + TITOLARE + '</b>. Iscrivendoti accetti questi termini e l’<a href="#privacy">informativa privacy</a>.</p>'],
    ['Chi può iscriversi', '<ul><li>Solo maggiorenni (almeno 18 anni).</li><li>Una persona, un account. Le foto e le caratteristiche devono corrispondere a te.</li>' +
      '<li><b>Solo nome d’arte</b>: è vietato usare il proprio nome vero o quello di altri, e scrivere nel profilo o nelle chat cognome, telefono, indirizzo, social o altri dati che riconoscono una persona.</li>' +
      '<li><b>Foto</b>: solo foto, niente video. Puoi allegare una sola «foto d’arte»; tutte le altre vanno scattate con la fotocamera dentro l’app, devono ritrarre te e non altre persone.</li>' +
      '<li>Sei responsabile della tua password e di quello che succede con il tuo account. La password non viene registrata da nessuna parte: <b>password persa = account perso</b>, nessuno può recuperarla.</li></ul>'],
    ['Le regole della comunità', '<ul>' +
      '<li>Rispetto sempre: niente insulti, minacce, molestie, discriminazioni, contenuti sessuali espliciti o illegali.</li>' +
      '<li>Niente spam, pubblicità o richieste di denaro. Puoi mandare al massimo <b>10 richieste di chat al giorno</b> e <b>2 GIF ogni 5 minuti</b>.</li>' +
      '<li>Non pubblicare dati o foto di altre persone senza il loro permesso.</li>' +
      '<li>Chi riceve una richiesta può non rispondere o bloccare, senza dare spiegazioni.</li></ul>'],
    ['Le valutazioni', '<ul>' +
      '<li>Puoi votare una persona solo dopo un contatto: dovete esservi scritti in chat. Quando voti dici se vi siete solo scritti o anche visti dal vivo.</li>' +
      '<li>Il voto va da 1 a 10, il commento è facoltativo. Valuta in modo onesto e basato sull’esperienza reale: niente voti per vendetta, scambi di voti o commenti offensivi.</li>' +
      '<li>Le valutazioni sono anonime: nessuno sa chi le ha date. Nessuno vede le proprie.</li>' +
      '<li>L’amministratore può togliere le valutazioni che violano queste regole.</li></ul>'],
    ['Incontri dal vivo', '<p>Hey U! non verifica l’identità delle persone e non organizza incontri. Se decidi di vedere qualcuno di persona fallo in un luogo pubblico, avvisa qualcuno di cui ti fidi e usa il buon senso. Hey U! non è responsabile di ciò che accade fuori dall’app.</p>'],
    ['Foto e contenuti', '<p>Quello che pubblichi resta tuo. Ci autorizzi a mostrarlo alle altre persone iscritte finché resta nel tuo profilo. Pubblica solo contenuti di cui hai i diritti.</p>'],
    ['Cosa non è permesso', '<ul><li><b>Niente incontri a pagamento</b>: è vietato offrire o chiedere prestazioni sessuali, compagnia o incontri in cambio di soldi, regali o altri vantaggi, e pubblicizzare servizi di escort.</li>' +
      '<li>Niente richieste di soldi, ricariche, regali o investimenti.</li><li>Niente contenuti sessuali espliciti, illegali, violenti o che riguardano minori.</li>' +
      '<li>Niente profili falsi o foto di altre persone.</li></ul>'],
    ['Moderazione e segnalazioni', '<p>Chiunque, anche senza account, può segnalare un contenuto illegale dalla pagina <a href="#segnala">Segnala un contenuto illegale</a>; chi è iscritto può segnalare anche dal profilo, da un commento o da una chat. ' +
      'L’amministrazione esamina le segnalazioni, controlla anche le chat e i messaggi a tempo e decide: nessuna violazione, richiamo, rimozione del contenuto o sospensione dell’account. ' +
      'Chi ha segnalato viene informato dell’esito.</p><p>Quando rimuoviamo un tuo contenuto o sospendiamo il tuo account ti spieghiamo sempre <b>cosa</b> abbiamo deciso, <b>perché</b> e <b>su quale base</b> (questi termini o la legge). ' +
      'Trovi la spiegazione nel tuo profilo (o nella schermata dell’account sospeso) e puoi <b>contestarla</b> scrivendo le tue ragioni: la decisione verrà riesaminata. Restano sempre possibili le vie previste dalla legge.</p>'],
    ['Sospensione e chiusura', '<p>Se violi questi termini l’amministratore può sospendere o eliminare il tuo account, anche senza preavviso nei casi gravi, spiegandoti il motivo. Tu puoi andartene quando vuoi: Profilo › Elimina l’account.</p>'],
    ['Il servizio', '<p>Hey U! è in fase di prova: può cambiare, avere interruzioni o errori. Per adesso è gratuito. Facciamo il possibile perché funzioni bene, ma non possiamo garantirlo sempre, nei limiti consentiti dalla legge.</p>'],
    ['Legge e contatti', '<p>Vale la legge italiana. Restano fermi i diritti che la legge riconosce ai consumatori, compreso il foro del luogo in cui vivi. Per domande: ' + CONTATTO + ' (vedi anche la pagina <a href="#contatti">Contatti</a>).</p>' +
      '<p>Ultimo aggiornamento: ' + AGGIORNATO + '.</p>']
  ];

  /* ---------- segnalare un contenuto illegale (anche senza account) ---------- */
  function paginaSegnala() {
    app.vista().innerHTML =
      '<div class="pagina legale segnala-pubblico">' +
      '<header class="testata"><button type="button" class="tondo" data-a="indietro" data-riserva="' + (A.Dati.utente() ? 'profilo' : 'scopri') + '" aria-label="Indietro">' + A.icona('indietro') + '</button>' +
      '<div><span class="occhiello">Hey U!</span><h1>Segnala un contenuto illegale</h1></div></header>' +
      '<p class="tenue">Puoi usare questo modulo anche senza account. Leggiamo ogni segnalazione e ti rispondiamo con l’esito.</p>' +
      '<form class="modulo" id="modulo-segnala" novalidate>' +
      '<label class="campo"><span>Dove si trova</span><input name="contenuto" maxlength="300" required placeholder="Il nome d’arte della persona o il link"></label>' +
      '<label class="campo"><span>Che cosa succede</span><select name="motivo">' + A.MOTIVI.map((m) => '<option value="' + m[0] + '"' + (m[0] === 'illegale' ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Perché è illegale</span><textarea name="spiegazione" rows="5" maxlength="2000" required placeholder="Spiega con precisione che cosa hai visto e perché pensi che sia illegale"></textarea></label>' +
      '<div class="due-colonne"><label class="campo"><span>Il tuo nome</span><input name="nome" maxlength="100" autocomplete="name"></label>' +
      '<label class="campo"><span>La tua email</span><input name="email" type="email" maxlength="200" autocomplete="email" inputmode="email"></label></div>' +
      '<p class="nota">Nome ed email servono solo per risponderti. Se segnali abusi su minori puoi lasciarli vuoti.</p>' +
      '<label class="spunta"><input type="checkbox" name="buona_fede"><span>Dichiaro in buona fede che le informazioni sono esatte e complete</span></label>' +
      '<button type="submit" class="bottone primario largo">' + A.icona('invia') + 'Invia la segnalazione</button></form>' +
      '<p class="esito" id="esito-segnala" role="status" aria-live="polite"></p>' +
      '<p class="nota">In caso di pericolo immediato chiama il 112.</p>' +
      '</div>';
    const f = document.getElementById('modulo-segnala');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      const b = A.$('[type=submit]', f);
      app.esegui(b, function () {
        return A.Dati.chiama('segnala_esterno', { p_contenuto: f.contenuto.value, p_spiegazione: f.spiegazione.value, p_buona_fede: f.buona_fede.checked,
          p_nome: f.nome.value, p_email: f.email.value, p_motivo: f.motivo.value });
      }).then(function (r) {
        if (r === app.ERRORE) return;
        f.reset();
        const es = document.getElementById('esito-segnala');
        es.textContent = 'Segnalazione ricevuta (numero ' + r.id + '). Grazie: la esaminiamo il prima possibile.';
        es.className = 'esito ok';
      });
    });
    window.scrollTo(0, 0);
  }
  /* ---------- contatti ---------- */
  function paginaContatti() {
    app.vista().innerHTML =
      '<div class="pagina legale">' +
      '<header class="testata"><button type="button" class="tondo" data-a="indietro" data-riserva="' + (A.Dati.utente() ? 'profilo' : 'scopri') + '" aria-label="Indietro">' + A.icona('indietro') + '</button>' +
      '<div><span class="occhiello">Hey U!</span><h1>Contatti</h1></div></header>' +
      '<section class="riquadro"><h2>Chi gestisce Hey U!</h2><p translate="no">' + TITOLARE + '</p></section>' +
      '<section class="riquadro"><h2>Scrivici</h2><p>Per qualsiasi domanda, per la privacy e per le segnalazioni: ' + CONTATTO + '.</p>' +
      '<p>Rispondiamo in italiano e in inglese.</p></section>' +
      '<section class="riquadro"><h2>Autorità</h2><p>Le autorità degli Stati dell’Unione Europea, la Commissione europea e il Comitato europeo per i servizi digitali possono scriverci allo stesso indirizzo: ' + CONTATTO + ' (in italiano o in inglese).</p></section>' +
      '<section class="riquadro"><h2>Segnalare un contenuto illegale</h2><p>Usa il <a href="#segnala">modulo per le segnalazioni</a>: funziona anche senza account.</p></section>' +
      '</div>';
    window.scrollTo(0, 0);
  }

  app.schermate.legale = function (r) {
    if (r.pagina === 'segnala') { document.body.dataset.schermata = 'legale'; return paginaSegnala(); }
    if (r.pagina === 'contatti') { document.body.dataset.schermata = 'legale'; return paginaContatti(); }
    const privacy = r.pagina === 'privacy';
    const parti = privacy ? PRIVACY : TERMINI;
    document.body.dataset.schermata = 'legale';
    app.vista().innerHTML =
      '<div class="pagina legale">' +
      '<header class="testata"><button type="button" class="tondo" data-a="indietro" data-riserva="' + (A.Dati.utente() ? 'profilo' : 'scopri') + '" aria-label="Indietro">' + A.icona('indietro') + '</button>' +
      '<div><span class="occhiello">Hey U!</span><h1>' + (privacy ? 'Informativa privacy' : 'Termini d’uso') + '</h1></div></header>' +
      (A.lingua() !== 'it' ? '<p class="avviso-legale">' + A.icona('info') + '<span>I testi legali per ora sono solo in italiano.</span></p>' : '') +
      '<div translate="no" lang="it"><p class="avviso-legale">' + A.icona('info') + '<span>Testo provvisorio: va fatto controllare da un legale prima di aprire Hey U! al pubblico.</span></p>' +
      parti.map((p) => '<section class="riquadro"><h2>' + p[0] + '</h2>' + p[1] + '</section>').join('') + '</div>' +
      '<p class="centro"><a href="#' + (privacy ? 'termini' : 'privacy') + '">' + (privacy ? 'Leggi i termini d’uso' : 'Leggi l’informativa privacy') + '</a></p>' +
      '</div>';
    window.scrollTo(0, 0);
  };

  // i collegamenti in fondo alle pagine
  A.linkLegali = function () {
    return '<p class="link-legali"><a href="#privacy">Privacy</a> · <a href="#termini">Termini d’uso</a> · <a href="#contatti">Contatti</a> · <a href="#segnala">Segnala un contenuto illegale</a></p>';
  };
})();
