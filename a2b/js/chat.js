/* A2B · chat: elenco (richieste per te, chat attive, richieste inviate) e conversazione.
 * Chi riceve una richiesta vede subito la valutazione di chi scrive e decide: rispondere, lasciare in attesa o bloccare.
 * Chi viene bloccato non se ne accorge: per lui la richiesta resta «in attesa». */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;
  let elenco = null;   // ultime chat lette
  let aperta = null;   // la conversazione aperta
  let bozze = {};      // testo non ancora inviato, per chat
  let segnati = {};    // per chat: l'ultimo messaggio dell'altra persona già segnato come letto

  const largo = () => window.matchMedia('(min-width: 980px)').matches;

  /* ---------- elenco ---------- */
  function riga(c, attiva) {
    const o = c.altro;
    let sotto;
    if (c.direzione === 'ricevuta' && c.stato === 'in_attesa') sotto = c.ultimo ? A.esc(c.ultimo.testo) : 'Vuole chattare con te';
    else if (c.direzione === 'inviata' && c.stato === 'in_attesa') sotto = 'In attesa di risposta';
    else sotto = c.ultimo ? (c.ultimo.mio ? '<span class="tenue">Tu:</span> ' : '') + A.esc(c.ultimo.testo) : '<span class="tenue">Nessun messaggio</span>';
    const richiesta = c.direzione === 'ricevuta' && c.stato === 'in_attesa';
    return '<a class="riga-chat' + (c.non_letti ? ' da-leggere' : '') + (attiva ? ' attiva' : '') + (richiesta ? ' richiesta' : '') + '" href="#chat-' + c.id + '"' + (attiva ? ' aria-current="true"' : '') + '>' +
      A.avatar(o) +
      '<span class="riga-centro">' +
      '<span class="riga-alto"><b>' + A.esc(o.nome) + '</b>' + (richiesta ? A.pastiglia(o.valutazione, 'grande') : '') + '<time>' + A.orarioBreve(c.aggiornata_il) + '</time></span>' +
      '<span class="riga-basso"><span class="riga-testo">' + sotto + '</span>' + (c.non_letti ? '<b class="badge">' + c.non_letti + '</b>' : '') + '</span>' +
      '</span></a>';
  }
  function htmlElenco(idAperta) {
    if (!elenco) return A.caricamento();
    const ricevute = elenco.filter((c) => c.direzione === 'ricevuta' && c.stato === 'in_attesa');
    const attive = elenco.filter((c) => c.stato === 'attiva');
    const inviate = elenco.filter((c) => c.direzione === 'inviata' && c.stato === 'in_attesa');
    if (!elenco.length) {
      return A.vuoto('chat', 'Ancora nessuna chat', 'Apri un profilo in Scopri e chiedi di chattare. Quando qualcuno ti scrive, la richiesta arriva qui.',
        '<a class="bottone primario" href="#scopri">' + A.icona('scopri') + 'Vai a Scopri</a>');
    }
    const sezione = (titolo, el, nota) => el.length
      ? '<section class="gruppo-chat"><h2>' + titolo + ' <span class="conta">' + el.length + '</span></h2>' + (nota ? '<p class="nota">' + nota + '</p>' : '') +
        el.map((c) => riga(c, c.id === idAperta)).join('') + '</section>' : '';
    return sezione('Richieste per te', ricevute, 'Guarda la valutazione e decidi tu: rispondere, lasciare in attesa o bloccare.') +
      sezione('Chat', attive) + sezione('In attesa di risposta', inviate);
  }

  /* ---------- conversazione ---------- */
  function bolle(c) {
    let html = '', giorno = '';
    if (c.altri_prima) html += '<button type="button" class="bottone testo centro" data-a="chat-precedenti">Messaggi precedenti</button>';
    c.messaggi.forEach(function (m) {
      const g = A.giorno(m.creato_il);
      if (g !== giorno) { giorno = g; html += '<div class="giorno"><span>' + g + '</span></div>'; }
      const spunte = m.mio && c.stato === 'attiva'
        ? '<span class="spunte' + (m.letto ? ' lette' : '') + '" title="' + (m.letto ? 'Letto' : 'Inviato') + '">' + (m.letto ? '✓✓' : '✓') + '</span>' : '';
      html += '<div class="bolla ' + (m.mio ? 'mia' : 'sua') + '" data-id="' + m.id + '"><p>' + A.testoLungo(m.testo) + '</p>' +
        '<span class="bolla-meta">' + A.ora(m.creato_il) + spunte + '</span></div>';
    });
    if (!c.messaggi.length) html += '<p class="nota centro">Nessun messaggio.</p>';
    return html;
  }
  function pannelloRichiesta(c) {
    const o = c.altro, v = o.valutazione || { media: null, numero: 0 };
    return '<div class="richiesta">' +
      '<span class="occhiello">Richiesta di chat</span>' +
      '<h2>' + A.esc(o.nome) + ' vuole chattare con te</h2>' +
      '<div class="richiesta-voto ' + A.fasciaVoto(v.media) + '">' +
      (v.numero ? '<div class="voti-numero ' + A.fasciaVoto(v.media) + '"><b>' + A.media(v.media) + '</b><small>/10</small></div>' +
        '<div>' + A.stelle(v.media, 'grandi') + '<p>' + v.numero + ' valutazion' + (v.numero === 1 ? 'e' : 'i') + ' ricevut' + (v.numero === 1 ? 'a' : 'e') + '</p></div>'
        : '<div><b>Profilo nuovo</b><p>Nessuno l’ha ancora valutato.</p></div>') +
      '</div>' +
      '<a class="bottone testo" href="#persona-' + o.id + '">' + A.icona('occhio') + 'Vedi profilo e commenti</a>' +
      '<div class="fila centro">' +
      '<button type="button" class="bottone primario" data-a="chat-accetta">' + A.icona('chat') + 'Rispondi</button>' +
      '<a class="bottone secondario" href="#chat">Lascia in attesa</a></div>' +
      '<button type="button" class="bottone testo pericolo" data-a="chat-blocca">' + A.icona('blocca') + 'Blocca</button>' +
      '<p class="nota">Se lasci in attesa o blocchi, ' + A.esc(o.nome) + ' vedrà solo «in attesa di risposta». Del blocco non saprà mai nulla.</p>' +
      '</div>';
  }
  function piede(c) {
    if (c.stato === 'in_attesa' && c.direzione === 'inviata') {
      return '<div class="piede-chat info">' + A.icona('lucchetto') + '<div><b>Richiesta inviata</b><p>Potrai scrivere di nuovo quando ' + A.esc(c.altro.nome) + ' risponde.</p></div>' +
        '<button type="button" class="bottone testo" data-a="chat-annulla">Ritira</button></div>';
    }
    if (c.stato === 'in_attesa' && c.direzione === 'ricevuta') return '';
    if (!c.puo_scrivere) return '<div class="piede-chat info">Non puoi scrivere in questa chat.</div>';
    return '<form class="piede-chat" id="modulo-chat" novalidate>' +
      '<textarea name="testo" rows="1" maxlength="2000" placeholder="Scrivi un messaggio" aria-label="Messaggio">' + A.esc(bozze[c.id] || '') + '</textarea>' +
      '<button type="submit" class="tondo invia" aria-label="Invia">' + A.icona('invia') + '</button></form>';
  }
  function htmlConversazione(c) {
    const o = c.altro;
    return '<header class="testata-chat">' +
      '<a class="tondo solo-stretto" href="#chat" aria-label="Torna alle chat">' + A.icona('indietro') + '</a>' +
      '<a class="chi" href="#persona-' + o.id + '">' + A.avatar(o) + '<span><h1 class="chi-nome">' + A.esc(o.nome) + (o.eta != null ? ', ' + o.eta : '') + '</h1>' +
      '<small>' + (c.stato === 'attiva' ? 'Chat attiva' : c.direzione === 'inviata' ? 'In attesa di risposta' : 'Ti ha chiesto di chattare') + '</small></span></a>' +
      A.pastiglia(o.valutazione) +
      (c.stato === 'attiva' ? '<button type="button" class="tondo" data-a="chat-menu" aria-label="Altre azioni">' + A.icona('puntini') + '</button>' : '') +
      '</header>' +
      '<div class="messaggi" id="messaggi" role="log" aria-label="Messaggi" tabindex="0">' +
      (c.stato === 'in_attesa' && c.direzione === 'ricevuta' ? pannelloRichiesta(c) : '') +
      bolle(c) + '</div>' + piede(c);
  }

  function disegna(r) {
    const conAperta = !!(r && r.id);
    app.vista().innerHTML =
      '<div class="pagina chat-pagina' + (conAperta ? ' con-conversazione' : '') + '">' +
      '<aside class="chat-elenco" aria-label="Elenco delle chat"><header class="testata"><div><span class="occhiello">Chat</span><h1>Le tue chat</h1></div></header>' +
      '<div id="elenco-chat">' + htmlElenco(r && r.id) + '</div></aside>' +
      '<section class="chat-conversazione" id="conversazione">' +
      (conAperta ? (aperta && aperta.id === r.id ? htmlConversazione(aperta) : A.caricamento()) : '<div class="scegli-chat">' + A.icona('chat') + '<p>Scegli una chat</p></div>') +
      '</section></div>';
    if (conAperta && aperta && aperta.id === r.id) dopoConversazione(true);
  }
  function dopoConversazione(inFondo) {
    const box = document.getElementById('messaggi');
    if (box && inFondo) box.scrollTop = box.scrollHeight;
    const f = document.getElementById('modulo-chat');
    if (!f) return;
    const ta = f.testo;
    A.crescita(ta);
    ta.addEventListener('input', function () { bozze[aperta.id] = ta.value; A.crescita(ta); });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && largo()) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : invia(e); }
    });
    f.addEventListener('submit', invia);
    if (largo()) ta.focus({ preventScroll: true });
  }

  function leggiElenco() {
    const chiave = D.chiave();
    return D.chiama('le_mie_chat').then(function (el) { if (chiave === D.chiave()) elenco = el; return el; });
  }
  function apri(id) {
    const chiave = D.chiave();
    return D.chiama('apri_chat', { p_chat: id }).then(function (c) {
      if (chiave !== D.chiave()) return null;
      aperta = c;
      const ultimoSuo = c.messaggi.reduce((x, m) => (!m.mio && m.id > x ? m.id : x), 0);
      if (!D.anteprima && ultimoSuo > (segnati[id] || 0)) {
        segnati[id] = ultimoSuo; // si segna «letto» solo quando arriva qualcosa di nuovo
        D.chiama('segna_letta', { p_chat: id }).then(function () {
          const x = elenco && elenco.find((e) => e.id === id);
          if (x && x.non_letti) { x.non_letti = 0; const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); }
          app.aggiornaBadge();
        }, function () {});
      }
      return c;
    });
  }

  function invia(e) {
    e.preventDefault();
    const f = document.getElementById('modulo-chat');
    if (!f || !aperta) return;
    const testo = f.testo.value.trim();
    if (!testo) return;
    const b = A.$('[type=submit]', f), id = aperta.id;
    app.esegui(b, function () { return D.chiama('scrivi', { p_chat: id, p_testo: testo }); }).then(function (m) {
      if (m === app.ERRORE || !aperta || aperta.id !== id) return;
      bozze[id] = '';
      f.testo.value = '';
      A.crescita(f.testo);
      aperta.messaggi.push(m);
      if (aperta.stato === 'in_attesa') aperta.stato = 'attiva';
      const box = document.getElementById('messaggi');
      if (box) { box.innerHTML = bolle(aperta); box.scrollTop = box.scrollHeight; }
      leggiElenco().then(function () { const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); });
    });
  }

  /* ---------- azioni ---------- */
  app.azioni['chat-accetta'] = function (b) {
    const id = aperta.id;
    app.esegui(b, function () { return D.chiama('accetta_chat', { p_chat: id }); }).then(function (r) {
      if (r === app.ERRORE) return;
      A.avviso('Ora potete scrivervi');
      Promise.all([apri(id), leggiElenco()]).then(function () {
        disegna(app.rotta);
        app.aggiornaBadge();
        const ta = A.$('#modulo-chat textarea');
        if (ta) ta.focus();
      });
    });
  };
  function blocca(b) {
    const o = aperta.altro;
    A.conferma({
      icona: 'blocca', titolo: 'Bloccare ' + o.nome + '?',
      testo: o.nome + ' non lo saprà: vedrà la richiesta sempre «in attesa» e i suoi nuovi messaggi non ti arriveranno. La chat sparisce dal tuo elenco; puoi sbloccare dal tuo profilo.',
      si: 'Blocca', pericolo: true
    }).then(function (ok) {
      if (!ok) return;
      app.esegui(b, function () { return D.chiama('blocca', { p_id: o.id }); }).then(function (r) {
        if (r === app.ERRORE) return;
        if (app.schermate.scopri.togli) app.schermate.scopri.togli(o.id);
        A.avviso('Blocco attivo: ' + o.nome + ' non lo saprà');
        aperta = null;
        app.aggiornaBadge();
        app.vai('chat');
      });
    });
  }
  app.azioni['chat-blocca'] = blocca;
  app.azioni['chat-annulla'] = function (b) {
    const id = aperta.id, nome = aperta.altro.nome;
    A.conferma({ titolo: 'Ritirare la richiesta?', testo: 'La richiesta a ' + nome + ' sparisce, insieme al tuo messaggio.', si: 'Ritira', pericolo: true }).then(function (ok) {
      if (!ok) return;
      app.esegui(b, function () { return D.chiama('annulla_richiesta', { p_chat: id }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso('Richiesta ritirata');
        aperta = null;
        app.vai('chat');
      });
    });
  };
  app.azioni['chat-menu'] = function (b) {
    const o = aperta.altro;
    A.finestra({
      titolo: o.nome,
      html: '<div class="menu-azioni"><a class="bottone secondario largo" href="#persona-' + o.id + '" data-f="no">' + A.icona('profilo') + 'Vedi il profilo e le valutazioni</a></div>' +
        '<p class="nota">Se blocchi ' + A.esc(o.nome) + ', non lo saprà: i suoi messaggi semplicemente non ti arriveranno più.</p>',
      si: 'Blocca', no: 'Chiudi', pericolo: true
    }).then(function (sceltaBlocca) { if (sceltaBlocca) blocca(b); });
  };
  app.azioni['chat-precedenti'] = function (b) {
    const c = aperta, primo = c.messaggi[0];
    if (!primo) return;
    app.esegui(b, function () { return D.chiama('apri_chat', { p_chat: c.id, p_prima_di: primo.id }); }).then(function (r) {
      if (r === app.ERRORE || aperta !== c) return;
      const box = document.getElementById('messaggi');
      const daFondo = box ? box.scrollHeight - box.scrollTop : 0;
      c.messaggi = r.messaggi.concat(c.messaggi);
      c.altri_prima = r.altri_prima;
      if (box) { box.innerHTML = (c.stato === 'in_attesa' && c.direzione === 'ricevuta' ? pannelloRichiesta(c) : '') + bolle(c); box.scrollTop = box.scrollHeight - daFondo; }
    });
  };

  /* ---------- schermata ---------- */
  app.schermate.chat = function (r, giro) {
    if (r.id && (!aperta || aperta.id !== r.id)) aperta = null;
    disegna(r);
    const lavori = [leggiElenco()];
    if (r.id) lavori.push(apri(r.id));
    return Promise.all(lavori).then(function () {
      if (giro !== app.giro) return;
      disegna(r);
    }, function (e) {
      if (giro !== app.giro) return;
      if (r.id) {
        const box = document.getElementById('conversazione');
        if (box) box.innerHTML = A.vuoto('chat', 'Chat non disponibile', e.message, '<a class="bottone primario" href="#chat">Torna alle chat</a>');
      } else A.errore(e);
    });
  };
  // arrivano messaggi nuovi: si aggiorna senza perdere quello che si sta scrivendo
  app.schermate.chat.aggiorna = function (r) {
    const id = r && r.id;
    const firma = (c) => (c ? JSON.stringify(c.messaggi.map((m) => [m.id, m.letto])) + '|' + c.stato + '|' + c.puo_scrivere : '');
    const prima = firma(aperta), statoPrima = aperta ? aperta.stato + '|' + aperta.puo_scrivere : '';
    Promise.all([leggiElenco(), id ? apri(id) : null]).then(function () {
      if (!app.rotta || app.rotta.nome !== 'chat' || app.rotta.id !== id) return;
      const el = document.getElementById('elenco-chat');
      if (el) el.innerHTML = htmlElenco(id);
      if (!id || !aperta) return;
      if (firma(aperta) === prima) return;
      const box = document.getElementById('messaggi');
      if (!box || statoPrima !== aperta.stato + '|' + aperta.puo_scrivere) { disegna(r); return; }
      const inFondo = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
      box.innerHTML = (aperta.stato === 'in_attesa' && aperta.direzione === 'ricevuta' ? pannelloRichiesta(aperta) : '') + bolle(aperta);
      if (inFondo) box.scrollTop = box.scrollHeight;
    }, function () { /* in silenzio: riproverà */ });
  };
  app.schermate.chat.azzera = function () { elenco = null; aperta = null; bozze = {}; segnati = {}; };
})();
