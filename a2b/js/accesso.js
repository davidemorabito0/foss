/* A2B · entrata: nella prova si sceglie una persona inventata; dal vivo accesso e registrazione con email. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;
  let modo = 'accedi'; // accedi | registrati | recupera

  function marchio() {
    return '<div class="accesso-marchio">' +
      '<div class="logo enorme" aria-label="A2B">A<i>2</i>B</div>' +
      '<p class="slogan">Trova le persone con le caratteristiche che cerchi.<br>Parla solo qui dentro.</p>' +
      '<ul class="punti">' +
      '<li>' + A.icona('filtri') + '<span>Scegli le caratteristiche con i filtri</span></li>' +
      '<li>' + A.icona('stella') + '<span>Voti solo da chi ti ha conosciuto, mai visibili a te</span></li>' +
      '<li>' + A.icona('chat') + '<span>Le chat partono solo su richiesta</span></li>' +
      '</ul></div>';
  }

  /* ---------- prova ---------- */
  function etichettaPersona(p) {
    if (p.admin && !p.completo) return 'Vede e controlla tutto';
    const g = A.nomiVoci(p.valori).slice(0, 2).join(', ');
    return p.completo ? (g || 'Profilo') + (p.admin ? ' · admin' : '') : 'Profilo da completare';
  }
  function schermataProva() {
    const persone = D.prova.persone();
    try { A.impostaFiltri(D.prova.filtri()); } catch (e) { /* senza nomi dei filtri si vede solo il nome */ }
    const ordinate = persone.slice().sort(function (a, b) {
      const pa = a.nome === 'Giulia' ? 0 : a.admin && !a.completo ? 1 : 2, pb = b.nome === 'Giulia' ? 0 : b.admin && !b.completo ? 1 : 2;
      return pa - pb;
    });
    app.vista().innerHTML =
      '<div class="accesso">' + marchio() +
      '<section class="pannello accesso-pannello">' +
      '<span class="occhiello">Modalità prova</span>' +
      '<h1>Entra come una di queste persone</h1>' +
      '<p class="tenue">Sono tutte inventate. I dati restano solo in questo browser' + (D.prova.salvaSuDisco ? '' : ' (e spariscono se chiudi la pagina)') + '. Cambia persona quando vuoi: vedrai l’app con i suoi occhi.</p>' +
      '<div class="persone-prova">' + ordinate.map(function (p) {
        const nome = p.nome || (p.admin ? 'Amministratore' : 'Profilo nuovo');
        const extra = p.nome === 'Giulia' ? '<span class="nota-angolo">Inizia da qui</span>' : (p.admin && !p.completo ? '<span class="nota-angolo admin">Admin</span>' : '');
        return '<button type="button" class="persona-prova' + (p.nome === 'Giulia' ? ' consigliata' : '') + '" data-a="prova-entra" data-id="' + A.esc(p.id) + '">' +
          (p.admin && !p.completo ? '<span class="avatar avatar-icona">' + A.icona('admin') + '</span>' : A.avatar(p)) +
          '<span class="persona-prova-testo"><b>' + A.esc(nome) + '</b><small data-valori="' + A.esc(p.valori.join(',')) + '">' + A.esc(etichettaPersona(p)) + '</small></span>' + extra + '</button>';
      }).join('') + '</div>' +
      '<div class="fila">' +
      '<button type="button" class="bottone secondario" data-a="prova-nuovo">' + A.icona('piu') + 'Crea un profilo nuovo</button>' +
      '<button type="button" class="bottone testo" data-a="prova-ricomincia">' + A.icona('ricomincia') + 'Ricomincia da capo</button>' +
      '</div>' + A.linkLegali() + '</section></div>';
  }

  app.azioni['prova-entra'] = function (b) { D.prova.entra(b.dataset.id); };
  app.azioni['prova-nuovo'] = function () { D.prova.nuovo(); };
  app.azioni['prova-ricomincia'] = function () {
    A.conferma({
      icona: 'ricomincia', titolo: 'Ricominciare la prova da capo?',
      testo: 'Le persone inventate tornano come all’inizio: spariscono i voti, le chat e i profili che hai creato tu.',
      si: 'Ricomincia', pericolo: true
    }).then(function (ok) { if (ok) { D.prova.ricomincia(); A.avviso('Prova ricominciata da capo'); } });
  };

  /* ---------- dal vivo ---------- */
  function schermataVera() {
    const titoli = { accedi: 'Accedi ad A2B', registrati: 'Crea il tuo account', recupera: 'Recupera la password' };
    app.vista().innerHTML =
      '<div class="accesso">' + marchio() +
      '<section class="pannello accesso-pannello">' +
      (modo === 'recupera' ? '' :
        '<div class="interruttore-due" role="tablist">' +
        '<button type="button" role="tab" aria-selected="' + (modo === 'accedi') + '" data-a="accesso-modo" data-modo="accedi">Accedi</button>' +
        '<button type="button" role="tab" aria-selected="' + (modo === 'registrati') + '" data-a="accesso-modo" data-modo="registrati">Registrati</button></div>') +
      '<h1>' + titoli[modo] + '</h1>' +
      (modo === 'registrati' ? A.avvisoAnonimo() : '') +
      '<form class="modulo" id="modulo-accesso" novalidate>' +
      '<label class="campo"><span>Email</span><input type="email" name="email" autocomplete="email" inputmode="email" required></label>' +
      (modo === 'recupera' ? '' :
        '<label class="campo"><span>Password</span><input type="password" name="password" minlength="8" required autocomplete="' + (modo === 'registrati' ? 'new-password' : 'current-password') + '"></label>') +
      (modo === 'registrati' ? '<label class="spunta"><input type="checkbox" name="maggiorenne" required><span>Ho almeno 18 anni e accetto che il mio profilo sia visibile alle altre persone iscritte</span></label>' +
        '<label class="spunta"><input type="checkbox" name="anonimo" required><span>Userò solo un nome d’arte: niente nome vero, cognome o altri dati che mi riconoscono</span></label>' +
        '<label class="spunta"><input type="checkbox" name="termini" required><span>Ho letto e accetto i <a href="#termini">Termini d’uso</a> e l’<a href="#privacy">Informativa privacy</a></span></label>' : '') +
      '<button type="submit" class="bottone primario largo">' + (modo === 'accedi' ? 'Accedi' : modo === 'registrati' ? 'Crea l’account' : 'Mandami il link') + '</button>' +
      '</form>' +
      (modo === 'accedi' ? '<button type="button" class="bottone testo" data-a="accesso-modo" data-modo="recupera">Password dimenticata?</button>' : '') +
      (modo === 'recupera' ? '<button type="button" class="bottone testo" data-a="accesso-modo" data-modo="accedi">' + A.icona('indietro') + 'Torna all’accesso</button>' : '') +
      '<p class="esito" id="esito-accesso" role="status" aria-live="polite"></p>' + A.linkLegali() +
      '</section></div>';
    const f = document.getElementById('modulo-accesso');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = f.email.value.trim(), pw = f.password ? f.password.value : '';
      const esito = document.getElementById('esito-accesso');
      esito.textContent = ''; esito.className = 'esito';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { A.avviso('Scrivi un’email valida', 'errore'); f.email.focus(); return; }
      if (modo !== 'recupera' && pw.length < 8) { A.avviso('La password deve avere almeno 8 caratteri', 'errore'); f.password.focus(); return; }
      if (modo === 'registrati' && !f.maggiorenne.checked) { A.avviso('Per iscriverti devi avere almeno 18 anni', 'errore'); return; }
      if (modo === 'registrati' && !f.anonimo.checked) { A.avviso('Su A2B si usa solo un nome d’arte: conferma che non userai il tuo nome vero', 'errore'); return; }
      if (modo === 'registrati' && !f.termini.checked) { A.avviso('Per iscriverti devi accettare i termini d’uso e l’informativa privacy', 'errore'); return; }
      const b = f.querySelector('[type=submit]');
      app.esegui(b, function () {
        if (modo === 'accedi') return D.accedi(email, pw);
        if (modo === 'registrati') return D.registrati(email, pw);
        return D.recupera(email);
      }).then(function (r) {
        if (r === app.ERRORE) return;
        if (modo === 'registrati' && r && r.daConfermare) { esito.textContent = 'Fatto! Ti abbiamo mandato un’email: apri il link per confermare e poi accedi.'; esito.className = 'esito ok'; }
        if (modo === 'recupera') { esito.textContent = 'Se l’email è registrata, ti arriva un link per scegliere una nuova password.'; esito.className = 'esito ok'; }
      });
    });
  }
  app.azioni['accesso-modo'] = function (b) { modo = b.dataset.modo; schermataVera(); };

  app.schermate.nuovaPassword = function () {
    A.finestra({
      titolo: 'Scegli una nuova password',
      html: '<label class="campo"><span>Nuova password (almeno 8 caratteri)</span><input type="password" id="nuova-pw" minlength="8" autocomplete="new-password"></label>',
      si: 'Salva', no: false,
      valore: (f) => A.$('#nuova-pw', f).value
    }).then(function (pw) {
      if (typeof pw !== 'string' || pw.length < 8) { A.avviso('La password deve avere almeno 8 caratteri', 'errore'); app.schermate.nuovaPassword(); return; }
      D.nuovaPassword(pw).then(function () { A.avviso('Password cambiata'); }, A.errore);
    });
  };

  app.schermate.accesso = function () {
    document.body.dataset.schermata = 'accesso';
    if (D.modo === 'prova') schermataProva(); else schermataVera();
  };
})();
