/* Hey U! · il profilo completo di una persona: foto, descrizione, valutazioni (voti e commenti anonimi),
 * il tuo voto, preferiti, richiesta di chat e blocco. Se è il tuo profilo, la valutazione resta un mistero. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;
  let P = null;          // il profilo mostrato
  let commenti = [];     // commenti caricati finora
  let finiti = false;
  let modificaVoto = false;

  // piccola galleria: la foto grande che scorre col dito + le miniature sotto. Ogni foto dice se è la «foto d'arte» o uno scatto col telefono.
  function galleria(p) {
    const vere = p.foto.length > 0;
    const foto = vere ? p.foto : [null];
    const src = (f) => f ? A.foto(f) : A.FotoFinte.iniziali(p.nome, p.id.charCodeAt(0));
    const tipo = (f) => !f ? '' : A.fotoArte(f) ? '<span class="foto-tipo arte">Foto d’arte</span>' :
      '<span class="foto-tipo">' + A.icona('foto') + 'Scattata col telefono</span>';
    return '<div class="galleria-blocco"><div class="galleria" id="galleria">' +
      '<div class="galleria-binario" id="binario" tabindex="0" aria-label="Foto di ' + A.esc(p.nome) + '">' +
      foto.map((f, i) => '<figure class="galleria-foto"><img src="' + A.esc(src(f)) + '" alt="Foto ' + (i + 1) + ' di ' + foto.length + (f && A.fotoArte(f) ? ' (foto d’arte)' : '') + '" draggable="false" decoding="async"' + (i ? ' loading="lazy"' : '') + '>' + tipo(f) + '</figure>').join('') +
      '</div>' +
      (foto.length > 1 ? '<div class="galleria-punti">' + foto.map((_, i) => '<i' + (i ? '' : ' class="su"') + '></i>').join('') + '</div>' +
        '<button type="button" class="galleria-freccia sx" data-a="galleria" data-passo="-1" aria-label="Foto precedente">' + A.icona('indietro') + '</button>' +
        '<button type="button" class="galleria-freccia dx" data-a="galleria" data-passo="1" aria-label="Foto successiva">' + A.icona('avanti') + '</button>' : '') +
      '</div>' +
      (foto.length > 1 ? '<div class="galleria-miniature">' + foto.map((f, i) => '<button type="button" class="miniatura' + (i ? '' : ' su') + '" data-a="galleria-vai" data-i="' + i + '" aria-label="Mostra la foto ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '>' +
        '<img src="' + A.esc(src(f)) + '" alt="" loading="lazy" decoding="async"></button>').join('') + '</div>' : '') +
      '</div>';
  }

  function blocchoVoti(p) {
    if (p.e_me) {
      return '<section class="riquadro mistero">' +
        '<div class="mistero-segno" aria-hidden="true">?</div>' +
        '<h2>La tua valutazione è un mistero</h2>' +
        '<p>Gli altri vedono i voti e i commenti che hai ricevuto. Tu no: nessuno può vedere i propri. È il bello di Hey U!.</p>' +
        '</section>';
    }
    const v = p.valutazioni;
    if (!v || !v.numero) {
      return '<section class="riquadro voti"><h2>Valutazioni</h2><p class="tenue">' + A.esc(p.nome) + ' non ha ancora ricevuto valutazioni.</p></section>';
    }
    const max = Math.max.apply(null, v.fasce.concat([1]));
    const nomi = ['9–10', '7–8', '5–6', '3–4', '1–2'];
    return '<section class="riquadro voti" id="voti">' +
      '<h2>Valutazioni</h2>' +
      '<div class="voti-sintesi">' +
      '<div class="voti-numero ' + A.fasciaVoto(v.media) + '"><b>' + A.media(v.media) + '</b><small>/10</small></div>' +
      '<div class="voti-dettaglio">' + A.stelle(v.media, 'grandi') +
      '<p>' + v.numero + ' valutazion' + (v.numero === 1 ? 'e' : 'i') + (v.commenti ? ' · ' + v.commenti + ' comment' + (v.commenti === 1 ? 'o' : 'i') : '') + '</p>' +
      '<p class="voti-contatti">' + A.icona('persone') + '<span><b>' + (v.dal_vivo || 0) + '</b> dal vivo · <b>' + (v.numero - (v.dal_vivo || 0)) + '</b> solo in chat</span></p></div>' +
      '</div>' +
      '<ul class="fasce" aria-label="Come si distribuiscono i voti">' + v.fasce.map(function (n, i) {
        return '<li><span>' + nomi[i] + '</span><i style="--q:' + Math.round(n / max * 100) + '%"></i><b>' + n + '</b></li>';
      }).join('') + '</ul>' +
      (v.commenti ? '<h3>Commenti</h3><ul class="commenti" id="commenti">' + commenti.map(commento).join('') + '</ul>' +
        (!finiti && commenti.length < v.commenti ? '<button type="button" class="bottone secondario largo" data-a="persona-commenti">Mostra altri commenti</button>' : '') : '') +
      '<p class="nota">' + A.icona('lucchetto') + ' Le valutazioni sono anonime: nessuno vede chi le ha date.</p>' +
      '</section>';
  }
  function commento(c) {
    return '<li class="commento' + (c.mio ? ' mio' : '') + '"><div class="commento-testa">' + A.stelle(c.voto) +
      '<b>' + c.voto + '/10</b><span>· ' + A.tempoFa(c.data) + '</span>' + A.contattoEtichetta(c.contatto) + (c.mio ? '<span class="etichetta piccola">il tuo</span>' : '') +
      (!c.mio && P && !P.e_me ? '<button type="button" class="segnala-commento" data-a="persona-segnala-commento" data-id="' + c.id + '" aria-label="Segnala questo commento">' + A.icona('info') + '</button>' : '') +
      '</div><p translate="no">' + A.testoLungo(c.commento) + '</p></li>';
  }

  function bloccoMioVoto(p) {
    if (p.e_me) return '';
    const m = p.mia_valutazione;
    if (!m && !p.posso_votare) {
      return '<section class="riquadro mio-voto chiuso"><h2>Voto</h2>' +
        '<p class="avviso-voto">' + A.icona('lucchetto') + '<span>Potrai votare ' + A.esc(p.nome) + ' solo dopo un contatto: prima dovete scrivervi in chat. ' +
        'Così ogni voto viene da chi l’ha conosciuto davvero.</span></p></section>';
    }
    if (m && !modificaVoto) {
      return '<section class="riquadro mio-voto"><h2>Il tuo voto</h2>' +
        '<div class="mio-voto-riga">' + A.stelle(m.voto, 'medie') + '<b>' + m.voto + '/10</b><span class="tenue">' + A.parolaVoto(m.voto) + '</span>' + A.contattoEtichetta(m.contatto) + '</div>' +
        (m.commento ? '<p class="mio-voto-testo" translate="no">«' + A.testoLungo(m.commento) + '»</p>' : '') +
        '<div class="fila"><button type="button" class="bottone secondario" data-a="voto-modifica">' + A.icona('matita') + 'Modifica</button>' +
        '<button type="button" class="bottone testo" data-a="voto-togli">Togli il voto</button></div></section>';
    }
    return '<section class="riquadro mio-voto"><h2>' + (m ? 'Cambia il tuo voto' : 'Dai un voto a ' + A.esc(p.nome)) + '</h2>' +
      '<form id="modulo-voto" novalidate>' + A.votoInput(m ? m.voto : 0) +
      '<fieldset class="scelta-contatto"><legend>Come vi siete conosciuti?</legend>' +
      [['chat', 'Solo scritti in chat'], ['dal_vivo', 'Anche visti dal vivo']].map(function (x) {
        return '<label class="pillola-scelta"><input type="radio" name="contatto" value="' + x[0] + '"' + (m && m.contatto === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>';
      }).join('') + '</fieldset>' +
      '<label class="campo"><span>Commento (facoltativo)</span><textarea name="commento" maxlength="1000" rows="3" placeholder="Com’è andata? Scrivi qualcosa di utile per gli altri">' + A.esc(m ? m.commento : '') + '</textarea></label>' +
      '<div class="fila"><button type="submit" class="bottone primario">' + A.icona('stella') + (m ? 'Salva' : 'Invia il voto') + '</button>' +
      (m ? '<button type="button" class="bottone testo" data-a="voto-annulla">Annulla</button>' : '') + '</div>' +
      '<p class="nota">Il voto è anonimo: ' + A.esc(p.nome) + ' e gli altri non sapranno che è tuo.</p></form></section>';
  }

  // il tasto per chattare, subito sotto le foto: porta al modulo in fondo (o alla chat, se c'è già)
  // scrive per prima solo la A, e solo a una B
  function possoScrivere(p) { return !p.e_me && p.ruolo === 'b' && !!(app.io && app.io.ruolo === 'a'); }
  function barraChat(p) {
    if (p.e_me || p.bloccato_da_me) return '';
    if (!p.chat && !possoScrivere(p)) return '';
    if (p.chat) {
      const c = p.chat;
      return '<div class="barra-chat"><a class="bottone primario" href="#chat-' + c.id + '">' + A.icona('chat') +
        (c.direzione === 'ricevuta' && c.stato === 'in_attesa' ? 'Vedi la sua richiesta' : 'Apri la chat') + '</a></div>';
    }
    return '<div class="barra-chat"><button type="button" class="bottone primario" data-a="persona-chiedi"' + (p.richieste_rimaste === 0 ? ' disabled' : '') + '>' +
      A.icona('chat') + 'Chiedi di chattare</button></div>';
  }

  function bloccoChat(p) {
    if (p.e_me) {
      return '<section class="riquadro"><p class="tenue">Questo è il tuo profilo come lo vedono gli altri (tranne la valutazione, che vedono solo loro).</p>' +
        '<a class="bottone secondario" href="#modifica">' + A.icona('matita') + 'Modifica il profilo</a></section>';
    }
    let chat = '';
    if (p.bloccato_da_me) {
      chat = '<div class="avviso-riquadro">' + A.icona('blocca') + '<div><b>Hai bloccato ' + A.esc(p.nome) + '</b><p>Non lo sa. Non vedi i suoi messaggi e non compare nelle tue ricerche.</p></div></div>' +
        '<button type="button" class="bottone secondario largo" data-a="persona-sblocca">Sblocca</button>';
    } else if (p.chat) {
      const c = p.chat;
      const testo = c.stato === 'attiva' ? 'Avete una chat attiva'
        : c.direzione === 'inviata' ? 'Richiesta inviata: aspetti la risposta'
        : A.esc(p.nome) + ' ti ha chiesto di chattare';
      chat = '<p class="stato-chat">' + A.icona('chat') + testo + '</p>' +
        '<a class="bottone primario largo" href="#chat-' + c.id + '">' + (c.direzione === 'ricevuta' && c.stato === 'in_attesa' ? 'Vedi la richiesta' : 'Apri la chat') + '</a>';
    } else if (!possoScrivere(p)) {
      chat = '<p class="nota-ruolo">' + A.icona('info') + '<span>' + (app.io && app.io.ruolo === 'b'
        ? 'Qui non scrivi tu per primo: se ' + A.esc(p.nome) + ' ti scrive, la richiesta arriva nelle tue chat e rispondi tu.'
        : A.esc(p.nome) + ' sta cercando come te: si scrive solo a chi si fa trovare.') + '</span></p>';
    } else {
      chat = '<form id="modulo-richiesta" class="modulo-richiesta" novalidate>' +
        '<p class="avviso-primo" id="avviso-primo">' + A.icona('info') + '<span><b>Hai un solo messaggio:</b> ' + A.esc(p.nome) + ' deve prima accettare la richiesta. ' +
        'Finché non accetta non potrai mandarne altri, quindi non sprecarlo: presentati bene.</span></p>' +
        '<label class="campo"><span>Il tuo primo messaggio a ' + A.esc(p.nome) + '</span><textarea name="testo" maxlength="2000" rows="3" aria-describedby="avviso-primo" placeholder="Presentati in poche righe: è l’unico messaggio finché non accetta"></textarea></label>' +
        '<button type="submit" class="bottone primario largo"' + (p.richieste_rimaste === 0 ? ' disabled' : '') + '>' + A.icona('invia') + 'Chiedi di chattare</button>' +
        '<p class="nota">' + A.esc(p.nome) + ' vedrà la tua valutazione prima di decidere se risponderti.</p>' +
        (p.richieste_rimaste == null ? '' : '<p class="nota" id="richieste-rimaste">' + (p.richieste_rimaste > 0
          ? 'Oggi puoi mandare ancora <b>' + p.richieste_rimaste + '</b> richiest' + (p.richieste_rimaste === 1 ? 'a' : 'e') + ' (massimo 10 al giorno).'
          : 'Hai già mandato 10 richieste oggi: potrai mandarne altre domani.') + '</p>') + '</form>';
    }
    return '<section class="riquadro blocco-chat" id="blocco-chat"><h2>Chatta con ' + A.esc(p.nome) + '</h2>' + chat + '</section>';
  }

  function bloccoAzioni(p) {
    if (p.e_me) return '';
    const pref = p.scelta === 'preferito';
    return '<section class="riquadro azioni-persona">' +
      (!possoScrivere(p) && p.scelta == null ? '' : '<div class="fila">' +
      '<button type="button" class="bottone ' + (pref ? 'cuore-on' : 'secondario') + '" data-a="persona-preferito" aria-pressed="' + pref + '">' + A.icona('cuore') + (pref ? 'Nei preferiti' : 'Aggiungi ai preferiti') + '</button>' +
      (p.scelta === 'scartato' ? '<button type="button" class="bottone testo" data-a="persona-riprendi">Avevi detto no · rimetti in Scopri</button>' : '') +
      '</div>') +
      '<div class="fila">' + (p.bloccato_da_me ? '' : '<button type="button" class="bottone testo pericolo" data-a="persona-blocca">' + A.icona('blocca') + 'Blocca ' + A.esc(p.nome) + '</button>') +
      '<button type="button" class="bottone testo" data-a="persona-segnala">' + A.icona('info') + 'Segnala</button></div>' +
      '</section>';
  }

  function disegna() {
    const p = P;
    app.vista().innerHTML =
      '<div class="pagina persona">' +
      '<header class="testata galleggia"><button type="button" class="tondo vetro" data-a="indietro" data-riserva="scopri" aria-label="Indietro">' + A.icona('indietro') + '</button></header>' +
      '<div class="persona-colonne"><div class="persona-sx">' + galleria(p) + barraChat(p) + '</div>' +
      '<div class="persona-dx">' +
      '<section class="persona-testa"><h1>' + A.esc(p.nome) + ' <span class="eta">' + (p.eta == null ? '' : p.eta) + '</span></h1>' +
      '<div class="etichette">' + A.etichette(p.valori, '', 2) + (p.e_me ? '<span class="etichetta">Sei tu</span>' : '') + '</div>' +
      (p.descrizione ? '<p class="descrizione" translate="no">' + A.testoLungo(p.descrizione) + '</p>' : '') + '</section>' +
      (A.caratteristiche(p.valori) ? '<section class="riquadro"><h2>Caratteristiche</h2>' + A.caratteristiche(p.valori) + '</section>' : '') +
      blocchoVoti(p) + bloccoMioVoto(p) + bloccoAzioni(p) + bloccoChat(p) +
      '</div></div></div>';
    preparaGalleria();
    const fv = document.getElementById('modulo-voto');
    if (fv) fv.addEventListener('submit', inviaVoto);
    const fr = document.getElementById('modulo-richiesta');
    if (fr) fr.addEventListener('submit', inviaRichiesta);
    if (A.apriChat === p.id) { A.apriChat = null; setTimeout(vaiAllaChat, 60); }
  }
  // dal tasto sotto le foto (o da Scopri): si scende al modulo in fondo e si comincia a scrivere
  function vaiAllaChat() {
    const t = A.$('#modulo-richiesta textarea');
    const box = document.getElementById('blocco-chat');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (t) t.focus({ preventScroll: true });
  }
  app.azioni['persona-chiedi'] = vaiAllaChat;

  function preparaGalleria() {
    const b = document.getElementById('binario');
    if (!b) return;
    const punti = A.$$('#galleria .galleria-punti i');
    if (!punti.length) return;
    const mini = A.$$('.galleria-miniature .miniatura');
    b.addEventListener('scroll', A.ritarda(function () {
      const i = Math.round(b.scrollLeft / Math.max(1, b.clientWidth));
      punti.forEach((x, k) => x.classList.toggle('su', k === i));
      mini.forEach(function (x, k) { x.classList.toggle('su', k === i); if (k === i) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    }, 40), { passive: true });
  }
  app.azioni['persona-segnala'] = function () { if (P) A.segnala({ id: P.id, nome: P.nome, chat: P.chat ? P.chat.id : null }); };
  app.azioni['persona-segnala-commento'] = function (b) { A.segnala({ valutazione: Number(b.dataset.id) }); };
  app.azioni['galleria-vai'] = function (btn) {
    const b = document.getElementById('binario');
    if (b) b.scrollTo({ left: Number(btn.dataset.i) * b.clientWidth, behavior: 'smooth' });
  };
  app.azioni['galleria'] = function (btn) {
    const b = document.getElementById('binario');
    if (b) b.scrollBy({ left: Number(btn.dataset.passo) * b.clientWidth, behavior: 'smooth' });
  };

  /* ---------- azioni ---------- */
  function ricarica() {
    const id = P && P.id;
    if (!id) return Promise.resolve();
    return D.chiama('vedi_profilo', { p_id: id }).then(function (p) {
      if (!P || P.id !== id) return;
      P = p;
      if (p.valutazioni) commenti = p.valutazioni.ultimi.slice();
      finiti = false;
      const y = window.scrollY;
      disegna();
      window.scrollTo(0, y);
    });
  }
  function inviaVoto(e) {
    e.preventDefault();
    const f = e.target;
    const voto = Number(A.$('.voto-input', f).dataset.voto);
    if (!voto) { A.avviso('Scegli quante stelle dare', 'errore'); A.$('.voto-input', f).focus(); return; }
    const scelto = A.$('input[name=contatto]:checked', f);
    if (!scelto) { A.avviso('Dicci se vi siete solo scritti o anche visti dal vivo', 'errore'); A.$('input[name=contatto]', f).focus(); return; }
    const b = A.$('[type=submit]', f);
    app.esegui(b, function () { return D.chiama('valuta', { p_id: P.id, p_voto: voto, p_commento: f.commento.value, p_contatto: scelto.value }); }).then(function (r) {
      if (r === app.ERRORE) return;
      modificaVoto = false;
      A.avviso('Voto salvato');
      ricarica();
    });
  }
  function inviaRichiesta(e) {
    e.preventDefault();
    const f = e.target;
    const testo = f.testo.value.trim();
    if (!testo) { A.avviso('Scrivi qualcosa per presentarti', 'errore'); f.testo.focus(); return; }
    const b = A.$('[type=submit]', f);
    app.esegui(b, function () { return D.chiama('richiedi_chat', { p_id: P.id, p_testo: testo }); }).then(function (r) {
      if (r === app.ERRORE) return;
      if (app.schermate.scopri.togli) app.schermate.scopri.togli(P.id);
      A.avviso('Richiesta inviata a ' + P.nome);
      app.aggiornaBadge();
      app.vai('chat-' + r.chat_id);
    });
  }
  app.azioni['voto-modifica'] = function () { modificaVoto = true; disegna(); const v = A.$('.voto-input'); if (v) v.focus(); };
  app.azioni['voto-annulla'] = function () { modificaVoto = false; disegna(); };
  app.azioni['voto-togli'] = function (b) {
    A.conferma({ titolo: 'Togliere il tuo voto?', testo: 'Il voto e il commento che hai dato a ' + P.nome + ' spariscono.', si: 'Togli', pericolo: true }).then(function (ok) {
      if (!ok) return;
      app.esegui(b, function () { return D.chiama('togli_valutazione', { p_id: P.id }); }).then(function (r) { if (r !== app.ERRORE) { A.avviso('Voto tolto'); ricarica(); } });
    });
  };
  app.azioni['persona-commenti'] = function (b) {
    app.esegui(b, function () { return D.chiama('commenti_profilo', { p_id: P.id, p_offset: commenti.length, p_limite: 20 }); }).then(function (r) {
      if (r === app.ERRORE) return;
      const visti = {};
      commenti.forEach((c) => { visti[c.id] = true; });
      commenti = commenti.concat(r.filter((c) => !visti[c.id]));
      if (r.length < 20) finiti = true;
      const y = window.scrollY;
      disegna();
      window.scrollTo(0, y);
    });
  };
  app.azioni['persona-preferito'] = function (b) {
    const on = P.scelta === 'preferito';
    app.esegui(b, function () { return on ? D.chiama('annulla_scelta', { p_id: P.id }) : D.chiama('scegli', { p_id: P.id, p_tipo: 'preferito' }); }).then(function (r) {
      if (r === app.ERRORE) return;
      if (!on && app.schermate.scopri.togli) app.schermate.scopri.togli(P.id);
      P.scelta = on ? null : 'preferito';
      A.avviso(on ? P.nome + ' non è più nei preferiti' : P.nome + ' è nei tuoi preferiti');
      disegnaConservando();
    });
  };
  app.azioni['persona-riprendi'] = function (b) {
    app.esegui(b, function () { return D.chiama('annulla_scelta', { p_id: P.id }); }).then(function (r) {
      if (r === app.ERRORE) return;
      P.scelta = null;
      A.avviso(P.nome + ' tornerà in Scopri');
      disegnaConservando();
    });
  };
  app.azioni['persona-blocca'] = function (b) {
    A.conferma({
      icona: 'blocca', titolo: 'Bloccare ' + P.nome + '?',
      testo: P.nome + ' non lo saprà: le sue richieste resteranno «in attesa» e i suoi messaggi non ti arriveranno più. Non comparirà più nelle tue ricerche. Puoi sbloccare quando vuoi dal tuo profilo.',
      si: 'Blocca', pericolo: true
    }).then(function (ok) {
      if (!ok) return;
      app.esegui(b, function () { return D.chiama('blocca', { p_id: P.id }); }).then(function (r) {
        if (r === app.ERRORE) return;
        if (app.schermate.scopri.togli) app.schermate.scopri.togli(P.id);
        A.avviso('Blocco attivo: ' + P.nome + ' non lo saprà');
        app.aggiornaBadge();
        ricarica();
      });
    });
  };
  app.azioni['persona-sblocca'] = function (b) {
    app.esegui(b, function () { return D.chiama('sblocca', { p_id: P.id }); }).then(function (r) {
      if (r === app.ERRORE) return;
      A.avviso('Blocco tolto');
      app.aggiornaBadge();
      ricarica();
    });
  };
  function disegnaConservando() { const y = window.scrollY; disegna(); window.scrollTo(0, y); }

  /* ---------- schermata ---------- */
  app.schermate.persona = function (r, giro) {
    if (!P || P.id !== r.id) { modificaVoto = false; }
    app.vista().innerHTML = '<div class="pagina">' + A.caricamento() + '</div>';
    window.scrollTo(0, 0);
    return D.chiama('vedi_profilo', { p_id: r.id }).then(function (p) {
      if (giro !== app.giro) return;
      P = p;
      commenti = p.valutazioni ? p.valutazioni.ultimi.slice() : [];
      finiti = !p.valutazioni || commenti.length >= p.valutazioni.commenti;
      disegna();
    }, function (e) {
      if (giro !== app.giro) return;
      app.vista().innerHTML = '<div class="pagina">' + A.vuoto('occhio', 'Profilo non disponibile', e.message,
        '<button type="button" class="bottone primario" data-a="indietro" data-riserva="scopri">Torna indietro</button>') + '</div>';
    });
  };
  app.schermate.persona.azzera = function () { P = null; commenti = []; modificaVoto = false; };
})();
