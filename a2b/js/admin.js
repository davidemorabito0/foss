/* Hey U! · pannello dell'amministratore: vede tutto senza limiti.
 * Persone (con valutazioni, autori dei voti, chat, blocchi), anteprima «guarda l'app come…»,
 * tutte le valutazioni, tutte le chat (anche i messaggi nascosti dal blocco), gestione dei filtri. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;
  let cerca = '';
  let statoChat = '';
  let schedaUtente = 'ricevute';

  const SEZIONI = [['controllo', 'Controllo', 'admin-controllo'], ['segnalazioni', 'Segnalazioni', 'admin-segnalazioni'], ['persone', 'Persone', 'admin'], ['valutazioni', 'Valutazioni', 'admin-valutazioni'], ['chat', 'Chat', 'admin-chat'], ['filtri', 'Filtri', 'admin-filtri']];
  function testata(attiva, titolo, sotto) {
    return '<header class="testata"><div><span class="occhiello">Amministrazione</span><h1>' + A.esc(titolo) + '</h1>' + (sotto ? '<p class="tenue">' + sotto + '</p>' : '') + '</div></header>' +
      '<nav class="sotto-schede" aria-label="Sezioni amministrazione">' + SEZIONI.map(function (s) {
        return '<a href="#' + s[2] + '" class="' + (attiva === s[0] ? 'attiva' : '') + '"' + (attiva === s[0] ? ' aria-current="page"' : '') + '>' + s[1] + '</a>';
      }).join('') + '</nav>';
  }
  const pagina = (html) => '<div class="pagina admin" translate="no">' + html + '</div>';
  const nome = (x) => (x && x.nome) || 'Profilo senza nome';
  function bollini(u) {
    return (u.admin ? '<span class="bollino admin">admin</span>' : '') +
      (u.sospeso ? '<span class="bollino rosso">sospeso</span>' : '') +
      (u.completo && !u.visibile ? '<span class="bollino">in pausa</span>' : '') +
      (!u.completo ? '<span class="bollino">senza profilo</span>' : '');
  }
  function votoTesto(v) {
    return v && v.numero ? A.stelle(v.media) + ' <b>' + A.media(v.media) + '</b> <span class="tenue">(' + v.numero + ')</span>' : '<span class="tenue">nessun voto</span>';
  }

  /* ---------- persone ---------- */
  function persone(giro) {
    app.vista().innerHTML = pagina(testata('persone', 'Tutto sotto controllo', 'Tu vedi tutto: anche le valutazioni che ognuno riceve, chi le ha date e le chat bloccate.') +
      '<div id="riepilogo" class="tessere-numeri">' + A.caricamento() + '</div>' +
      '<form class="cerca" id="cerca-persone" role="search"><input type="search" name="q" placeholder="Cerca per nome o email" value="' + A.esc(cerca) + '" aria-label="Cerca persone">' +
      '<button type="submit" class="bottone secondario">Cerca</button></form>' +
      '<div id="elenco-persone">' + A.caricamento() + '</div>');
    document.getElementById('cerca-persone').addEventListener('submit', function (e) { e.preventDefault(); cerca = e.target.q.value.trim(); caricaPersone(0, app.giro); });
    D.chiama('admin_riepilogo').then(function (r) {
      if (giro !== app.giro) return;
      const t = [['Persone iscritte', r.utenti], ['Profili completi', r.profili], ['In pausa', r.in_pausa], ['Sospesi', r.sospesi],
        ['Valutazioni', r.valutazioni], ['Voto medio', r.media == null ? '–' : A.media(r.media)], ['Commenti', r.commenti],
        ['Chat attive', r.chat_attive], ['Richieste in attesa', r.richieste], ['Blocchi', r.blocchi], ['Messaggi', r.messaggi],
        ['Messaggi nascosti', r.nascosti], ['Cuori (preferiti)', r.preferiti], ['Scartati', r.scartati]];
      document.getElementById('riepilogo').innerHTML = t.map((x) => '<div class="tessera-numero"><b>' + A.esc(x[1]) + '</b><span>' + x[0] + '</span></div>').join('') +
        '<div class="riquadro riga-interruttore codice-tutte"><div><b>Codice 0000 su tutte le chat</b><p class="nota">Acceso: per aprire qualsiasi chat serve 0000 (o il codice che la persona si è scelta).</p></div>' +
        '<button type="button" class="interruttore" role="switch" aria-checked="' + !!r.codice_chat + '" data-a="admin-codice-chat" aria-label="Codice 0000 su tutte le chat"><i></i></button></div>';
    }, A.errore);
    caricaPersone(0, giro);
  }
  app.azioni['admin-codice-chat'] = function (b) {
    const acceso = b.getAttribute('aria-checked') === 'true';
    app.esegui(b, function () { return D.chiama('admin_codice_chat', { p_codice: acceso ? null : '0000' }); }).then(function (r) {
      if (r === app.ERRORE) return;
      b.setAttribute('aria-checked', String(r.codice_chat));
      A.avviso(r.codice_chat ? 'Tutte le chat ora chiedono 0000' : 'Codice per tutte le chat spento');
    });
  };
  function caricaPersone(da, giro) {
    return D.chiama('admin_utenti', { p_cerca: cerca, p_limite: 50, p_offset: da }).then(function (r) {
      if (giro !== app.giro) return;
      const box = document.getElementById('elenco-persone');
      const righe = r.elenco.map(function (u) {
        return '<a class="riga-admin" href="#admin-utente-' + u.id + '">' + A.avatar(u) +
          '<span class="riga-centro"><span class="riga-alto"><b>' + A.esc(nome(u)) + (u.eta != null ? ', ' + u.eta : '') + '</b>' + bollini(u) + '</span>' +
          '<span class="riga-basso">' + A.etichettaRuolo(u.ruolo) + '<span class="tenue">' + A.esc(A.accessoDi(u.email)) + '</span>' + A.etichette(u.valori, 'piccola', 2) + '</span></span>' +
          '<span class="riga-voto">' + votoTesto(u.valutazione) + '</span></a>';
      }).join('');
      if (da === 0) box.innerHTML = '<p class="nota">' + r.totale + (r.totale === 1 ? ' persona' : ' persone') + (cerca ? ' trovate per «' + A.esc(cerca) + '»' : '') + '</p><div class="elenco-admin" id="righe-persone">' + (righe || '<p class="tenue">Nessuno.</p>') + '</div>';
      else document.getElementById('righe-persone').insertAdjacentHTML('beforeend', righe);
      const altri = A.$('#altre-persone');
      if (altri) altri.remove();
      if (da + r.elenco.length < r.totale) box.insertAdjacentHTML('beforeend', '<button type="button" class="bottone secondario largo" id="altre-persone" data-a="admin-altre-persone" data-da="' + (da + r.elenco.length) + '">Mostra altre persone</button>');
    }, A.errore);
  }
  app.azioni['admin-altre-persone'] = function (b) { app.esegui(b, function () { return caricaPersone(Number(b.dataset.da), app.giro); }); };

  /* ---------- una persona ---------- */
  let U = null;
  function utente(r, giro) {
    app.vista().innerHTML = pagina('<header class="testata"><a class="tondo" href="#admin" aria-label="Torna alle persone">' + A.icona('indietro') + '</a><div><span class="occhiello">Amministrazione</span><h1>Persona</h1></div></header>' + A.caricamento());
    return D.chiama('admin_utente', { p_id: r.id }).then(function (u) {
      if (giro !== app.giro) return;
      U = u;
      disegnaUtente();
    }, function (e) {
      if (giro !== app.giro) return;
      app.vista().innerHTML = pagina(A.vuoto('occhio', 'Persona non trovata', e.message, '<a class="bottone primario" href="#admin">Torna alle persone</a>'));
    });
  }
  function disegnaUtente() {
    const u = U, p = u.profilo;
    const pers = { id: u.id, nome: p ? p.nome : '', foto: p ? p.foto : [] };
    const v = u.valutazione;
    const schede = [['ricevute', 'Voti ricevuti', u.ricevute.length], ['date', 'Voti dati', u.date.length], ['chat', 'Chat', u.chat.length],
      ['blocchi', 'Blocchi', u.blocchi_fatti.length + u.blocchi_ricevuti.length]];
    let corpo = '';
    if (schedaUtente === 'ricevute') {
      corpo = u.ricevute.length ? '<ul class="elenco-voti">' + u.ricevute.map((x) => rigaVoto(x, x.autore, 'da')).join('') + '</ul>' : '<p class="tenue">Nessun voto ricevuto.</p>';
    } else if (schedaUtente === 'date') {
      corpo = u.date.length ? '<ul class="elenco-voti">' + u.date.map((x) => rigaVoto(x, x.destinatario, 'a')).join('') + '</ul>' : '<p class="tenue">Nessun voto dato.</p>';
    } else if (schedaUtente === 'chat') {
      corpo = u.chat.length ? '<div class="elenco-admin">' + u.chat.map(rigaChat).join('') + '</div>' : '<p class="tenue">Nessuna chat.</p>';
    } else {
      const lista = (el, vuoto) => el.length ? '<ul class="elenco-semplice">' + el.map((x) => '<li><a href="#admin-utente-' + x.id + '">' + A.esc(nome(x)) + '</a><span class="tenue">' + A.tempoFa(x.data) + '</span></li>').join('') + '</ul>' : '<p class="tenue">' + vuoto + '</p>';
      corpo = '<h3>Ha bloccato</h3>' + lista(u.blocchi_fatti, 'Nessuno.') + '<h3>Ha ricevuto un blocco da</h3>' + lista(u.blocchi_ricevuti, 'Nessuno.') +
        '<p class="nota">Chi viene bloccato non lo sa: lo vedi solo tu, da qui.</p>';
    }
    app.vista().innerHTML = pagina(
      '<header class="testata"><a class="tondo" href="#admin" aria-label="Torna alle persone">' + A.icona('indietro') + '</a><div><span class="occhiello">Amministrazione · persona</span><h1>' + A.esc(nome(p)) + (p && p.eta != null ? ', ' + p.eta : '') + '</h1></div></header>' +
      '<div class="admin-utente">' +
      '<div class="admin-utente-testa">' + A.avatar(pers, 'grande') + '<div>' +
      '<p>' + A.etichettaRuolo(p && p.ruolo) + ' ' + A.esc(A.accessoDi(u.email)) + '</p>' +
      '<div class="etichette">' + (p ? A.etichette(p.valori, '', 2) : '') + bollini({ admin: u.admin, sospeso: p && p.sospeso, completo: p && p.completo, visibile: p && p.visibile }) + '</div>' +
      (p ? '<p class="nota">Iscrizione: ' + A.tempoFa(p.creato_il) + ' · ultimo accesso ' + A.tempoFa(p.ultimo_accesso) + '</p>' : '') +
      '</div></div>' +
      '<div class="griglia-bottoni">' +
      (p ? '<button type="button" class="bottone primario" data-a="admin-anteprima">' + A.icona('occhio') + 'Guarda l\u2019app come ' + A.esc(p.nome || 'questa persona') + '</button>' : '') +
      (p && p.completo ? '<a class="bottone secondario" href="#persona-' + u.id + '">' + A.icona('profilo') + 'Il profilo visto dagli altri</a>' : '') +
      (p ? '<button type="button" class="bottone secondario" data-a="admin-sospendi">' + A.icona(p.sospeso ? 'spunta' : 'pausa') + (p.sospeso ? 'Riattiva' : 'Sospendi') + '</button>' : '') +
      '<button type="button" class="bottone secondario" data-a="admin-ruolo">' + A.icona('admin') + (u.admin ? 'Togli amministrazione' : 'Dai amministrazione') + '</button>' +
      '</div>' +
      '<p class="nota">«Guarda l\u2019app come…» ti fa vedere tutto con i suoi occhi: il suo profilo (con la valutazione nascosta, come la vede chi la riceve), Scopri, preferiti e chat. Solo lettura.</p>' +
      (p && p.descrizione ? '<section class="riquadro"><h2>Descrizione</h2><p>' + A.testoLungo(p.descrizione) + '</p></section>' : '') +
      (p && A.caratteristiche(p.valori) ? '<section class="riquadro"><h2>Caratteristiche</h2>' + A.caratteristiche(p.valori) + '</section>' : '') +
      '<section class="riquadro voti"><h2>La sua valutazione <span class="bollino">la vedi solo tu</span></h2>' +
      (v.numero ? '<div class="voti-sintesi"><div class="voti-numero ' + A.fasciaVoto(v.media) + '"><b>' + A.media(v.media) + '</b><small>/10</small></div><div class="voti-dettaglio">' + A.stelle(v.media, 'grandi') +
        '<p>' + v.numero + ' valutazion' + (v.numero === 1 ? 'e' : 'i') + ' · ' + v.commenti + ' comment' + (v.commenti === 1 ? 'o' : 'i') + '</p></div></div>' +
        '<ul class="fasce">' + v.fasce.map(function (n, i) { const m = Math.max.apply(null, v.fasce.concat([1])); return '<li><span>' + ['9–10', '7–8', '5–6', '3–4', '1–2'][i] + '</span><i style="--q:' + Math.round(n / m * 100) + '%"></i><b>' + n + '</b></li>'; }).join('') + '</ul>'
        : '<p class="tenue">Nessun voto ricevuto.</p>') +
      '<div class="tessere-numeri piccole"><div class="tessera-numero"><b>' + u.piace_a + '</b><span>volte nei preferiti degli altri</span></div><div class="tessera-numero"><b>' + u.scartato_da + '</b><span>volte scartato dagli altri</span></div>' +
      '<div class="tessera-numero"><b>' + u.preferiti + '</b><span>preferiti suoi</span></div><div class="tessera-numero"><b>' + u.scartati + '</b><span>scartati suoi</span></div></div>' +
      '</section>' +
      '<nav class="sotto-schede" aria-label="Dettagli">' + schede.map((s) => '<button type="button" class="' + (schedaUtente === s[0] ? 'attiva' : '') + '" data-a="admin-scheda" data-s="' + s[0] + '">' + s[1] + ' <span class="conta">' + s[2] + '</span></button>').join('') + '</nav>' +
      '<div class="admin-dettaglio">' + corpo + '</div></div>');
  }
  function rigaVoto(x, chi, verso) {
    return '<li class="voto-admin"><div class="voto-admin-testa">' + A.stelle(x.voto) + '<b>' + x.voto + '/10</b>' + A.contattoEtichetta(x.contatto) +
      '<span>' + (verso === 'da' ? 'da ' : 'a ') + '<a href="#admin-utente-' + chi.id + '">' + A.esc(nome(chi)) + '</a></span>' +
      '<span class="tenue">' + A.tempoFa(x.data) + '</span>' +
      '<button type="button" class="tondo piccolo" data-a="admin-elimina-voto" data-id="' + x.id + '" aria-label="Elimina questo voto">' + A.icona('cestino') + '</button></div>' +
      (x.commento ? '<p>' + A.testoLungo(x.commento) + '</p>' : '') + '</li>';
  }
  function statoChatHtml(c) {
    if (c.bloccata_da && c.bloccata_da.length) {
      const chi = c.bloccata_da.map((id) => (id === c.da.id ? nome(c.da) : nome(c.a))).join(' e ');
      return '<span class="bollino rosso">bloccata da ' + A.esc(chi) + '</span>';
    }
    return c.stato === 'attiva' ? '<span class="bollino verde">attiva</span>' : '<span class="bollino giallo">in attesa</span>';
  }
  function rigaChat(c) {
    return '<a class="riga-admin" href="#admin-conversazione-' + c.id + '"><span class="riga-centro">' +
      '<span class="riga-alto"><b>' + A.esc(nome(c.da)) + ' → ' + A.esc(nome(c.a)) + '</b>' + statoChatHtml(c) + '</span>' +
      '<span class="riga-basso tenue">' + c.messaggi + ' messagg' + (c.messaggi === 1 ? 'io' : 'i') + (c.nascosti ? ' · ' + c.nascosti + ' nascost' + (c.nascosti === 1 ? 'o' : 'i') : '') + ' · ' + A.tempoFa(c.ultimo_il) + '</span></span>' +
      A.icona('avanti') + '</a>';
  }
  app.azioni['admin-scheda'] = function (b) { schedaUtente = b.dataset.s; const y = window.scrollY; disegnaUtente(); window.scrollTo(0, y); };
  app.azioni['admin-anteprima'] = function () { D.entraAnteprima(U.id, U.profilo ? U.profilo.nome : ''); };
  // ogni decisione arriva spiegata alla persona (regole europee): cosa, perché e su quale base
  function motivazione(opz) {
    return A.finestra({
      titolo: opz.titolo, testo: opz.testo, si: opz.si, pericolo: opz.pericolo,
      html: '<label class="campo"><span>Motivo (lo legge la persona)</span><textarea id="motivo-decisione" rows="3" maxlength="2000" placeholder="' + A.esc(opz.esempio) + '"></textarea></label>' +
        '<label class="campo"><span>In base a</span><select id="base-decisione"><option value="termini">I termini d’uso</option><option value="legge">La legge (contenuto illegale)</option></select></label>' +
        '<p class="nota">La persona riceve la decisione con questo motivo e può contestarla.</p>',
      valore: (f) => ({ motivo: A.$('#motivo-decisione', f).value, base: A.$('#base-decisione', f).value })
    });
  }
  app.azioni['admin-sospendi'] = function (b) {
    const s = !U.profilo.sospeso, n = nome(U.profilo);
    motivazione({
      titolo: s ? 'Sospendere ' + n + '?' : 'Riattivare ' + n + '?',
      testo: s ? 'Non potrà più usare l\u2019app e sparirà da ricerche e chat degli altri. Potrai riattivare l\u2019account quando vuoi.' : 'Tornerà a usare l\u2019app normalmente.',
      esempio: s ? 'Es. messaggi offensivi dopo un rifiuto (Regole della comunità)' : 'Es. dopo la tua contestazione abbiamo riesaminato il caso',
      si: s ? 'Sospendi' : 'Riattiva', pericolo: s
    }).then(function (d) {
      if (!d) return;
      app.esegui(b, function () { return D.chiama('admin_sospendi', { p_id: U.id, p_sospeso: s, p_motivo: d.motivo, p_base: d.base }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso(s ? 'Account sospeso' : 'Account riattivato');
        utente({ id: U.id }, app.giro);
      });
    });
  };
  app.azioni['admin-ruolo'] = function (b) {
    const dai = !U.admin, n = nome(U.profilo);
    A.conferma({ titolo: dai ? 'Dare l\u2019amministrazione a ' + n + '?' : 'Togliere l\u2019amministrazione a ' + n + '?', testo: dai ? 'Vedrà e controllerà tutto, come te.' : 'Tornerà a vedere l\u2019app come tutti.', si: dai ? 'Conferma' : 'Togli', pericolo: !dai }).then(function (ok) {
      if (!ok) return;
      app.esegui(b, function () { return D.chiama('admin_imposta_admin', { p_id: U.id, p_admin: dai }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso(dai ? 'Amministrazione data' : 'Amministrazione tolta');
        utente({ id: U.id }, app.giro);
      });
    });
  };
  app.azioni['admin-elimina-voto'] = function (b) {
    motivazione({ titolo: 'Eliminare questo voto?', testo: 'Sparisce per sempre, insieme al commento. Chi l\u2019ha dato riceve la spiegazione (senza sapere chi l\u2019ha segnalato).',
      esempio: 'Es. commento offensivo, non riguarda la persona', si: 'Elimina', pericolo: true }).then(function (d) {
      if (!d) return;
      app.esegui(b, function () { return D.chiama('admin_elimina_valutazione', { p_id: Number(b.dataset.id), p_motivo: d.motivo, p_base: d.base }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso('Voto eliminato');
        if (app.rotta.sezione === 'utente') utente({ id: U.id }, app.giro); else valutazioni(app.giro);
      });
    });
  };

  /* ---------- una conversazione ---------- */
  function conversazione(r, giro) {
    app.vista().innerHTML = pagina('<header class="testata"><button type="button" class="tondo" data-a="indietro" data-riserva="admin-chat" aria-label="Indietro">' + A.icona('indietro') + '</button><div><span class="occhiello">Amministrazione · chat</span><h1>Conversazione</h1></div></header>' + A.caricamento());
    return D.chiama('admin_chat', { p_chat: r.id }).then(function (c) {
      if (giro !== app.giro) return;
      let giorno = '';
      const bolle = c.messaggi.map(function (m) {
        const g = A.giorno(m.creato_il);
        const sep = g !== giorno ? '<div class="giorno"><span>' + g + '</span></div>' : '';
        giorno = g;
        const daChi = m.autore === c.da.id ? c.da : c.a;
        return sep + '<div class="bolla ' + (m.autore === c.da.id ? 'sua' : 'mia') + (m.nascosto ? ' nascosta' : '') + '">' +
          '<span class="bolla-autore">' + A.esc(nome(daChi)) + '</span>' +
          (m.tipo === 'gif' ? '<img class="gif" src="' + A.esc(A.gifUrl(m.testo)) + '" alt="GIF" loading="lazy">'
            : m.svanito ? '<p>⏱️ <i class="tenue">(messaggio a tempo, già sparito per le due persone)</i><br>' + A.testoLungo(m.testo) + '</p>'
              : '<p>' + (m.tipo === 'effimero' ? '⏱️ ' : '') + A.testoLungo(m.testo) + '</p>') +
          '<span class="bolla-meta">' + A.ora(m.creato_il) + (m.nascosto ? ' · nascosto: inviato dopo il blocco, l\u2019altra persona non l\u2019ha mai visto' : '') + '</span></div>';
      }).join('');
      app.vista().innerHTML = pagina(
        '<header class="testata"><button type="button" class="tondo" data-a="indietro" data-riserva="admin-chat" aria-label="Indietro">' + A.icona('indietro') + '</button><div><span class="occhiello">Amministrazione · chat</span>' +
        '<h1><a href="#admin-utente-' + c.da.id + '">' + A.esc(nome(c.da)) + '</a> → <a href="#admin-utente-' + c.a.id + '">' + A.esc(nome(c.a)) + '</a></h1></div></header>' +
        '<div class="riquadro"><div class="etichette">' + statoChatHtml(c) + '</div>' +
        '<p class="nota">Richiesta ' + A.dataLunga(c.creata_il) + (c.accettata_il ? ' · accettata ' + A.dataLunga(c.accettata_il) : ' · non ancora accettata') + '</p>' +
        (c.bloccata_da.length ? '<p class="nota">Chi riceve il blocco continua a vedere la chat come prima: i messaggi scritti dopo il blocco restano solo suoi.</p>' : '') + '</div>' +
        '<div class="messaggi admin-messaggi">' + (bolle || '<p class="nota centro">Nessun messaggio.</p>') + '</div>');
    }, function (e) {
      if (giro !== app.giro) return;
      app.vista().innerHTML = pagina(A.vuoto('chat', 'Chat non trovata', e.message, '<a class="bottone primario" href="#admin-chat">Tutte le chat</a>'));
    });
  }

  /* ---------- tutte le valutazioni ---------- */
  function valutazioni(giro) {
    app.vista().innerHTML = pagina(testata('valutazioni', 'Tutte le valutazioni', 'Con autore e destinatario: le persone non vedono mai chi le ha date.') + '<div id="elenco-voti">' + A.caricamento() + '</div>');
    caricaVoti(0, giro);
  }
  function caricaVoti(da, giro) {
    return D.chiama('admin_elenco_valutazioni', { p_limite: 50, p_offset: da }).then(function (r) {
      if (giro !== app.giro) return;
      const righe = r.elenco.map(function (x) {
        return '<li class="voto-admin"><div class="voto-admin-testa">' + A.stelle(x.voto) + '<b>' + x.voto + '/10</b>' + A.contattoEtichetta(x.contatto) +
          '<span><a href="#admin-utente-' + x.autore.id + '">' + A.esc(nome(x.autore)) + '</a> → <a href="#admin-utente-' + x.destinatario.id + '">' + A.esc(nome(x.destinatario)) + '</a></span>' +
          '<span class="tenue">' + A.tempoFa(x.data) + '</span>' +
          '<button type="button" class="tondo piccolo" data-a="admin-elimina-voto" data-id="' + x.id + '" aria-label="Elimina questo voto">' + A.icona('cestino') + '</button></div>' +
          (x.commento ? '<p>' + A.testoLungo(x.commento) + '</p>' : '') + '</li>';
      }).join('');
      const box = document.getElementById('elenco-voti');
      if (da === 0) box.innerHTML = '<p class="nota">' + r.totale + ' valutazioni in tutto</p><ul class="elenco-voti" id="righe-voti">' + (righe || '<li class="tenue">Nessuna.</li>') + '</ul>';
      else document.getElementById('righe-voti').insertAdjacentHTML('beforeend', righe);
      const altri = A.$('#altri-voti');
      if (altri) altri.remove();
      if (da + 50 < r.totale) box.insertAdjacentHTML('beforeend', '<button type="button" class="bottone secondario largo" id="altri-voti" data-a="admin-altri-voti" data-da="' + (da + 50) + '">Mostra altre</button>');
    }, A.errore);
  }
  app.azioni['admin-altri-voti'] = function (b) { app.esegui(b, function () { return caricaVoti(Number(b.dataset.da), app.giro); }); };

  /* ---------- tutte le chat ---------- */
  function tutteChat(giro) {
    const filtri = [['', 'Tutte'], ['attiva', 'Attive'], ['in_attesa', 'In attesa'], ['bloccata', 'Con un blocco']];
    app.vista().innerHTML = pagina(testata('chat', 'Tutte le chat', 'Anche quelle bloccate e i messaggi nascosti.') +
      '<div class="tessere filtri-chat">' + filtri.map((f) => '<button type="button" class="chip' + (statoChat === f[0] ? ' attiva' : '') + '" aria-pressed="' + (statoChat === f[0]) + '" data-a="admin-stato-chat" data-s="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>' +
      '<div id="elenco-chat-admin">' + A.caricamento() + '</div>');
    caricaChat(0, giro);
  }
  function caricaChat(da, giro) {
    return D.chiama('admin_elenco_chat', { p_stato: statoChat, p_limite: 50, p_offset: da }).then(function (el) {
      if (giro !== app.giro) return;
      const box = document.getElementById('elenco-chat-admin');
      const righe = el.map(rigaChat).join('');
      if (da === 0) box.innerHTML = '<div class="elenco-admin" id="righe-chat">' + (righe || '<p class="tenue">Nessuna chat.</p>') + '</div>';
      else document.getElementById('righe-chat').insertAdjacentHTML('beforeend', righe);
      const altri = A.$('#altre-chat');
      if (altri) altri.remove();
      if (el.length === 50) box.insertAdjacentHTML('beforeend', '<button type="button" class="bottone secondario largo" id="altre-chat" data-a="admin-altre-chat" data-da="' + (da + 50) + '">Mostra altre</button>');
    }, A.errore);
  }
  app.azioni['admin-stato-chat'] = function (b) { statoChat = b.dataset.s; tutteChat(app.giro); };
  app.azioni['admin-altre-chat'] = function (b) { app.esegui(b, function () { return caricaChat(Number(b.dataset.da), app.giro); }); };

  /* ---------- filtri ---------- */
  let FILTRI = [];
  function filtri(giro) {
    app.vista().innerHTML = pagina(testata('filtri', 'Filtri', 'Le voci che le persone scelgono nel profilo e usano per cercare. Puoi rinominarle (per esempio Maschio, Femmina, Altro), aggiungerne, cambiare l\u2019ordine o spegnerle.') +
      '<div id="elenco-filtri">' + A.caricamento() + '</div>');
    return caricaFiltri(giro);
  }
  function caricaFiltri(giro) {
    return D.chiama('admin_filtri').then(function (el) {
      if (giro !== undefined && giro !== app.giro) return;
      FILTRI = el;
      const box = document.getElementById('elenco-filtri');
      if (!box) return;
      box.innerHTML = el.map(function (f, i) {
        return '<section class="riquadro filtro-admin' + (f.attivo ? '' : ' spento') + '">' +
          '<div class="filtro-admin-testa"><div><h2>' + A.esc(f.nome) + '</h2>' +
          '<p class="nota">' + (f.domanda ? 'Domanda nel profilo: «' + A.esc(f.domanda) + '» · ' : '') + (f.tipo === 'singolo' ? 'una sola voce' : 'più voci') + (f.obbligatorio ? ' · obbligatorio' : '') + (f.attivo ? '' : ' · <b>spento</b>') + '</p></div>' +
          '<div class="fila stretta">' +
          '<button type="button" class="tondo piccolo" data-a="filtro-su" data-i="' + i + '" aria-label="Sposta su"' + (i === 0 ? ' disabled' : '') + '>' + A.icona('su') + '</button>' +
          '<button type="button" class="tondo piccolo" data-a="filtro-giu" data-i="' + i + '" aria-label="Sposta giù"' + (i === el.length - 1 ? ' disabled' : '') + '>' + A.icona('giu') + '</button>' +
          '<button type="button" class="tondo piccolo" data-a="filtro-modifica" data-i="' + i + '" aria-label="Modifica il filtro">' + A.icona('matita') + '</button>' +
          '<button type="button" class="tondo piccolo" data-a="filtro-elimina" data-i="' + i + '" aria-label="Elimina il filtro">' + A.icona('cestino') + '</button></div></div>' +
          '<ul class="voci-admin">' + f.valori.map(function (v, k) {
            return '<li class="' + (v.attivo ? '' : 'spento') + '"><span class="voce-nome"><b>' + A.esc(v.nome) + '</b>' + (v.descrizione ? ' <span class="tenue">' + A.esc(v.descrizione) + '</span>' : '') + (v.attivo ? '' : ' <span class="bollino">spenta</span>') + '</span>' +
              '<span class="tenue voce-persone">' + v.persone + (v.persone === 1 ? ' persona' : ' persone') + '</span>' +
              '<span class="fila stretta">' +
              '<button type="button" class="tondo piccolo" data-a="voce-su" data-i="' + i + '" data-k="' + k + '" aria-label="Sposta su"' + (k === 0 ? ' disabled' : '') + '>' + A.icona('su') + '</button>' +
              '<button type="button" class="tondo piccolo" data-a="voce-giu" data-i="' + i + '" data-k="' + k + '" aria-label="Sposta giù"' + (k === f.valori.length - 1 ? ' disabled' : '') + '>' + A.icona('giu') + '</button>' +
              '<button type="button" class="tondo piccolo" data-a="voce-modifica" data-i="' + i + '" data-k="' + k + '" aria-label="Modifica la voce">' + A.icona('matita') + '</button>' +
              '<button type="button" class="tondo piccolo" data-a="voce-elimina" data-i="' + i + '" data-k="' + k + '" aria-label="Elimina la voce">' + A.icona('cestino') + '</button></span></li>';
          }).join('') + '</ul>' +
          '<button type="button" class="bottone testo" data-a="voce-nuova" data-i="' + i + '">' + A.icona('piu') + 'Aggiungi una voce</button>' +
          '</section>';
      }).join('') + '<button type="button" class="bottone primario" data-a="filtro-nuovo">' + A.icona('piu') + 'Nuovo filtro</button>';
    }, A.errore);
  }
  function dopoFiltri() {
    if (app.schermate.scopri.azzera) app.schermate.scopri.azzera();
    return Promise.all([caricaFiltri(), app.aggiornaFiltri()]);
  }
  function moduloFiltro(f) {
    return A.finestra({
      titolo: f ? 'Modifica il filtro' : 'Nuovo filtro',
      html: '<div class="modulo">' +
        '<label class="campo"><span>Nome (es. Genere, Lingue, Interessi)</span><input id="f-nome" maxlength="40" value="' + A.esc(f ? f.nome : '') + '"></label>' +
        '<label class="campo"><span>Domanda nel profilo (es. «Tu sei», «Parli»)</span><input id="f-domanda" maxlength="80" value="' + A.esc(f ? f.domanda : '') + '"></label>' +
        '<label class="campo"><span>Quante voci si possono scegliere</span><select id="f-tipo"><option value="singolo"' + (!f || f.tipo === 'singolo' ? ' selected' : '') + '>Una sola</option><option value="multiplo"' + (f && f.tipo === 'multiplo' ? ' selected' : '') + '>Più di una</option></select></label>' +
        '<label class="spunta"><input type="checkbox" id="f-obbligatorio"' + (f && f.obbligatorio ? ' checked' : '') + '><span>Obbligatorio nel profilo</span></label>' +
        '<label class="spunta"><input type="checkbox" id="f-attivo"' + (!f || f.attivo ? ' checked' : '') + '><span>Acceso (visibile nell\u2019app)</span></label></div>',
      si: 'Salva',
      valore: (x) => ({ p_nome: A.$('#f-nome', x).value, p_domanda: A.$('#f-domanda', x).value, p_tipo: A.$('#f-tipo', x).value, p_obbligatorio: A.$('#f-obbligatorio', x).checked, p_attivo: A.$('#f-attivo', x).checked })
    });
  }
  function moduloVoce(v) {
    return A.finestra({
      titolo: v ? 'Modifica la voce' : 'Nuova voce',
      html: '<div class="modulo">' +
        '<label class="campo"><span>Nome della voce (quello che si vede)</span><input id="v-nome" maxlength="40" value="' + A.esc(v ? v.nome : '') + '"></label>' +
        '<label class="campo"><span>Spiegazione breve (facoltativa)</span><input id="v-descr" maxlength="80" value="' + A.esc(v ? v.descrizione : '') + '"></label>' +
        '<label class="spunta"><input type="checkbox" id="v-attivo"' + (!v || v.attivo ? ' checked' : '') + '><span>Accesa (si può scegliere)</span></label></div>',
      si: 'Salva',
      valore: (x) => ({ p_nome: A.$('#v-nome', x).value, p_descrizione: A.$('#v-descr', x).value, p_attivo: A.$('#v-attivo', x).checked })
    });
  }
  function salvaCon(btn, fn, msg) {
    return app.esegui(btn, fn).then(function (r) { if (r !== app.ERRORE) { A.avviso(msg); return dopoFiltri(); } });
  }
  app.azioni['filtro-nuovo'] = function (b) {
    moduloFiltro(null).then(function (v) { if (v) salvaCon(b, () => D.chiama('admin_salva_filtro', v), 'Filtro creato'); });
  };
  app.azioni['filtro-modifica'] = function (b) {
    const f = FILTRI[Number(b.dataset.i)];
    moduloFiltro(f).then(function (v) { if (v) salvaCon(b, () => D.chiama('admin_salva_filtro', Object.assign(v, { p_id: f.id })), 'Filtro salvato'); });
  };
  app.azioni['filtro-elimina'] = function (b) {
    const f = FILTRI[Number(b.dataset.i)];
    A.conferma({ titolo: 'Eliminare il filtro «' + f.nome + '»?', testo: 'Spariscono anche le sue voci e le scelte fatte dalle persone. Se pensi di riusarlo, meglio spegnerlo.', si: 'Elimina', pericolo: true }).then(function (ok) {
      if (ok) salvaCon(b, () => D.chiama('admin_elimina_filtro', { p_id: f.id }), 'Filtro eliminato');
    });
  };
  function sposta(el, i, passo) { const x = el.slice(); const t = x[i]; x[i] = x[i + passo]; x[i + passo] = t; return x.map((y) => y.id); }
  app.azioni['filtro-su'] = function (b) { const i = Number(b.dataset.i); salvaCon(b, () => D.chiama('admin_ordina_filtri', { p_ids: sposta(FILTRI, i, -1) }), 'Ordine salvato'); };
  app.azioni['filtro-giu'] = function (b) { const i = Number(b.dataset.i); salvaCon(b, () => D.chiama('admin_ordina_filtri', { p_ids: sposta(FILTRI, i, 1) }), 'Ordine salvato'); };
  app.azioni['voce-nuova'] = function (b) {
    const f = FILTRI[Number(b.dataset.i)];
    moduloVoce(null).then(function (v) { if (v) salvaCon(b, () => D.chiama('admin_salva_valore', Object.assign(v, { p_filtro: f.id })), 'Voce aggiunta'); });
  };
  app.azioni['voce-modifica'] = function (b) {
    const v0 = FILTRI[Number(b.dataset.i)].valori[Number(b.dataset.k)];
    moduloVoce(v0).then(function (v) { if (v) salvaCon(b, () => D.chiama('admin_salva_valore', Object.assign(v, { p_id: v0.id })), 'Voce salvata'); });
  };
  app.azioni['voce-elimina'] = function (b) {
    const v = FILTRI[Number(b.dataset.i)].valori[Number(b.dataset.k)];
    A.conferma({ titolo: 'Eliminare «' + v.nome + '»?', testo: v.persone ? v.persone + (v.persone === 1 ? ' persona l\u2019ha scelta' : ' persone l\u2019hanno scelta') + ' nel profilo: la perderanno. Se pensi di riusarla, meglio spegnerla.' : 'Nessuno l\u2019ha scelta.', si: 'Elimina', pericolo: true }).then(function (ok) {
      if (ok) salvaCon(b, () => D.chiama('admin_elimina_valore', { p_id: v.id }), 'Voce eliminata');
    });
  };
  app.azioni['voce-su'] = function (b) { const f = FILTRI[Number(b.dataset.i)]; salvaCon(b, () => D.chiama('admin_ordina_valori', { p_ids: sposta(f.valori, Number(b.dataset.k), -1) }), 'Ordine salvato'); };
  app.azioni['voce-giu'] = function (b) { const f = FILTRI[Number(b.dataset.i)]; salvaCon(b, () => D.chiama('admin_ordina_valori', { p_ids: sposta(f.valori, Number(b.dataset.k), 1) }), 'Ordine salvato'); };

  /* ---------- schermata ---------- */
  /* ---------- controllo: tutto il sistema in una pagina ---------- */
  const LINGUE = { it: 'Italiano', en: 'English', ru: 'Русский', es: 'Español' };
  function controllo(giro) {
    app.vista().innerHTML = pagina(testata('controllo', 'Controllo', 'Iscrizioni, privacy, lingue e uso: tutto sotto controllo in una pagina.') + '<div id="controllo">' + A.caricamento() + '</div>');
    return D.chiama('admin_controllo').then(function (k) {
      if (giro !== app.giro) return;
      const n = (v, t) => '<div class="tessera-numero"><b>' + A.esc(v) + '</b><span>' + t + '</span></div>';
      const i = k.iscrizioni;
      document.getElementById('controllo').innerHTML =
        '<section class="riquadro"><h2>Iscrizioni</h2><div class="tessere-numeri">' +
        n(i.due_minuti, 'negli ultimi 2 minuti') + n(i.ora, 'nell’ultima ora') + n(i.giorno, 'nelle ultime 24 ore') + n(i.settimana, 'negli ultimi 7 giorni') +
        n(i.totale, 'in tutto') + n(i.senza_email, 'senza email') + '</div>' +
        '<form class="riga-interruttore limite-iscrizioni" id="limite-iscrizioni"><div><b>Limite contro le iscrizioni in massa</b><p class="nota">' +
        (i.limite ? 'Al massimo <b>' + i.limite + '</b> iscrizioni ogni 2 minuti in tutto il sito.' : 'Nessun limite: attenzione alle iscrizioni in massa.') + '</p></div>' +
        '<div class="fila stretta"><input type="number" name="quante" min="1" max="1000" value="' + (i.limite || 5) + '" aria-label="Iscrizioni ogni 2 minuti">' +
        '<button type="submit" class="bottone secondario piccolo">Salva</button>' +
        (i.limite ? '<button type="button" class="bottone testo piccolo" data-a="admin-limite-via">Togli</button>' : '') + '</div></form>' +
        '<h3>Ultime iscrizioni</h3><ul class="elenco-semplice">' + k.ultime.map(function (u) {
          return '<li><a href="#admin-utente-' + u.id + '">' + A.esc(u.nome || 'Profilo da completare') + '</a>' +
            '<span class="tenue">' + (u.ruolo ? u.ruolo.toUpperCase() + ' · ' : '') + A.tempoFa(u.creato_il) + '</span></li>';
        }).join('') + '</ul></section>' +
        '<section class="riquadro"><h2>Segnalazioni</h2><div class="tessere-numeri">' + n(k.segnalazioni_aperte, 'da controllare') + '</div>' +
        '<a class="bottone secondario piccolo" href="#admin-segnalazioni">Vai alle segnalazioni</a></section>' +
        '<section class="riquadro"><h2>Chi cerca e chi si fa trovare</h2><div class="tessere-numeri">' + n(k.ruoli.a, 'A · cercano') + n(k.ruoli.b, 'B · si fanno trovare') + '</div></section>' +
        '<section class="riquadro"><h2>Lingue</h2><div class="tessere-numeri">' + Object.keys(LINGUE).map((l) => n(k.lingue[l] || 0, LINGUE[l])).join('') + '</div></section>' +
        '<section class="riquadro"><h2>Privacy</h2><div class="tessere-numeri">' +
        n(k.a_tempo.totale, 'messaggi a tempo') + n(k.a_tempo.da_leggere, 'a tempo non ancora aperti') + n(k.a_tempo.spariti, 'a tempo già spariti') +
        n(k.codici_personali, 'chat con un codice scelto') + '</div>' +
        '<div class="riga-interruttore"><div><b>Codice 0000 su tutte le chat</b><p class="nota">Acceso: per aprire qualsiasi chat serve 0000 (o il codice che la persona si è scelta).</p></div>' +
        '<button type="button" class="interruttore" role="switch" aria-checked="' + !!k.codice_chat + '" data-a="admin-codice-chat" aria-label="Codice 0000 su tutte le chat"><i></i></button></div></section>' +
        '<section class="riquadro"><h2>Uso nelle ultime 24 ore</h2><div class="tessere-numeri">' + n(k.gif_giorno, 'GIF mandate') + n(k.richieste_giorno, 'richieste di chat') + '</div></section>' +
        '<section class="riquadro"><h2>Filtri più usati nelle ricerche</h2>' + (k.filtri_piu_usati.length
          ? '<ol class="elenco-semplice classifica">' + k.filtri_piu_usati.map((x) => '<li><span><b>' + A.esc(x.nome) + '</b> <span class="tenue">· ' + A.esc(x.filtro) + '</span></span><b>' + x.volte + '</b></li>').join('') + '</ol>'
          : '<p class="tenue">Ancora nessuna ricerca.</p>') + '</section>';
      const f = document.getElementById('limite-iscrizioni');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        const q = Number(f.quante.value);
        app.esegui(A.$('[type=submit]', f), function () { return D.chiama('admin_limite_iscrizioni', { p_quante: q }); }).then(function (r) {
          if (r === app.ERRORE) return;
          A.avviso('Limite: ' + r.limite + ' iscrizioni ogni 2 minuti');
          controllo(app.giro);
        });
      });
    }, function (e) { if (giro === app.giro) document.getElementById('controllo').innerHTML = A.vuoto('info', 'Non riesco a caricare', e.message); });
  }
  /* ---------- segnalazioni ---------- */
  const MOTIVO = { falso: 'Profilo falso', offensivo: 'Offese o molestie', minorenne: 'Sembra minorenne', illegale: 'Illegale', spam: 'Spam, soldi o incontri a pagamento', altro: 'Altro' };
  const ESITO = { nessuna_violazione: 'Nessuna violazione', rimosso: 'Contenuto rimosso', sospeso: 'Account sospeso', avvisato: 'Persona richiamata' };
  let statoSegnalazioni = 'aperta';
  function segnalazioni(giro) {
    app.vista().innerHTML = pagina(testata('segnalazioni', 'Segnalazioni', 'Profili, chat e commenti segnalati dalle persone. Chi segnala non viene mai rivelato a chi è segnalato.') + '<div id="segnalazioni">' + A.caricamento() + '</div>');
    return D.chiama('admin_segnalazioni', { p_stato: statoSegnalazioni }).then(function (r) {
      if (giro !== app.giro) return;
      document.getElementById('segnalazioni').innerHTML =
        '<nav class="sotto-schede" aria-label="Stato">' + [['aperta', 'Da controllare', r.aperte], ['chiusa', 'Chiuse', r.chiuse]].map((x) =>
          '<button type="button" class="' + (statoSegnalazioni === x[0] ? 'attiva' : '') + '" data-a="admin-segnalazioni-stato" data-s="' + x[0] + '">' + x[1] + ' <span class="conta">' + x[2] + '</span></button>').join('') + '</nav>' +
        (r.elenco.length ? r.elenco.map(function (s) {
          const chi = s.esterna ? 'Da fuori: <b>' + A.esc(s.segnalante_nome || 'anonimo (minori)') + '</b>' + (s.segnalante_email ? ' <a href="mailto:' + A.esc(s.segnalante_email) + '">' + A.esc(s.segnalante_email) + '</a>' : '')
            : (s.autore ? '<a href="#admin-utente-' + s.autore.id + '">' + A.esc(nome(s.autore)) + '</a>' : 'Account eliminato');
          const cosa = s.segnalato ? '<a href="#admin-utente-' + s.segnalato.id + '"><b>' + A.esc(nome(s.segnalato)) + '</b></a>' : '«' + A.esc(s.contenuto) + '»';
          return '<article class="segnalazione"><div class="segnalazione-testa"><span class="bollino motivo">' + A.esc(MOTIVO[s.motivo] || s.motivo) + '</span>' +
            (s.esterna ? '<span class="bollino">modulo pubblico</span>' : '') +
            '<span>' + chi + ' ha segnalato ' + cosa + '</span>' +
            (s.segnalato && s.segnalato.sospeso ? '<span class="bollino rosso">sospeso</span>' : '') + '<span class="tenue">' + A.tempoFa(s.creato_il) + '</span></div>' +
            (s.esterna && s.contenuto ? '<p class="nota">Dove: ' + A.esc(s.contenuto) + '</p>' : '') +
            (s.esito ? '<p class="nota">Esito: ' + A.esc(ESITO[s.esito] || s.esito) + '</p>' : '') +
            (s.testo ? '<p>«' + A.testoLungo(s.testo) + '»</p>' : '') +
            (s.valutazione ? '<p class="nota">Commento segnalato (' + s.valutazione.voto + '/10): «' + A.testoLungo(s.valutazione.commento) + '»</p>' : '') +
            (s.nota ? '<p class="nota">Nota: ' + A.esc(s.nota) + '</p>' : '') +
            '<div class="fila">' + (s.chat_id ? '<a class="bottone secondario piccolo" href="#admin-conversazione-' + s.chat_id + '">' + A.icona('chat') + 'Apri la chat</a>' : '') +
            (s.segnalato ? '<a class="bottone secondario piccolo" href="#admin-utente-' + s.segnalato.id + '">' + A.icona('profilo') + 'Vai alla persona</a>' : '') +
            (s.stato === 'aperta' ? '<button type="button" class="bottone primario piccolo" data-a="admin-chiudi-segnalazione" data-id="' + s.id + '">' + A.icona('spunta') + 'Chiudi</button>' : '') + '</div></article>';
        }).join('') : '<p class="tenue">' + (statoSegnalazioni === 'aperta' ? 'Nessuna segnalazione da controllare.' : 'Nessuna segnalazione chiusa.') + '</p>') +
        '<section class="riquadro"><h2>Contestazioni</h2><p class="nota">Persone che non sono d’accordo con una decisione (sospensione o voto rimosso). Se hanno ragione, riattiva o correggi.</p>' +
        (r.contestazioni.length ? r.contestazioni.map((k) => '<article class="segnalazione"><div class="segnalazione-testa"><a href="#admin-utente-' + k.utente.id + '"><b>' + A.esc(nome(k.utente)) + '</b></a>' +
          (k.utente.sospeso ? '<span class="bollino rosso">sospeso</span>' : '') + '<span class="tenue">' + A.tempoFa(k.contestata_il) + '</span></div>' +
          '<p class="nota">Decisione: ' + A.esc(k.motivo) + '</p><p>«' + A.testoLungo(k.contestazione) + '»</p></article>').join('') : '<p class="tenue">Nessuna contestazione.</p>') + '</section>';
    }, function (e) { if (giro === app.giro) document.getElementById('segnalazioni').innerHTML = A.vuoto('info', 'Non riesco a caricare', e.message); });
  }
  app.azioni['admin-segnalazioni-stato'] = function (b) { statoSegnalazioni = b.dataset.s; segnalazioni(app.giro); };
  app.azioni['admin-chiudi-segnalazione'] = function (b) {
    A.finestra({ titolo: 'Chiudere la segnalazione?',
      html: '<label class="campo"><span>Esito (chi ha segnalato viene informato)</span><select id="esito-segnalazione">' + Object.keys(ESITO).map((k) => '<option value="' + k + '">' + ESITO[k] + '</option>').join('') + '</select></label>' +
        '<label class="campo"><span>Nota per te (facoltativa)</span><textarea id="nota-segnalazione" rows="2" maxlength="500" placeholder="Es. avvisato, sospeso, niente di grave"></textarea></label>' +
        '<p class="nota">Per sospendere l’account o togliere un voto usa i tasti nella scheda della persona: lì scrivi il motivo che riceverà.</p>',
      si: 'Chiudi', valore: (f) => ({ nota: A.$('#nota-segnalazione', f).value, esito: A.$('#esito-segnalazione', f).value }) }).then(function (d) {
      if (!d) return;
      app.esegui(b, function () { return D.chiama('admin_chiudi_segnalazione', { p_id: Number(b.dataset.id), p_nota: d.nota || '', p_esito: d.esito }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso('Segnalazione chiusa');
        segnalazioni(app.giro);
      });
    });
  };

  app.azioni['admin-limite-via'] = function (b) {
    app.esegui(b, function () { return D.chiama('admin_limite_iscrizioni', { p_quante: null }); }).then(function (r) {
      if (r === app.ERRORE) return;
      A.avviso('Nessun limite alle iscrizioni');
      controllo(app.giro);
    });
  };

  app.schermate.admin = function (r, giro) {
    window.scrollTo(0, 0);
    if (r.sezione === 'controllo') return controllo(giro);
    if (r.sezione === 'segnalazioni') return segnalazioni(giro);
    if (r.sezione === 'utente') { if (!U || U.id !== r.id) schedaUtente = 'ricevute'; return utente(r, giro); }
    if (r.sezione === 'conversazione') return conversazione(r, giro);
    if (r.sezione === 'valutazioni') return valutazioni(giro);
    if (r.sezione === 'chat') return tutteChat(giro);
    if (r.sezione === 'filtri') return filtri(giro);
    return persone(giro);
  };
})();
