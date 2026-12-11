/* Hey U! · chat, come su WhatsApp: elenco con foto e ricerca, conversazione in tempo reale,
 * emoji, GIF (GIPHY, al massimo 2 ogni 5 minuti), messaggi a tempo che spariscono dopo essere stati letti,
 * e chat protette da un codice di 4 numeri.
 * Elenco: richieste per te, chat attive, richieste inviate.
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
  let codici = {};     // chat protette aperte adesso: il codice resta solo finché si è dentro
  let cerca = '';      // ricerca nell'elenco
  let tempo = 0;       // messaggio a tempo: 0 = normale, altrimenti i secondi
  let pannello = null; // 'emoji' | 'gif' | null
  let emojiCat = 0;
  const GIFS = { q: '', lista: [], carica: false, err: '', giro: 0 };
  const TEMPI = [0, 5, 10, 30, 60];
  const C = window.A2B_CONFIG || {};

  const largo = () => window.matchMedia('(min-width: 980px)').matches;

  /* ---------- elenco ---------- */
  function anteprima(u) {
    if (!u) return '';
    if (u.tipo === 'gif') return '🎞️ GIF';
    if (u.tipo === 'effimero') return '⏱️ Messaggio a tempo';
    return '<span translate="no">' + A.esc(u.testo || '') + '</span>';
  }
  function riga(c, attiva) {
    const o = c.altro;
    let sotto;
    if (c.protetta) sotto = A.icona('lucchetto') + ' Chat protetta';
    else if (c.direzione === 'ricevuta' && c.stato === 'in_attesa') sotto = c.ultimo ? anteprima(c.ultimo) : 'Vuole chattare con te';
    else if (c.direzione === 'inviata' && c.stato === 'in_attesa') sotto = 'In attesa di risposta';
    else sotto = c.ultimo ? (c.ultimo.mio ? '<span class="tenue">Tu:</span> ' : '') + anteprima(c.ultimo) : '<span class="tenue">Nessun messaggio</span>';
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
    const q = cerca.trim().toLowerCase();
    const tutte = q ? elenco.filter((c) => c.altro.nome.toLowerCase().indexOf(q) >= 0) : elenco;
    const ricevute = tutte.filter((c) => c.direzione === 'ricevuta' && c.stato === 'in_attesa');
    const attive = tutte.filter((c) => c.stato === 'attiva');
    const inviate = tutte.filter((c) => c.direzione === 'inviata' && c.stato === 'in_attesa');
    if (elenco.length && !tutte.length) return '<p class="nota centro">Nessun contatto si chiama «' + A.esc(cerca.trim()) + '».</p>';
    if (!elenco.length) {
      return app.io && app.io.ruolo === 'b'
        ? A.vuoto('chat', 'Ancora nessuna chat', 'Quando qualcuno ti scrive, la richiesta arriva qui. Intanto cura la tua vetrina: più è completa, più ti trovano.',
          '<a class="bottone primario" href="#vetrina">' + A.icona('stella') + 'Vai alla vetrina</a>')
        : A.vuoto('chat', 'Ancora nessuna chat', 'Apri un profilo in Scopri e chiedi di chattare. Quando qualcuno ti risponde, la chat arriva qui.',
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
      const tipo = m.tipo || 'testo';
      html += '<div class="bolla ' + (m.mio ? 'mia' : 'sua') + (tipo !== 'testo' ? ' ' + tipo : '') + (m.svanito ? ' svanita' : '') + '" data-id="' + m.id + '">' + contenuto(m) +
        '<span class="bolla-meta">' + (tipo === 'effimero' && !m.svanito ? '<span class="a-tempo" title="Messaggio a tempo">⏱️ ' + m.secondi + ' s</span>' : '') + A.ora(m.creato_il) + spunte + '</span></div>';
    });
    if (!c.messaggi.length) html += '<p class="nota centro">Nessun messaggio.</p>';
    return html;
  }
  // il contenuto di un messaggio: testo, GIF o messaggio a tempo
  function contenuto(m) {
    const tipo = m.tipo || 'testo';
    if (tipo === 'gif') return '<img class="gif" src="' + A.esc(A.gifUrl(m.testo)) + '" alt="GIF" loading="lazy" decoding="async">';
    if (tipo !== 'effimero') return '<p translate="no">' + A.testoLungo(m.testo) + '</p>';
    if (m.svanito) return '<p class="sparito">' + A.icona('pausa') + 'Messaggio sparito</p>';
    if (m.mio) {
      return '<p translate="no">' + A.testoLungo(m.testo) + '</p><small class="stato-tempo">' + (m.visto
        ? (m.scade_il ? 'Letto: sparisce tra <b class="conto" data-scade="' + A.esc(m.scade_il) + '">' + restano(m.scade_il) + '</b> s' : 'Letto')
        : 'Sparisce ' + m.secondi + ' secondi dopo che l’ha letto') + '</small>';
    }
    if (m.testo == null) {
      return '<button type="button" class="apri-tempo" data-a="chat-effimero" data-id="' + m.id + '">' + A.icona('occhio') +
        '<span><b>Messaggio a tempo</b><small>Tocca per leggerlo: sparisce dopo ' + m.secondi + ' secondi</small></span></button>';
    }
    return '<p translate="no">' + A.testoLungo(m.testo) + '</p><small class="stato-tempo">Sparisce tra <b class="conto" data-scade="' + A.esc(m.scade_il || '') + '">' + restano(m.scade_il) + '</b> s</small>';
  }
  function restano(iso) { return iso ? Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 1000)) : 0; }
  // il conto alla rovescia dei messaggi a tempo aperti: a zero, il testo sparisce anche dallo schermo
  setInterval(function () {
    const conti = A.$$('.conto[data-scade]');
    if (!conti.length) return;
    let finito = false;
    conti.forEach(function (x) { const n = restano(x.dataset.scade); x.textContent = n; if (n <= 0) finito = true; });
    if (finito && aperta && aperta.messaggi) {
      aperta.messaggi.forEach(function (m) { if (m.tipo === 'effimero' && m.scade_il && restano(m.scade_il) <= 0) { m.svanito = true; m.testo = null; } });
      const box = document.getElementById('messaggi');
      if (box) box.innerHTML = (aperta.stato === 'in_attesa' && aperta.direzione === 'ricevuta' ? pannelloRichiesta(aperta) : '') + bolle(aperta);
    }
  }, 1000);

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
    return '<div class="scrivi-zona">' + (pannello ? '<div class="pannello-chat" id="pannello-chat">' + htmlPannello() + '</div>' : '') +
      '<form class="piede-chat" id="modulo-chat" novalidate>' +
      '<button type="button" class="tondo piccolo strumento' + (pannello === 'emoji' ? ' on' : '') + '" data-a="chat-pannello" data-p="emoji" aria-label="Emoji" aria-pressed="' + (pannello === 'emoji') + '"><span aria-hidden="true">😊</span></button>' +
      '<button type="button" class="tondo piccolo strumento gif-tasto' + (pannello === 'gif' ? ' on' : '') + '" data-a="chat-pannello" data-p="gif" aria-label="GIF" aria-pressed="' + (pannello === 'gif') + '">GIF</button>' +
      '<textarea name="testo" rows="1" maxlength="2000" placeholder="' + (tempo ? 'Messaggio a tempo: sparisce ' + tempo + ' s dopo la lettura' : 'Scrivi un messaggio') + '" aria-label="Messaggio">' + A.esc(bozze[c.id] || '') + '</textarea>' +
      '<button type="button" class="tondo piccolo strumento tempo' + (tempo ? ' on' : '') + '" data-a="chat-tempo" aria-label="' + (tempo ? 'Messaggio a tempo: ' + tempo + ' secondi (tocca per cambiare)' : 'Messaggio a tempo: spento (tocca per accenderlo)') + '">' +
      (tempo ? '<b>' + tempo + 's</b>' : '⏱️') + '</button>' +
      '<button type="submit" class="tondo invia" aria-label="Invia">' + A.icona('invia') + '</button></form></div>';
  }

  /* ---------- emoji e GIF ---------- */
  function recenti() { try { return JSON.parse(localStorage.getItem('a2b_emoji_recenti')) || A.EMOJI_BASE; } catch (e) { return A.EMOJI_BASE; } }
  function usaEmoji(x) { const r = recenti().filter((y) => y !== x); r.unshift(x); try { localStorage.setItem('a2b_emoji_recenti', JSON.stringify(r.slice(0, 24))); } catch (e) { /* niente */ } }
  function htmlPannello() {
    if (pannello === 'emoji') {
      const elencoEmoji = emojiCat ? A.EMOJI[emojiCat - 1][2].split(' ') : recenti();
      return '<div class="emoji-categorie" role="tablist">' + ['🕘'].concat(A.EMOJI.map((x) => x[0])).map(function (e, i) {
        return '<button type="button" role="tab" aria-selected="' + (emojiCat === i) + '" data-a="chat-emoji-cat" data-i="' + i + '" aria-label="' + (i ? A.esc(A.EMOJI[i - 1][1]) : 'Recenti') + '">' + e + '</button>';
      }).join('') + '</div><div class="emoji-griglia">' + elencoEmoji.filter(Boolean).map((e) => '<button type="button" data-a="chat-emoji" data-e="' + A.esc(e) + '">' + e + '</button>').join('') + '</div>';
    }
    const vere = !!C.giphyChiave;
    return '<div class="gif-cerca">' + (vere ? '<input type="search" id="gif-q" placeholder="Cerca GIF su GIPHY" aria-label="Cerca GIF" value="' + A.esc(GIFS.q) + '">' : '<b>GIF di prova</b>') +
      '<small>Al massimo 2 GIF ogni 5 minuti</small></div><div class="gif-griglia" id="gif-griglia">' + htmlGif() + '</div>' +
      (vere ? '<p class="gif-giphy">Powered by GIPHY</p>' : '');
  }
  function htmlGif() {
    if (!C.giphyChiave) {
      if (D.modo !== 'prova') return '<p class="nota">Le GIF non sono ancora attive: manca la chiave di GIPHY.</p>';
      return A.GIF_PROVA.map((n) => '<button type="button" data-a="chat-gif" data-rif="gen:gif:' + n + '" aria-label="GIF ' + n + '"><img src="' + A.gifUrl('gen:gif:' + n) + '" alt=""></button>').join('');
    }
    if (GIFS.err) return '<p class="nota">' + A.esc(GIFS.err) + '</p>';
    if (!GIFS.lista.length) return GIFS.carica ? A.caricamento('Cerco le GIF…') : '<p class="nota">Nessuna GIF trovata.</p>';
    return GIFS.lista.map((x) => '<button type="button" data-a="chat-gif" data-rif="https://media.giphy.com/media/' + x.id + '/200.gif" aria-label="' + A.esc(x.titolo || 'GIF') + '"><img src="' + A.esc(x.anteprima) + '" alt="" loading="lazy"></button>').join('');
  }
  function cercaGif() {
    if (!C.giphyChiave) return;
    const giro = ++GIFS.giro, q = GIFS.q.trim();
    GIFS.carica = true; GIFS.err = ''; ridisegnaGif();
    const url = 'https://api.giphy.com/v1/gifs/' + (q ? 'search' : 'trending') + '?api_key=' + encodeURIComponent(C.giphyChiave) +
      '&limit=24&rating=pg-13&lang=it' + (q ? '&q=' + encodeURIComponent(q) : '');
    fetch(url).then((r) => { if (!r.ok) throw new Error('giphy'); return r.json(); }).then(function (d) {
      if (giro !== GIFS.giro) return;
      GIFS.lista = (d.data || []).filter((x) => /^[A-Za-z0-9]{1,40}$/.test(x.id || '')).map((x) => ({
        id: x.id, titolo: x.title, anteprima: ((x.images || {}).fixed_height_small || (x.images || {}).fixed_height || {}).url || 'https://media.giphy.com/media/' + x.id + '/200.gif'
      }));
    }).catch(function () { if (giro === GIFS.giro) GIFS.err = navigator.onLine === false ? 'Sei offline.' : 'Non riesco a caricare le GIF: riprova tra poco.'; })
      .then(function () { if (giro === GIFS.giro) { GIFS.carica = false; ridisegnaGif(); } });
  }
  function ridisegnaGif() { const g = document.getElementById('gif-griglia'); if (g) g.innerHTML = htmlGif(); }
  function ridisegnaScrivi() {
    const z = A.$('.scrivi-zona');
    if (!z || !aperta) return;
    const ta = A.$('#modulo-chat textarea');
    if (ta) bozze[aperta.id] = ta.value;
    z.outerHTML = piede(aperta);
    dopoConversazione(false);
    const q = document.getElementById('gif-q');
    if (q) {
      let t = 0;
      q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { GIFS.q = q.value; cercaGif(); }, 350); });
    }
  }
  // chat protetta: prima il codice
  function htmlProtetta(c) {
    const o = c.altro;
    return '<header class="testata-chat">' +
      '<a class="tondo solo-stretto" href="#chat" aria-label="Torna alle chat">' + A.icona('indietro') + '</a>' +
      '<span class="chi">' + A.avatar(o) + '<span><h1 class="chi-nome">' + A.esc(o.nome) + '</h1><small>Chat protetta</small></span></span></header>' +
      '<div class="blocco-codice">' + A.icona('lucchetto') + '<h2>Chat protetta</h2><p>Scrivi il codice di 4 numeri per entrare.</p>' + A.tastiera('codice-chat') +
      '<p class="nota" id="codice-esito" role="status" aria-live="polite">' + (c.esito === 'sbagliato' ? 'Codice sbagliato' : c.esito === 'attendi' ? 'Troppi tentativi: riprova tra qualche minuto' : '') + '</p></div>';
  }
  function htmlConversazione(c) {
    if (c.protetta && c.esito !== 'ok') return htmlProtetta(c);
    const o = c.altro;
    return '<header class="testata-chat">' +
      '<a class="tondo solo-stretto" href="#chat" aria-label="Torna alle chat">' + A.icona('indietro') + '</a>' +
      '<a class="chi" href="#persona-' + o.id + '">' + A.avatar(o) + '<span><h1 class="chi-nome">' + A.esc(o.nome) + (o.eta != null ? ', ' + o.eta : '') + '</h1>' +
      '<small>' + (c.protetta ? '🔒 ' : '') + (c.stato === 'attiva' ? 'Chat attiva' : c.direzione === 'inviata' ? 'In attesa di risposta' : 'Ti ha chiesto di chattare') + '</small></span></a>' +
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
      '<label class="cerca-chat">' + A.icona('lente') + '<input type="search" id="cerca-chat" placeholder="Cerca un contatto" aria-label="Cerca un contatto" value="' + A.esc(cerca) + '"></label>' +
      '<div id="elenco-chat">' + htmlElenco(r && r.id) + '</div></aside>' +
      '<section class="chat-conversazione" id="conversazione">' +
      (conAperta ? (aperta && aperta.id === r.id ? htmlConversazione(aperta) : A.caricamento()) : '<div class="scegli-chat">' + A.icona('chat') + '<p>Scegli una chat</p></div>') +
      '</section></div>';
    const cc = document.getElementById('cerca-chat');
    if (cc) cc.addEventListener('input', function () { cerca = cc.value; const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(r && r.id); });
    if (conAperta && aperta && aperta.id === r.id) {
      if (aperta.protetta && aperta.esito !== 'ok') preparaTastiera();
      else dopoConversazione(true);
    }
  }
  function preparaTastiera() {
    A.preparaTastiera('codice-chat', function (k) {
      const id = aperta.id;
      return D.chiama('apri_chat', { p_chat: id, p_codice: k }).then(function (c) {
        if (!aperta || aperta.id !== id) return;
        if (c.esito === 'ok') { codici[id] = k; aperta = c; disegna(app.rotta); segnaLetta(id, c); return true; }
        const e = document.getElementById('codice-esito');
        if (e) e.textContent = c.esito === 'attendi' ? 'Troppi tentativi: riprova tra qualche minuto' : 'Codice sbagliato';
        return false;
      });
    });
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
    return D.chiama('apri_chat', { p_chat: id, p_codice: codici[id] || null }).then(function (c) {
      if (chiave !== D.chiave()) return null;
      aperta = c;
      if (c.protetta && c.esito !== 'ok') { delete codici[id]; return c; }
      segnaLetta(id, c);
      return c;
    });
  }
  function segnaLetta(id, c) {
    const ultimoSuo = c.messaggi.reduce((x, m) => (!m.mio && m.id > x ? m.id : x), 0);
    if (D.anteprima || ultimoSuo <= (segnati[id] || 0)) return;
    segnati[id] = ultimoSuo; // si segna «letto» solo quando arriva qualcosa di nuovo
    D.chiama('segna_letta', { p_chat: id }).then(function () {
      const x = elenco && elenco.find((e) => e.id === id);
      if (x && x.non_letti) { x.non_letti = 0; const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); }
      app.aggiornaBadge();
    }, function () {});
  }

  function invia(e) {
    e.preventDefault();
    const f = document.getElementById('modulo-chat');
    if (!f || !aperta) return;
    const testo = f.testo.value.trim();
    if (!testo) return;
    const b = A.$('[type=submit]', f), id = aperta.id;
    const par = tempo ? { p_chat: id, p_testo: testo, p_tipo: 'effimero', p_secondi: tempo } : { p_chat: id, p_testo: testo };
    app.esegui(b, function () { return D.chiama('scrivi', par); }).then(function (m) {
      if (m === app.ERRORE || !aperta || aperta.id !== id) return;
      bozze[id] = '';
      f.testo.value = '';
      A.crescita(f.testo);
      aggiungi(m);
    });
  }
  function aggiungi(m) {
    const id = aperta.id;
    aperta.messaggi.push(m);
    if (aperta.stato === 'in_attesa') aperta.stato = 'attiva';
    const box = document.getElementById('messaggi');
    if (box) { box.innerHTML = bolle(aperta); box.scrollTop = box.scrollHeight; }
    leggiElenco().then(function () { const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); });
  }

  app.azioni['chat-pannello'] = function (b) {
    pannello = pannello === b.dataset.p ? null : b.dataset.p;
    if (pannello === 'gif' && C.giphyChiave && !GIFS.lista.length && !GIFS.carica) cercaGif();
    ridisegnaScrivi();
    const box = document.getElementById('messaggi');
    if (box) box.scrollTop = box.scrollHeight;
  };
  app.azioni['chat-emoji-cat'] = function (b) { emojiCat = Number(b.dataset.i); const p = document.getElementById('pannello-chat'); if (p) p.innerHTML = htmlPannello(); };
  app.azioni['chat-emoji'] = function (b) {
    const ta = A.$('#modulo-chat textarea');
    if (!ta) return;
    const e = b.dataset.e, a = ta.selectionStart != null ? ta.selectionStart : ta.value.length, z = ta.selectionEnd != null ? ta.selectionEnd : a;
    ta.value = ta.value.slice(0, a) + e + ta.value.slice(z);
    try { ta.setSelectionRange(a + e.length, a + e.length); } catch (er) { /* niente */ }
    bozze[aperta.id] = ta.value;
    A.crescita(ta);
    usaEmoji(e);
    if (largo()) ta.focus();
  };
  app.azioni['chat-gif'] = function (b) {
    const id = aperta.id;
    app.esegui(b, function () { return D.chiama('scrivi', { p_chat: id, p_testo: b.dataset.rif, p_tipo: 'gif' }); }).then(function (m) {
      if (m === app.ERRORE || !aperta || aperta.id !== id) return;
      pannello = null;
      ridisegnaScrivi();
      aggiungi(m);
    });
  };
  app.azioni['chat-tempo'] = function () {
    tempo = TEMPI[(TEMPI.indexOf(tempo) + 1) % TEMPI.length];
    ridisegnaScrivi();
    A.avviso(tempo ? 'Messaggi a tempo: spariscono ' + tempo + ' secondi dopo che li ha letti' : 'Messaggi normali');
  };
  app.azioni['chat-effimero'] = function (b) {
    const mid = Number(b.dataset.id);
    app.esegui(b, function () { return D.chiama('vedi_effimero', { p_messaggio: mid }); }).then(function (m) {
      if (m === app.ERRORE || !aperta) return;
      const i = aperta.messaggi.findIndex((x) => x.id === mid);
      if (i >= 0) aperta.messaggi[i] = Object.assign({}, aperta.messaggi[i], m);
      const box = document.getElementById('messaggi');
      if (box) { const y = box.scrollTop; box.innerHTML = (aperta.stato === 'in_attesa' && aperta.direzione === 'ricevuta' ? pannelloRichiesta(aperta) : '') + bolle(aperta); box.scrollTop = y; }
    });
  };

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
    const o = aperta.altro, pr = !!aperta.protetta;
    A.finestra({
      titolo: o.nome,
      html: '<div class="menu-azioni"><a class="bottone secondario largo" href="#persona-' + o.id + '" data-f="no">' + A.icona('profilo') + 'Vedi il profilo e le valutazioni</a>' +
        '<button type="button" class="bottone secondario largo" data-f="codice">' + A.icona('lucchetto') + (pr ? 'Cambia il codice' : 'Proteggi con un codice') + '</button>' +
        (pr ? '<button type="button" class="bottone testo largo" data-f="togli-codice">Togli il codice</button>' : '') +
        '<button type="button" class="bottone testo largo" data-f="segnala">' + A.icona('info') + 'Segnala ' + A.esc(o.nome) + '</button></div>' +
        '<p class="nota">Con il codice di 4 numeri nessun altro che usa il tuo telefono può aprire questa chat. Se blocchi ' + A.esc(o.nome) + ', non lo saprà.</p>',
      si: 'Blocca', no: 'Chiudi', pericolo: true
    }).then(function (scelta) {
      if (scelta === 'codice') nuovoCodice();
      else if (scelta === 'segnala') A.segnala({ id: o.id, nome: o.nome, chat: aperta.id });
      else if (scelta === 'togli-codice') togliCodice();
      else if (scelta === true) blocca(b);
    });
  };
  function nuovoCodice() {
    const id = aperta.id;
    A.chiediCodice('Scegli un codice di 4 numeri').then(function (k) {
      if (!k) return null;
      return A.chiediCodice('Ripeti il codice').then(function (k2) {
        if (!k2) return null;
        if (k2 !== k) { A.avviso('I due codici non sono uguali: riprova', 'errore'); return null; }
        return D.chiama('imposta_codice_chat', { p_chat: id, p_codice: k, p_vecchio: codici[id] || null }).then(function (r) {
          if (r.esito !== 'ok') { A.avviso('Non è stato possibile cambiare il codice', 'errore'); return; }
          codici[id] = k;
          if (aperta && aperta.id === id) aperta.protetta = true;
          A.avviso('Chat protetta: per aprirla servirà il codice');
          disegna(app.rotta);
          leggiElenco().then(function () { const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); });
        });
      });
    }).catch(A.errore);
  }
  function togliCodice() {
    const id = aperta.id;
    D.chiama('imposta_codice_chat', { p_chat: id, p_codice: null, p_vecchio: codici[id] || null }).then(function (r) {
      if (r.esito !== 'ok') { A.avviso('Non è stato possibile togliere il codice', 'errore'); return; }
      delete codici[id];
      A.avviso('Codice tolto (se è acceso il codice per tutte le chat, ora vale quello)');
      apri(id).then(function () { disegna(app.rotta); });
      leggiElenco().then(function () { const el = document.getElementById('elenco-chat'); if (el) el.innerHTML = htmlElenco(id); });
    }, A.errore);
  }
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
    // uscendo da una chat protetta, si richiude: il codice va rimesso la prossima volta
    Object.keys(codici).forEach(function (k) { if (Number(k) !== r.id) delete codici[k]; });
    if (r.id && (!aperta || aperta.id !== r.id)) { aperta = null; pannello = null; }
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
    const firma = (c) => (c && c.messaggi ? JSON.stringify(c.messaggi.map((m) => [m.id, m.letto, m.visto, m.svanito, m.testo == null])) + '|' + c.stato + '|' + c.puo_scrivere : String(c && c.esito));
    const prima = firma(aperta), statoPrima = aperta ? aperta.stato + '|' + aperta.puo_scrivere + '|' + aperta.esito : '';
    Promise.all([leggiElenco(), id ? apri(id) : null]).then(function () {
      if (!app.rotta || app.rotta.nome !== 'chat' || app.rotta.id !== id) return;
      const el = document.getElementById('elenco-chat');
      if (el) el.innerHTML = htmlElenco(id);
      if (!id || !aperta) return;
      if (firma(aperta) === prima) return;
      const box = document.getElementById('messaggi');
      if (!box || statoPrima !== aperta.stato + '|' + aperta.puo_scrivere + '|' + aperta.esito) { disegna(r); return; }
      const inFondo = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
      box.innerHTML = (aperta.stato === 'in_attesa' && aperta.direzione === 'ricevuta' ? pannelloRichiesta(aperta) : '') + bolle(aperta);
      if (inFondo) box.scrollTop = box.scrollHeight;
    }, function () { /* in silenzio: riproverà */ });
  };
  app.schermate.chat.azzera = function () { elenco = null; aperta = null; bozze = {}; segnati = {}; codici = {}; cerca = ''; tempo = 0; pannello = null; };
})();
