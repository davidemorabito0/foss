/* Hey U! · Scopri: prima i filtri («chi vuoi trovare?»), poi le schede da scorrere.
 * Destra = preferiti, sinistra = non vederla più, tocco = foto successiva, «i» o tocco in basso = profilo completo. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;

  let S = nuovo();
  function nuovo() {
    return { chiave: null, fase: 'filtri', scelti: [], conteggio: null, mazzo: [], visti: [], storia: [], finito: false, caricando: false, foto: {}, avvisoAnteprima: false };
  }
  const vivo = () => app.rotta && app.rotta.nome === 'scopri';

  /* ---------- filtri ---------- */
  function disegnaFiltri() {
    const gruppi = A.inOrdine(A.filtri).filter((f) => f.valori.length);
    app.vista().innerHTML =
      '<div class="pagina scopri-filtri">' +
      '<header class="testata"><div><span class="occhiello">Scopri · Milano</span><h1>Chi vuoi trovare a Milano?</h1></div></header>' +
      '<p class="tenue">Scegli i filtri: ti mostriamo le persone che li hanno attivi nel loro profilo. Dentro lo stesso gruppo puoi sceglierne più di uno.</p>' +
      gruppi.map(function (f) {
        return '<fieldset class="gruppo-filtro"><legend>' + A.esc(f.nome) + '</legend><div class="tessere' + (f.valori.some((v) => v.descrizione) ? '' : ' compatte') + '">' +
          f.valori.map(function (v) {
            const on = S.scelti.indexOf(v.id) >= 0;
            return '<button type="button" class="tessera' + (on ? ' attiva' : '') + '" aria-pressed="' + on + '" data-a="scopri-voce" data-id="' + v.id + '">' +
              '<b>' + A.esc(v.nome) + '</b>' + (v.descrizione ? '<small>' + A.esc(v.descrizione) + '</small>' : '') +
              '<span class="tessera-spunta">' + A.icona('spunta') + '</span></button>';
          }).join('') + '</div></fieldset>';
      }).join('') +
      '<div class="scopri-piede">' +
      '<p class="conteggio" id="conteggio" aria-live="polite">' + testoConteggio() + '</p>' +
      '<button type="button" class="bottone primario largo grande" data-a="scopri-cerca">' + A.icona('scopri') + 'Mostra le persone</button>' +
      (S.scelti.length ? '<button type="button" class="bottone testo" data-a="scopri-tutti">Togli tutti i filtri</button>' : '<p class="nota centro">Senza filtri vedi tutte le persone.</p>') +
      '</div></div>';
    contaPresto();
  }
  function testoConteggio() {
    if (S.conteggio == null) return '&nbsp;';
    if (S.conteggio === 0) return 'Nessuna persona nuova con questi filtri';
    if (S.conteggio > 1000) return 'Più di <b>1.000</b> persone nuove da scoprire';
    return '<b>' + S.conteggio + '</b> ' + (S.conteggio === 1 ? 'persona nuova da scoprire' : 'persone nuove da scoprire');
  }
  const contaPresto = A.ritarda(function () {
    const chiave = D.chiave(), scelti = S.scelti.slice();
    D.chiama('conta_profili', { p_valori: scelti }).then(function (n) {
      if (chiave !== D.chiave() || scelti.join() !== S.scelti.join()) return;
      S.conteggio = n;
      const el = document.getElementById('conteggio');
      if (el) el.innerHTML = testoConteggio();
    }, function () {});
  }, 180);

  app.azioni['scopri-voce'] = function (b) {
    const id = Number(b.dataset.id);
    const i = S.scelti.indexOf(id);
    if (i >= 0) S.scelti.splice(i, 1); else S.scelti.push(id);
    S.scelti.sort((x, y) => x - y);
    b.classList.toggle('attiva', i < 0);
    b.setAttribute('aria-pressed', String(i < 0));
    S.conteggio = null;
    const el = document.getElementById('conteggio');
    if (el) el.innerHTML = '<span class="tenue">Conto…</span>';
    const piede = A.$('.scopri-piede');
    if (piede) {
      const t = A.$('[data-a="scopri-tutti"], .scopri-piede .nota', piede);
      if (t) t.outerHTML = S.scelti.length ? '<button type="button" class="bottone testo" data-a="scopri-tutti">Togli tutti i filtri</button>' : '<p class="nota centro">Senza filtri vedi tutte le persone.</p>';
    }
    contaPresto();
  };
  app.azioni['scopri-tutti'] = function () { S.scelti = []; S.conteggio = null; disegnaFiltri(); };
  app.azioni['scopri-cerca'] = function (b) {
    const salva = D.anteprima ? Promise.resolve() : D.chiama('salva_ricerca', { p_valori: S.scelti }).then(function () { if (app.io) app.io.ricerca = S.scelti.slice(); }, function () {});
    app.esegui(b, function () { return salva; }).then(function () {
      S.fase = 'mazzo'; S.mazzo = []; S.finito = false; S.storia = []; S.foto = {};
      disegnaMazzoPagina();
      carica();
    });
  };
  app.azioni['scopri-filtri'] = function () { S.fase = 'filtri'; S.conteggio = null; disegnaFiltri(); };

  /* ---------- mazzo di schede ---------- */
  function riassuntoFiltri() {
    const n = A.nomiVoci(S.scelti);
    return n.length ? n.join(', ') : 'Tutte le persone';
  }
  function disegnaMazzoPagina() {
    app.vista().innerHTML =
      '<div class="pagina scopri">' +
      '<header class="testata compatta"><h1 class="titolo-scopri">Scopri <small class="sotto-titolo">Milano</small></h1>' +
      '<button type="button" class="chip-filtri" data-a="scopri-filtri" aria-label="Cambia i filtri: ' + A.esc(riassuntoFiltri()) + '">' + A.icona('filtri') + '<span>' + A.esc(riassuntoFiltri()) + '</span></button></header>' +
      '<div class="mazzo" id="mazzo"></div>' +
      '<div class="comandi-mazzo" id="comandi-mazzo">' +
      '<button type="button" class="tondo grande no" data-a="scopri-no" aria-label="Non mi interessa (freccia sinistra)">' + A.icona('chiudi') + '</button>' +
      '<button type="button" class="tondo annulla" data-a="scopri-annulla" aria-label="Annulla l’ultima scelta">' + A.icona('annulla') + '</button>' +
      '<button type="button" class="tondo info" data-a="scopri-info" aria-label="Apri il profilo completo">' + A.icona('info') + '</button>' +
      '<button type="button" class="tondo chat" data-a="scopri-chat" aria-label="Chiedi di chattare">' + A.icona('chat') + '</button>' +
      '<button type="button" class="tondo grande si" data-a="scopri-si" aria-label="Aggiungi ai preferiti (freccia destra)">' + A.icona('cuore') + '</button>' +
      '</div>' +
      '<p class="suggerimento-tasti">Usa le frecce ← → della tastiera, oppure trascina la scheda</p>' +
      '</div>';
    disegnaMazzo();
  }
  function carta(p, sopra) {
    const n = Math.max(1, p.foto.length);
    const i = Math.min(S.foto[p.id] || 0, n - 1);
    const src = p.foto.length ? A.foto(p.foto[i]) : A.FotoFinte.iniziali(p.nome, p.id.charCodeAt(0));
    return '<article class="carta' + (sopra ? ' sopra' : '') + '" data-id="' + A.esc(p.id) + '"' + (sopra ? ' aria-label="' + A.esc(p.nome + ', ' + p.eta + ' anni') + '"' : ' aria-hidden="true"') + '>' +
      '<img class="carta-img" src="' + A.esc(src) + '" alt="" draggable="false" decoding="async">' +
      (n > 1 ? '<div class="carta-barre">' + p.foto.map((_, k) => '<i' + (k === i ? ' class="su"' : '') + '></i>').join('') + '</div>' : '') +
      '<span class="timbro timbro-si">Preferito</span><span class="timbro timbro-no">No</span>' +
      '<div class="carta-info">' +
      '<div class="carta-nome"><h2>' + A.esc(p.nome) + '</h2><span class="eta">' + (p.eta == null ? '' : p.eta) + '</span>' +
      (sopra ? '<button type="button" class="carta-piu" data-a="scopri-info" aria-label="Profilo completo di ' + A.esc(p.nome) + '">' + A.icona('info') + '</button>' : '') + '</div>' +
      '<div class="carta-meta">' + A.etichette(p.valori, 'chiara', 2) + A.pastiglia(p.valutazione) + '</div>' +
      (p.descrizione ? '<p class="carta-descr" translate="no">' + A.esc(p.descrizione) + '</p>' : '') +
      '</div></article>';
  }
  function disegnaMazzo() {
    const m = document.getElementById('mazzo');
    if (!m) return;
    const comandi = document.getElementById('comandi-mazzo');
    if (!S.mazzo.length) {
      if (comandi) comandi.classList.add('spento');
      m.innerHTML = S.caricando || (!S.finito)
        ? '<div class="mazzo-vuoto">' + A.caricamento('Cerco persone…') + '</div>'
        : '<div class="mazzo-vuoto">' + A.vuoto('scopri', 'Per ora hai visto tutti', 'Non ci sono altre persone nuove con questi filtri. Prova a cambiarli, o torna più tardi.',
          '<div class="fila centro"><button type="button" class="bottone primario" data-a="scopri-filtri">' + A.icona('filtri') + 'Cambia filtri</button>' +
          '<a class="bottone secondario" href="#profilo">Rivedi chi hai scartato</a></div>') + '</div>';
      aggiornaAnnulla();
      return;
    }
    if (comandi) comandi.classList.remove('spento');
    const prime = S.mazzo.slice(0, 3);
    m.innerHTML = prime.slice().reverse().map((p, k) => carta(p, k === prime.length - 1)).join('');
    const top = A.$('.carta.sopra', m);
    if (top) gesti(top);
    aggiornaAnnulla();
  }
  function aggiornaAnnulla() {
    const b = A.$('[data-a="scopri-annulla"]');
    if (b) b.disabled = !S.storia.length;
  }

  function carica() {
    if (S.caricando || S.finito) return;
    S.caricando = true;
    const chiave = D.chiave();
    const escludi = S.mazzo.map((p) => p.id).concat(S.visti);
    D.chiama('cerca_profili', { p_valori: S.scelti, p_escludi: escludi, p_limite: 20 }).then(function (el) {
      if (chiave !== D.chiave()) return;
      S.caricando = false;
      const nuovi = el.filter((p) => !S.mazzo.some((x) => x.id === p.id) && S.visti.indexOf(p.id) < 0);
      if (el.length < 20) S.finito = true;
      const vuoto = !S.mazzo.length;
      S.mazzo = S.mazzo.concat(nuovi);
      if (vivo() && S.fase === 'mazzo' && (vuoto || S.mazzo.length <= 3)) disegnaMazzo();
    }, function (e) {
      if (chiave !== D.chiave()) return;
      S.caricando = false;
      A.errore(e);
      if (vivo()) disegnaMazzo();
    });
  }

  /* ---------- scelta ---------- */
  function scegli(tipo) {
    const p = S.mazzo.shift();
    if (!p) return;
    S.visti.push(p.id);
    S.storia.push({ p: p, tipo: tipo });
    if (S.storia.length > 20) S.storia.shift();
    if (D.anteprima) {
      if (!S.avvisoAnteprima) { S.avvisoAnteprima = true; A.avviso('Anteprima: le scelte non vengono salvate', 'anteprima'); }
    } else {
      D.chiama('scegli', { p_id: p.id, p_tipo: tipo }).then(function () {
        if (tipo === 'preferito') A.avviso(p.nome + ' è nei tuoi preferiti');
      }, function (e) {
        A.errore(e);
        S.visti = S.visti.filter((x) => x !== p.id);
        S.storia = S.storia.filter((x) => x.p !== p);
        S.mazzo.unshift(p);
        if (vivo()) disegnaMazzo();
      });
    }
    if (S.mazzo.length < 5) carica();
  }
  function vola(el, tipo, dx, dy) {
    if (el.dataset.via) return;
    el.dataset.via = '1';
    const segno = tipo === 'preferito' ? 1 : -1;
    el.classList.remove('trascina');
    el.classList.add('vola');
    el.style.setProperty(tipo === 'preferito' ? '--si' : '--no', 1);
    el.style.transform = 'translate(' + segno * (window.innerWidth * 0.8 + 260) + 'px,' + ((dy || 0) * 0.35 + 30) + 'px) rotate(' + segno * 28 + 'deg)';
    el.style.opacity = '0';
    scegli(tipo);
    setTimeout(function () { if (vivo()) disegnaMazzo(); }, 260);
  }
  function premi(tipo) {
    const top = A.$('#mazzo .carta.sopra');
    if (!top) return;
    vola(top, tipo, 0, 0);
  }
  app.azioni['scopri-si'] = function () { premi('preferito'); };
  app.azioni['scopri-no'] = function () { premi('scartato'); };
  app.azioni['scopri-info'] = function () { const p = S.mazzo[0]; if (p) app.vai('persona-' + p.id); };
  app.azioni['scopri-chat'] = function () { const p = S.mazzo[0]; if (p) { A.apriChat = p.id; app.vai('persona-' + p.id); } };
  app.azioni['scopri-annulla'] = function (b) {
    const ult = S.storia.pop();
    if (!ult) return;
    const torna = function () {
      S.visti = S.visti.filter((x) => x !== ult.p.id);
      S.mazzo.unshift(ult.p);
      disegnaMazzo();
      const top = A.$('#mazzo .carta.sopra');
      if (top) { top.classList.add('ritorno', ult.tipo === 'preferito' ? 'da-destra' : 'da-sinistra'); setTimeout(() => top.classList.remove('ritorno', 'da-destra', 'da-sinistra'), 400); }
    };
    if (D.anteprima) { torna(); return; }
    app.esegui(b, function () { return D.chiama('annulla_scelta', { p_id: ult.p.id }); }).then(function (r) {
      if (r === app.ERRORE) { S.storia.push(ult); return; }
      torna();
    });
  };

  /* ---------- trascinamento col dito o col mouse ---------- */
  function gesti(el) {
    let x0 = 0, y0 = 0, dx = 0, dy = 0, t0 = 0, attivo = false, mosso = false, pid = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('button')) return;
      attivo = true; mosso = false; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; t0 = Date.now(); pid = e.pointerId;
      try { el.setPointerCapture(pid); } catch (er) { /* niente */ }
    });
    el.addEventListener('pointermove', function (e) {
      if (!attivo || e.pointerId !== pid) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      if (!mosso && Math.abs(dx) + Math.abs(dy) > 8) { mosso = true; el.classList.add('trascina'); }
      if (!mosso) return;
      el.style.transform = 'translate(' + dx + 'px,' + dy * 0.35 + 'px) rotate(' + dx / 16 + 'deg)';
      const k = Math.max(-1, Math.min(1, dx / 110));
      el.style.setProperty('--si', Math.max(0, k).toFixed(2));
      el.style.setProperty('--no', Math.max(0, -k).toFixed(2));
    });
    function fine(e) {
      if (!attivo || (e.pointerId !== pid)) return;
      attivo = false;
      const v = Math.abs(dx) / Math.max(1, Date.now() - t0);
      if (mosso && (Math.abs(dx) > 110 || (v > 0.55 && Math.abs(dx) > 40))) { vola(el, dx > 0 ? 'preferito' : 'scartato', dx, dy); return; }
      el.classList.remove('trascina');
      el.style.transform = '';
      el.style.setProperty('--si', 0); el.style.setProperty('--no', 0);
      if (!mosso && e.type === 'pointerup') tocco(el, e);
    }
    el.addEventListener('pointerup', fine);
    el.addEventListener('pointercancel', fine);
  }
  function tocco(el, e) {
    const r = el.getBoundingClientRect();
    const p = S.mazzo[0];
    if (!p || p.id !== el.dataset.id) return;
    if (e.clientY - r.top > r.height * 0.7 || p.foto.length < 2) { app.vai('persona-' + p.id); return; }
    const avanti = e.clientX - r.left > r.width * 0.4;
    cambiaFoto(p, el, avanti ? 1 : -1);
  }
  function cambiaFoto(p, el, passo) {
    const n = p.foto.length;
    if (n < 2) return;
    let i = (S.foto[p.id] || 0) + passo;
    if (i < 0 || i >= n) { el.classList.add('scossa'); setTimeout(() => el.classList.remove('scossa'), 260); return; }
    S.foto[p.id] = i;
    A.$('.carta-img', el).src = A.foto(p.foto[i]);
    A.$$('.carta-barre i', el).forEach((b, k) => b.classList.toggle('su', k === i));
  }

  document.addEventListener('keydown', function (e) {
    if (!vivo() || S.fase !== 'mazzo' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (document.querySelector('.finestra-fondo')) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (t && t.closest && t.closest('.voto-input')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); premi('preferito'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); premi('scartato'); }
    else if (e.key === 'ArrowUp' || e.key === 'i') { e.preventDefault(); app.azioni['scopri-info'](); }
    else if (e.key === 'Backspace' || e.key === 'z') { e.preventDefault(); const b = A.$('[data-a="scopri-annulla"]'); if (b && !b.disabled) app.azioni['scopri-annulla'](b); }
    else if (e.key === ' ') {
      const top = A.$('#mazzo .carta.sopra'), p = S.mazzo[0];
      if (top && p) { e.preventDefault(); cambiaFoto(p, top, (S.foto[p.id] || 0) + 1 < p.foto.length ? 1 : -(S.foto[p.id] || 0)); }
    }
  });

  /* ---------- schermata ---------- */
  app.schermate.scopri = function () {
    if (S.chiave !== D.chiave()) {
      S = nuovo();
      S.chiave = D.chiave();
      S.scelti = ((app.io && app.io.ricerca) || []).filter((id) => A.voce[id]);
    }
    if (S.fase === 'filtri') disegnaFiltri();
    else { disegnaMazzoPagina(); if (!S.mazzo.length) carica(); }
  };
  app.schermate.scopri.azzera = function () { S = nuovo(); };
  // chi è stato scelto, contattato o bloccato altrove esce dal mazzo
  app.schermate.scopri.togli = function (id) {
    S.mazzo = S.mazzo.filter((p) => p.id !== id);
    if (S.visti.indexOf(id) < 0) S.visti.push(id);
  };
})();
