/* Hey U! · l'app: guscio (barra delle schede), percorsi (#scopri, #chat…), avvisi e anteprima dell'amministratore.
 * Le singole schermate sono negli altri file (scopri.js, persona.js, chat.js, profilo.js, admin.js, accesso.js). */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app = {
    io: null,      // il profilo di chi sta guardando (nell'anteprima: la persona che l'admin sta impersonando)
    me: null,      // il profilo di chi ha fatto l'accesso
    admin: false,
    giro: 0,       // aumenta a ogni cambio di schermata: le risposte arrivate in ritardo vengono ignorate
    rotta: null,
    azioni: {},
    schermate: {},
    badge: 0,
    ERRORE: { errore: true }
  };

  /* ---------- percorsi ---------- */
  const UUID = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
  function analizza(h) {
    let m;
    if (!h || h === 'scopri') return { nome: 'scopri' };
    if (h === 'preferiti') return { nome: 'preferiti' };
    if (h === 'vetrina') return { nome: 'vetrina' };
    if (h === 'chat') return { nome: 'chat' };
    if ((m = /^chat-(\d+)$/.exec(h))) return { nome: 'chat', id: Number(m[1]) };
    if (h === 'profilo') return { nome: 'profilo' };
    if (h === 'privacy' || h === 'termini' || h === 'segnala' || h === 'contatti') return { nome: 'legale', pagina: h };
    if (h === 'modifica' || h === 'benvenuto') return { nome: 'modifica' };
    if ((m = new RegExp('^persona-' + UUID + '$').exec(h))) return { nome: 'persona', id: m[1] };
    if (h === 'admin') return { nome: 'admin', sezione: 'persone' };
    if ((m = /^admin-(valutazioni|chat|filtri|controllo|segnalazioni)$/.exec(h))) return { nome: 'admin', sezione: m[1] };
    if ((m = new RegExp('^admin-utente-' + UUID + '$').exec(h))) return { nome: 'admin', sezione: 'utente', id: m[1] };
    if ((m = /^admin-conversazione-(\d+)$/.exec(h))) return { nome: 'admin', sezione: 'conversazione', id: Number(m[1]) };
    return { nome: 'scopri' };
  }
  const hashOra = () => { try { return decodeURIComponent(location.hash.replace(/^#/, '')); } catch (e) { return ''; } };
  app.vai = function (h) { if (hashOra() === h) app.mostra(); else location.hash = h; };
  app.indietro = function (riserva) {
    if (app.storia > 1) { history.back(); return; }
    app.vai(riserva || 'scopri');
  };
  app.storia = 0;

  /* ---------- dati di base ---------- */
  app.aggiornaIo = function () {
    return D.chiama('io_profilo').then(function (io) {
      app.io = io;
      if (!D.anteprima) { app.me = io; app.admin = !!io.admin; }
      // la lingua scelta su questo telefono va anche nel profilo (per il pannello di controllo)
      if (!D.anteprima && io.completo && io.lingua && io.lingua !== A.lingua()) D.chiama('imposta_lingua', { p_lingua: A.lingua() }).catch(function () {});
      return io;
    });
  };
  app.aggiornaFiltri = function () { return D.chiama('elenco_filtri').then(A.impostaFiltri); };

  // esegue un'azione mostrando l'attesa sul bottone; se va male mostra l'errore e restituisce app.ERRORE
  app.esegui = function (btn, fn) {
    if (btn && btn.dataset.occupato) return Promise.resolve(app.ERRORE);
    if (btn) { btn.dataset.occupato = '1'; btn.classList.add('occupato'); btn.setAttribute('aria-busy', 'true'); }
    return Promise.resolve().then(fn).then(function (v) { return v; }, function (e) { A.errore(e); return app.ERRORE; })
      .then(function (v) {
        if (btn) { delete btn.dataset.occupato; btn.classList.remove('occupato'); btn.removeAttribute('aria-busy'); }
        return v;
      });
  };

  /* ---------- guscio ---------- */
  const vista = () => document.getElementById('vista');
  app.vista = vista;
  function schede() {
    const t = [];
    const completo = app.io && app.io.completo;
    // le A cercano (Scopri, Preferiti); le B si fanno trovare (Vetrina)
    if (completo && app.io.ruolo === 'b') t.push(['vetrina', 'Vetrina', 'stella'], ['chat', 'Chat', 'chat']);
    else if (completo) t.push(['scopri', 'Scopri', 'scopri'], ['preferiti', 'Preferiti', 'cuore'], ['chat', 'Chat', 'chat']);
    t.push(['profilo', D.anteprima ? 'Profilo' : 'Io', 'profilo']);
    if (app.admin && !D.anteprima) t.push(['admin', 'Admin', 'admin']);
    return t;
  }
  function disegnaGuscio(dentro, attiva) {
    document.body.classList.toggle('fuori', !dentro);
    document.body.classList.toggle('in-anteprima', !!D.anteprima);
    const barra = document.getElementById('barra'), banda = document.getElementById('banda');
    if (!dentro) { barra.innerHTML = ''; banda.innerHTML = ''; return; }
    barra.innerHTML =
      '<a class="marchio" href="#scopri" title="Vai a Scopri"><span class="logo">Hey <i>U!</i></span>' +
      (D.modo === 'prova' ? '<span class="pillola-prova"> prova</span>' : '') + '</a>' +
      '<nav class="schede" aria-label="Sezioni">' + schede().map(function (s) {
        const on = attiva === s[0];
        return '<a href="#' + s[0] + '" class="scheda' + (on ? ' attiva' : '') + '"' + (on ? ' aria-current="page"' : '') + ' data-scheda="' + s[0] + '">' +
          A.icona(s[2]) + '<span>' + s[1] + '</span>' + (s[0] === 'chat' ? '<b class="badge"' + (app.badge ? '' : ' hidden') + '>' + app.badge + '</b>' : '') + '</a>';
      }).join('') + '</nav>';
    banda.innerHTML = D.anteprima
      ? '<div class="banda-anteprima" role="status">' + A.icona('occhio') + '<span>Stai guardando l’app come <b>' + A.esc(D.anteprima.nome || 'questa persona') + '</b> · sola lettura</span>' +
        '<button type="button" class="bottone piccolo" data-a="esci-anteprima">Esci</button></div>'
      : '';
  }
  app.segnaScheda = function (nome) {
    A.$$('#barra .scheda').forEach(function (a) {
      const on = a.dataset.scheda === nome;
      a.classList.toggle('attiva', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  };

  /* ---------- contatore delle chat ---------- */
  let badgeInCorso = false;
  app.aggiornaBadge = function () {
    if (!D.utente() || !app.io || !app.io.completo || badgeInCorso) return Promise.resolve();
    badgeInCorso = true;
    const chiave = D.chiave();
    return D.chiama('le_mie_chat').then(function (el) {
      if (chiave !== D.chiave()) return;
      app.badge = el.filter((c) => c.non_letti > 0 || (c.direzione === 'ricevuta' && c.stato === 'in_attesa')).length;
      A.$$('#barra .badge').forEach(function (b) { b.textContent = app.badge > 9 ? '9+' : app.badge; b.hidden = !app.badge; });
      try { document.title = (app.badge ? '(' + app.badge + ') ' : '') + 'Hey U!'; } catch (e) { /* niente */ }
    }, function () { /* in silenzio */ }).then(function () { badgeInCorso = false; });
  };

  /* ---------- mostra la schermata giusta ---------- */
  // all'apertura del sito: prima di tutto si conferma di essere maggiorenni (privacy e termini si leggono comunque)
  const MAGGIORENNE = 'a2b_maggiorenne';
  function maggiorenne() { try { return localStorage.getItem(MAGGIORENNE) === 'si' || sessionStorage.getItem(MAGGIORENNE) === 'si'; } catch (e) { return app.maggiorenne === true; } }
  function porta(no) {
    document.body.classList.remove('in-conversazione');
    disegnaGuscio(false);
    vista().innerHTML = '<div class="porta"><div class="porta-scheda" role="dialog" aria-modal="true" aria-labelledby="porta-titolo">' +
      A.sceltaLingua() +
      '<div class="logo porta-logo" aria-hidden="true">Hey <i>U!</i></div><span class="etichetta milano">' + A.icona('luogo') + 'Solo a Milano</span>' +
      (no ? '<h1 id="porta-titolo">Hey U! è solo per maggiorenni</h1><p class="tenue">Torna a trovarci quando avrai 18 anni.</p>' +
        '<button type="button" class="bottone secondario piccolo" data-a="porta-indietro">Ho sbagliato, torna indietro</button>' :
        '<h1 id="porta-titolo">Hai almeno 18 anni?</h1><p class="tenue">Hey U! è solo per persone maggiorenni. Per entrare devi confermarlo.</p>' +
        '<div class="fila centro"><button type="button" class="bottone primario" data-a="porta-si">Sì, ho almeno 18 anni</button>' +
        '<button type="button" class="bottone secondario" data-a="porta-no">No</button></div>') +
      A.linkLegali() + '</div></div>';
    const b = vista().querySelector('.porta .bottone'); if (b) b.focus();
  }
  app.azioni['lingua'] = function (b) {
    const l = b.dataset.l;
    if (l === A.lingua()) return;
    const salva = D.utente() && app.io && app.io.completo && !D.anteprima ? D.chiama('imposta_lingua', { p_lingua: l }).catch(function () {}) : Promise.resolve();
    salva.then(function () { A.cambiaLingua(l); });
  };
  app.azioni['contesta'] = function (b) {
    A.contesta(Number(b.dataset.id)).then(function (ok) {
      if (!ok) return;
      D.chiama('le_mie_comunicazioni').then(function (k) { const el = document.getElementById('comunicazioni'); if (el) el.innerHTML = A.htmlComunicazioni(k); }, function () {});
    });
  };
  app.azioni['porta-si'] = function () {
    app.maggiorenne = true;
    try { localStorage.setItem(MAGGIORENNE, 'si'); } catch (e) { try { sessionStorage.setItem(MAGGIORENNE, 'si'); } catch (e2) { /* resta in memoria */ } }
    app.mostra();
  };
  app.azioni['porta-no'] = function () { porta(true); };
  app.azioni['porta-indietro'] = function () { porta(false); };

  // dopo l'accesso tutto è oscurato finché non si scrive il codice (per ora 0000 per tutti).
  // Vale per questa scheda del browser: chiudendola, o entrando con un'altra persona, si richiude.
  const APERTA = 'a2b_aperta';
  function codiceApp() { const k = (window.A2B_CONFIG || {}).codiceApp; return k && /^[0-9]{4}$/.test(k) ? k : null; }
  function sbloccata() {
    if (!codiceApp()) return true;
    try { return sessionStorage.getItem(APERTA) === D.utente(); } catch (e) { return app.aperta === D.utente(); }
  }
  function lucchetto() {
    document.body.classList.remove('in-conversazione');
    disegnaGuscio(false);
    vista().innerHTML = '<div class="porta lucchetto-app"><div class="porta-scheda" role="dialog" aria-modal="true" aria-labelledby="lucchetto-titolo">' +
      '<div class="logo porta-logo" aria-hidden="true">Hey <i>U!</i></div>' +
      '<h1 id="lucchetto-titolo">' + A.icona('lucchetto') + ' Scrivi il codice</h1><p class="tenue">Per vedere Hey U! serve il codice di 4 numeri.</p>' +
      A.tastiera('codice-app') + '<p class="nota" id="codice-app-esito" role="status" aria-live="polite"></p>' +
      '<button type="button" class="bottone testo piccolo" data-a="esci">' + A.icona('esci') + 'Esci</button></div></div>';
    A.preparaTastiera('codice-app', function (k) {
      if (k !== codiceApp()) { const e = document.getElementById('codice-app-esito'); if (e) e.textContent = 'Codice sbagliato'; return false; }
      app.aperta = D.utente();
      try { sessionStorage.setItem(APERTA, D.utente()); } catch (e) { /* resta in memoria */ }
      app.mostra();
      return true;
    });
  }

  app.mostra = function () {
    const giro = ++app.giro;
    let r = analizza(hashOra());
    app.rotta = r;
    if (!maggiorenne() && app.maggiorenne !== true && r.nome !== 'legale') { porta(false); return; }
    if (D.utente() && !sbloccata() && r.nome !== 'legale') { lucchetto(); return; }
    if (!D.utente()) {
      document.body.classList.remove('in-conversazione');
      disegnaGuscio(false);
      return r.nome === 'legale' ? app.schermate.legale(r, giro) : app.schermate.accesso(r, giro);
    }
    const pronto = app.io ? Promise.resolve() : Promise.all([app.aggiornaIo(), A.filtri.length ? null : app.aggiornaFiltri()]);
    return pronto.then(function () {
      if (giro !== app.giro) return;
      const io = app.io;
      // dove non si può stare si viene spostati, e l'indirizzo segue
      let altrove = null;
      if (r.nome === 'admin' && (!app.admin || D.anteprima)) altrove = 'scopri';
      if (io.completo && io.ruolo === 'b' && (r.nome === 'scopri' || r.nome === 'preferiti')) altrove = 'vetrina';
      if (r.nome === 'vetrina' && io.ruolo !== 'b') altrove = 'scopri';
      if (!io.completo && r.nome !== 'legale') {
        if (D.anteprima) { if (r.nome !== 'profilo') altrove = 'profilo'; }
        else if (app.admin) { if (['admin', 'profilo', 'modifica', 'persona'].indexOf(r.nome) < 0) altrove = 'admin'; }
        else if (r.nome !== 'modifica') altrove = 'benvenuto';
      }
      if (altrove && altrove !== hashOra()) { location.replace('#' + altrove); return; }
      app.rotta = r;
      disegnaGuscio(true, r.nome);
      document.body.dataset.schermata = r.nome;
      document.body.classList.toggle('in-conversazione', r.nome === 'chat' && !!r.id);
      if (!app.badgeFatto) { app.badgeFatto = true; app.aggiornaBadge(); }
      return app.schermate[r.nome](r, giro);
    }).catch(function (e) {
      if (giro !== app.giro) return;
      disegnaGuscio(false);
      const sospeso = /sospeso/i.test(e && e.message);
      vista().innerHTML = A.vuoto(sospeso ? 'pausa' : 'info', sospeso ? 'Account sospeso' : 'Non riesco a caricare l’app',
        sospeso ? 'Il tuo account è stato sospeso dall’amministrazione.' : (e && e.message) || '',
        '<div class="fila centro">' + (sospeso ? '' : '<button class="bottone primario" data-a="riprova">Riprova</button>') +
        '<button class="bottone secondario" data-a="esci">Esci</button></div>') + (sospeso ? '<div class="pagina" id="comunicazioni"></div>' : '');
      // chi è sospeso legge il perché e può contestare
      if (sospeso) D.chiama('le_mie_comunicazioni').then(function (k) { const el = document.getElementById('comunicazioni'); if (el) el.innerHTML = A.htmlComunicazioni(k); }, function () {});
    });
  };
  app.ridisegna = function () { app.mostra(); };

  /* ---------- azioni comuni ---------- */
  app.azioni['riprova'] = function () { app.io = null; app.mostra(); };
  app.azioni['esci'] = function (b) {
    app.esegui(b, function () { return D.esci(); });
  };
  app.azioni['esci-anteprima'] = function () {
    const id = D.anteprima && D.anteprima.id;
    D.esciAnteprima();
    app.vai(id ? 'admin-utente-' + id : 'admin');
  };
  app.azioni['vai'] = function (b) { app.vai(b.dataset.vai); };
  app.azioni['ricarica-pagina'] = function () { location.reload(); };
  app.azioni['indietro'] = function (b) { app.indietro(b.dataset.riserva); };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const f = app.azioni[el.dataset.a];
    if (!f) return;
    e.preventDefault();
    f(el, e);
  });

  /* ---------- eventi dai dati ---------- */
  function azzera() {
    app.io = null; app.badge = 0; app.badgeFatto = false;
    Object.keys(app.schermate).forEach(function (k) { const s = app.schermate[k]; if (s && s.azzera) s.azzera(); });
  }
  D.ascolta('utente', function () {
    azzera(); app.me = null; app.admin = false; A.impostaFiltri([]);
    if (D.utente()) { if (hashOra() !== 'scopri') location.hash = 'scopri'; else app.mostra(); } else app.mostra();
  });
  D.ascolta('anteprima', function (a) {
    azzera();
    if (a) app.vai('profilo'); // all'inizio dell'anteprima: come si vede questa persona
  });
  function aggiornamento() {
    if (!D.utente()) return;
    app.aggiornaBadge();
    const s = app.rotta && app.schermate[app.rotta.nome];
    if (s && s.aggiorna) s.aggiorna(app.rotta);
  }
  D.ascolta('avviso', aggiornamento);
  D.ascolta('controllo', aggiornamento);
  D.ascolta('cambiato', function () {
    if (!D.utente()) { app.mostra(); return; }
    // nella prova i dati possono cambiare da un'altra scheda del browser
    Promise.resolve(app.io ? app.aggiornaIo() : null).then(aggiornamento, aggiornamento);
  });
  D.ascolta('nuova-password', function () { if (app.schermate.nuovaPassword) app.schermate.nuovaPassword(); });

  window.addEventListener('hashchange', function () { app.storia++; app.mostra(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') aggiornamento(); });

  /* ---------- partenza ---------- */
  function parti() {
    vista().innerHTML = A.caricamento('Apro Hey U!…');
    D.avvia().then(function () { app.storia = 0; app.mostra(); }, function (e) {
      vista().innerHTML = A.vuoto('info', 'Non riesco ad aprire Hey U!', e.message, '<button class="bottone primario" data-a="ricarica-pagina">Riprova</button>');
    });
    if ('serviceWorker' in navigator && D.modo === 'vero' && location.protocol === 'https:') {
      try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* nelle anteprime non è permesso */ }
    }
  }
  app.parti = parti; // la chiama js/avvio.js, l'ultimo file caricato
})();
