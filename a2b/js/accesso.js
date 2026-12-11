/* Hey U! · entrata: accesso e iscrizione con nome d'arte e password (niente email). Nella prova si può anche entrare come una persona inventata. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;
  let modo = 'accedi'; // accedi | registrati

  function marchio() {
    return '<div class="accesso-marchio">' + A.sceltaLingua() +
      '<div class="logo enorme" aria-label="Hey U!">Hey <i>U!</i></div>' +
      '<span class="etichetta milano">' + A.icona('luogo') + 'Solo a Milano</span>' +
      '<p class="slogan">Trova a Milano le persone con le caratteristiche che cerchi.<br>Parla solo qui dentro.</p>' +
      '<ul class="punti">' +
      '<li>' + A.icona('filtri') + '<span>Scegli le caratteristiche con i filtri</span></li>' +
      '<li>' + A.icona('stella') + '<span>Voti solo da chi ti ha conosciuto, mai visibili a te</span></li>' +
      '<li>' + A.icona('chat') + '<span>Le chat partono solo su richiesta</span></li>' +
      '</ul>' +
      '<section class="annuncio-privacy" aria-labelledby="titolo-privacy"><h2 id="titolo-privacy">' + A.icona('lucchetto') + 'Niente email, niente nome vero</h2><ul>' +
      '<li><b>Nessuna email:</b> ti iscrivi solo con un nome d’arte e una password.</li>' +
      '<li><b>Nessun nome vero</b> e nessun dato che ti riconosce.</li>' +
      '<li><b>Messaggi a tempo</b> che spariscono dopo essere stati letti.</li>' +
      '<li><b>Chat con codice</b> di 4 numeri: le apri solo tu.</li></ul></section></div>';
  }

  /* ---------- prova ---------- */
  function etichettaPersona(p) {
    if (p.admin && !p.completo) return 'Vede e controlla tutto';
    const g = A.nomiVoci(p.valori).slice(0, 2).join(', ');
    const r = p.ruolo ? p.ruolo.toUpperCase() + ' · ' : '';
    return p.completo ? r + (g || 'Profilo') + (p.admin ? ' · admin' : '') : 'Profilo da completare';
  }
  function pannelloProva() {
    const persone = D.prova.persone();
    try { A.impostaFiltri(D.prova.filtri()); } catch (e) { /* senza nomi dei filtri si vede solo il nome */ }
    const ordinate = persone.slice().sort(function (a, b) {
      const peso = (x) => (x.nome === 'Marco' ? 0 : x.nome === 'Giulia' ? 1 : x.admin && !x.completo ? 2 : 3);
      const pa = peso(a), pb = peso(b);
      return pa - pb;
    });
    return '<section class="pannello accesso-pannello prova-pannello">' +
      '<span class="occhiello">Modalità prova</span>' +
      '<h2>Oppure entra come una persona inventata</h2>' +
      '<p class="nota">Per vedere come funziona. I dati restano solo in questo browser' + (D.prova.salvaSuDisco ? '' : ' (e spariscono se chiudi la pagina)') + '.</p>' +
      '<div class="persone-prova">' + ordinate.map(function (p) {
        const nome = p.nome || p.nome_arte || (p.admin ? 'Amministratore' : 'Profilo nuovo');
        const extra = p.nome === 'Marco' ? '<span class="nota-angolo">Prova come A</span>' : p.nome === 'Giulia' ? '<span class="nota-angolo">Prova come B</span>' :
          (p.admin && !p.completo ? '<span class="nota-angolo admin">Admin</span>' : '');
        return '<button type="button" class="persona-prova' + (p.nome === 'Marco' ? ' consigliata consigliata-a' : p.nome === 'Giulia' ? ' consigliata-b' : '') + '" data-a="prova-entra" data-id="' + A.esc(p.id) + '">' +
          (p.admin && !p.completo ? '<span class="avatar avatar-icona">' + A.icona('admin') + '</span>' : A.avatar(p)) +
          '<span class="persona-prova-testo"><b>' + A.esc(nome) + '</b><small data-valori="' + A.esc(p.valori.join(',')) + '">' + A.esc(etichettaPersona(p)) + '</small></span>' + extra + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="bottone testo piccolo" data-a="prova-ricomincia">' + A.icona('ricomincia') + 'Ricomincia la prova da capo</button>' +
      '</section>';
  }

  app.azioni['prova-entra'] = function (b) { D.prova.entra(b.dataset.id); };
  app.azioni['prova-ricomincia'] = function () {
    A.conferma({
      icona: 'ricomincia', titolo: 'Ricominciare la prova da capo?',
      testo: 'Le persone inventate tornano come all’inizio: spariscono i voti, le chat e i profili che hai creato tu.',
      si: 'Ricomincia', pericolo: true
    }).then(function (ok) { if (ok) { D.prova.ricomincia(); A.avviso('Prova ricominciata da capo'); } });
  };

  /* ---------- accesso: solo nome d'arte e password, niente email ---------- */
  function schermata() {
    const reg = modo === 'registrati';
    app.vista().innerHTML =
      '<div class="accesso">' + marchio() +
      '<div class="accesso-destra"><section class="pannello accesso-pannello">' +
      '<div class="interruttore-due" role="tablist">' +
      '<button type="button" role="tab" aria-selected="' + !reg + '" data-a="accesso-modo" data-modo="accedi">Accedi</button>' +
      '<button type="button" role="tab" aria-selected="' + reg + '" data-a="accesso-modo" data-modo="registrati">Registrati</button></div>' +
      '<h1>' + (reg ? 'Crea il tuo account' : 'Entra in Hey U!') + '</h1>' +
      (reg ? A.avvisoAnonimo() : '') +
      '<form class="modulo" id="modulo-accesso" novalidate>' +
      '<label class="campo"><span>Nome d’arte</span><input name="nome" maxlength="40" autocomplete="username" autocapitalize="off" spellcheck="false" required' + (reg ? ' placeholder="Es. Lupo Blu, Stella23"' : '') + '></label>' +
      '<label class="campo"><span>Password' + (reg ? ' <small class="tenue">almeno 6 caratteri</small>' : '') + '</span><input type="password" name="password" minlength="6" required autocomplete="' + (reg ? 'new-password' : 'current-password') + '"></label>' +
      (reg ? A.sceltaRuolo(null) + '<label class="spunta"><input type="checkbox" name="anonimo" required><span>Userò solo un nome d’arte: niente nome vero, cognome o altri dati che mi riconoscono</span></label>' +
        '<label class="spunta"><input type="checkbox" name="termini" required><span>Ho letto e accetto i <a href="#termini">Termini d’uso</a> e l’<a href="#privacy">Informativa privacy</a></span></label>' : '') +
      '<button type="submit" class="bottone primario largo">' + (reg ? 'Crea l’account' : 'Entra') + '</button>' +
      '</form>' +
      (reg ? '<p class="avviso-primo avviso-password">' + A.icona('lucchetto') + '<span><b>Password persa = account perso.</b> Per la tua privacy la password non viene registrata in nessun sistema: ' +
        'ne teniamo solo un’impronta cifrata, da cui non si può risalire. Nessuno può recuperarla o cambiarla al posto tuo: segnala in un posto sicuro. ' +
        'Consigliata: almeno 6 caratteri, con lettere e numeri, difficile da indovinare.</span></p>'
        : '<p class="nota">' + A.icona('lucchetto') + ' La password non è registrata da nessuna parte: se la perdi, l’account non si può recuperare.</p>') +
      A.linkLegali() + '</section>' +
      (D.modo === 'prova' ? pannelloProva() : '') +
      '</div></div>';
    const f = document.getElementById('modulo-accesso');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      const nome = f.nome.value.trim(), pw = f.password.value;
      if (!nome) { A.avviso('Scrivi il tuo nome d’arte', 'errore'); f.nome.focus(); return; }
      if (pw.length < 6) { A.avviso('La password deve avere almeno 6 caratteri', 'errore'); f.password.focus(); return; }
      const ruolo = reg && f.querySelector('input[name=ruolo]:checked') ? f.querySelector('input[name=ruolo]:checked').value : null;
      if (reg && !ruolo) { A.avviso('Scegli se sei una A (cerchi) o una B (ti fai trovare)', 'errore'); return; }
      if (reg && !f.anonimo.checked) { A.avviso('Su Hey U! si usa solo un nome d’arte: conferma che non userai il tuo nome vero', 'errore'); return; }
      if (reg && !f.termini.checked) { A.avviso('Per iscriverti devi accettare i termini d’uso e l’informativa privacy', 'errore'); return; }
      const b = f.querySelector('[type=submit]');
      app.esegui(b, function () { return reg ? D.registrati(nome, pw, ruolo) : D.accedi(nome, pw); }).then(function (r) {
        if (r !== app.ERRORE) modo = 'accedi'; // la prossima volta si torna a «Accedi»
      });
    });
  }
  app.azioni['accesso-modo'] = function (b) { modo = b.dataset.modo === 'registrati' ? 'registrati' : 'accedi'; schermata(); };

  app.schermate.nuovaPassword = function () {
    A.finestra({
      titolo: 'Scegli una nuova password',
      html: '<label class="campo"><span>Nuova password (almeno 6 caratteri)</span><input type="password" id="nuova-pw" minlength="6" autocomplete="new-password"></label>',
      si: 'Salva', no: false,
      valore: (f) => A.$('#nuova-pw', f).value
    }).then(function (pw) {
      if (typeof pw !== 'string' || pw.length < 6) { A.avviso('La password deve avere almeno 6 caratteri', 'errore'); app.schermate.nuovaPassword(); return; }
      D.nuovaPassword(pw).then(function () { A.avviso('Password cambiata'); }, A.errore);
    });
  };

  app.schermate.accesso = function () {
    document.body.dataset.schermata = 'accesso';
    schermata();
  };
})();
