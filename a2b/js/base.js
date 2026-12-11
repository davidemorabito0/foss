/* Hey U! · attrezzi comuni dell'interfaccia: testo sicuro, stelle, date, avvisi, finestre di conferma. */
(function () {
  'use strict';
  const A = window.A2B = window.A2B || {};

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  A.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  A.$ = (sel, radice) => (radice || document).querySelector(sel);
  A.$$ = (sel, radice) => Array.prototype.slice.call((radice || document).querySelectorAll(sel));

  /* ---------- lingua: si sceglie all'inizio (italiano di base), si cambia dal profilo ---------- */
  A.LINGUE = { it: 'Italiano', en: 'English', ru: 'Русский', es: 'Español' };
  A.lingua = function () {
    let l = null;
    try { l = localStorage.getItem('a2b_lingua'); } catch (e) { l = A.linguaMemoria || null; }
    return A.LINGUE[l] ? l : 'it';
  };
  A.linguaScelta = function () { try { return !!localStorage.getItem('a2b_lingua'); } catch (e) { return !!A.linguaMemoria; } };
  // si salva la scelta e si ricarica: così tutta l'app riparte nella lingua nuova
  A.cambiaLingua = function (l) {
    if (!A.LINGUE[l]) return;
    A.linguaMemoria = l;
    try { localStorage.setItem('a2b_lingua', l); } catch (e) { /* resta per questa volta */ }
    location.reload();
  };
  // i pulsanti delle lingue (i nomi restano nella loro lingua)
  A.sceltaLingua = function () {
    const ora = A.lingua();
    return '<div class="scegli-lingua" role="group" aria-label="Lingua" translate="no">' + Object.keys(A.LINGUE).map(function (l) {
      return '<button type="button" class="' + (l === ora ? 'attiva' : '') + '" aria-pressed="' + (l === ora) + '" data-a="lingua" data-l="' + l + '" lang="' + l + '">' + A.LINGUE[l] + '</button>';
    }).join('') + '</div>';
  };
  const LOCALE = { it: 'it-IT', en: 'en-GB', ru: 'ru-RU', es: 'es-ES' };

  /* ---------- numeri e voti ---------- */
  A.numero = (x, dec) => (x == null ? '' : Number(x).toLocaleString(LOCALE[A.lingua()], { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }));
  A.media = (m) => (m == null ? '–' : A.numero(m, 1));
  A.fasciaVoto = (m) => (m == null ? 'nessuno' : m >= 7 ? 'alto' : m >= 5 ? 'medio' : 'basso');
  A.parolaVoto = (v) => (v >= 9 ? 'Ottima' : v >= 7 ? 'Buona' : v >= 5 ? 'Così così' : v >= 3 ? 'Scarsa' : 'Pessima');

  // stelle: 5 stelle, riempite in proporzione al voto su 10 (mezze stelle comprese)
  A.stelle = function (voto10, classe) {
    const pieno = voto10 == null ? 0 : Math.max(0, Math.min(100, voto10 * 10));
    const testo = voto10 == null ? 'nessuna valutazione' : A.media(voto10) + ' su 10';
    return '<span class="stelle ' + (classe || '') + '" style="--pieno:' + pieno + '%" role="img" aria-label="' + testo + '"></span>';
  };
  // pastiglia compatta col voto (per schede ed elenchi)
  A.pastiglia = function (val, classe) {
    if (!val || val.numero === 0 || val.media == null) return '<span class="pastiglia nessuno ' + (classe || '') + '">Nuovo profilo</span>';
    return '<span class="pastiglia ' + A.fasciaVoto(val.media) + ' ' + (classe || '') + '" title="' + val.numero + ' valutazion' + (val.numero === 1 ? 'e' : 'i') + '">' +
      '<b>★ ' + A.media(val.media) + '</b><small>/10</small></span>';
  };

  /* ---------- date ---------- */
  // nomi di mesi e giorni nella lingua scelta
  const loc = LOCALE[A.lingua()];
  const nomi = (opz, n, base) => Array.from({ length: n }, (_, i) => new Intl.DateTimeFormat(loc, opz).format(base(i)).replace('.', ''));
  const MESI = A.lingua() === 'it' ? ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
    : nomi({ month: 'short' }, 12, (i) => new Date(2024, i, 15));
  const MESI_LUNGHI = A.lingua() === 'it' ? ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
    : nomi({ month: 'long' }, 12, (i) => new Date(2024, i, 15));
  const GIORNI = A.lingua() === 'it' ? ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'] : nomi({ weekday: 'short' }, 7, (i) => new Date(2024, 8, 1 + i));
  const due = (n) => String(n).padStart(2, '0');
  const stessoGiorno = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  A.tempoFa = function (iso) {
    if (!iso) return '';
    const d = new Date(iso), ora = new Date(), s = (ora - d) / 1000;
    if (s < 60) return 'adesso';
    if (s < 3600) return Math.floor(s / 60) + ' min fa';
    if (s < 86400 && stessoGiorno(d, ora)) return Math.floor(s / 3600) + (Math.floor(s / 3600) === 1 ? ' ora fa' : ' ore fa');
    const ieri = new Date(ora); ieri.setDate(ora.getDate() - 1);
    if (stessoGiorno(d, ieri)) return 'ieri';
    if (s < 7 * 86400) return Math.ceil(s / 86400) + ' giorni fa';
    return d.getDate() + ' ' + MESI[d.getMonth()] + (d.getFullYear() !== ora.getFullYear() ? ' ' + d.getFullYear() : '');
  };
  A.ora = (iso) => { const d = new Date(iso); return due(d.getHours()) + ':' + due(d.getMinutes()); };
  A.giorno = function (iso) {
    const d = new Date(iso), ora = new Date(), ieri = new Date(ora);
    ieri.setDate(ora.getDate() - 1);
    if (stessoGiorno(d, ora)) return 'Oggi';
    if (stessoGiorno(d, ieri)) return 'Ieri';
    return d.getDate() + ' ' + MESI_LUNGHI[d.getMonth()] + (d.getFullYear() !== ora.getFullYear() ? ' ' + d.getFullYear() : '');
  };
  A.orarioBreve = function (iso) {
    if (!iso) return '';
    const d = new Date(iso), ora = new Date();
    if (stessoGiorno(d, ora)) return A.ora(iso);
    const ieri = new Date(ora); ieri.setDate(ora.getDate() - 1);
    if (stessoGiorno(d, ieri)) return 'ieri';
    const s = (ora - d) / 86400000;
    if (s < 6) return GIORNI[d.getDay()];
    return d.getDate() + ' ' + MESI[d.getMonth()];
  };
  A.dataLunga = (iso) => { const d = new Date(iso); return d.getDate() + ' ' + MESI_LUNGHI[d.getMonth()] + ' ' + d.getFullYear() + ', ' + A.ora(iso); };

  /* ---------- foto ---------- */
  A.foto = function (rif) { return A.Dati.urlFoto(rif); };
  // la foto d'arte (una sola, caricata come allegato); tutte le altre sono scatti fatti con il telefono
  // il patto di Hey U!: nessun nome vero, nessun dato che riconosce la persona
  A.avvisoAnonimo = function () {
    return '<div class="avviso-anonimo">' + A.icona('lucchetto') + '<div><b>Qui nessuno usa il proprio nome.</b> ' +
      'Usa solo un <b>nome d’arte</b>: mai nome vero, cognome, telefono, indirizzo, social o altro che ti riconosce. ' +
      'Non ti chiediamo nemmeno l’email.</div></div>';
  };
  // senza email: chi si iscrive con il nome d'arte ha un indirizzo interno che non riceve posta
  A.accessoDi = function (email) {
    if (!email) return 'senza email';
    return /@nomi\.a2b\.invalid$/.test(email) ? 'entra come «' + email.split('@')[0] + '»' : email;
  };
  // A o B: cosa può fare ognuna, in tre frasi
  A.RUOLI = {
    a: { nome: 'Sono una A', breve: 'cerco', frasi: [
      'Cerchi persone con le caratteristiche che ti servono.',
      'Con i filtri trovi le B giuste e le metti tra i preferiti.',
      'Sei tu a scrivere per prima: fino a 10 richieste al giorno.'] },
    b: { nome: 'Sono una B', breve: 'mi faccio trovare', frasi: [
      'Ti fai trovare dalle A che cercano proprio le tue caratteristiche.',
      'Più caratteristiche metti nel profilo, più ricerche ti trovano: la vetrina ti dice cosa cercano.',
      'Non scrivi per prima: rispondi tu a chi ti contatta, se e quando vuoi.'] }
  };
  A.sceltaRuolo = function (scelto, nome) {
    return '<fieldset class="scelta-ruolo"><legend>Che cosa sei?</legend>' + ['a', 'b'].map(function (k) {
      const R = A.RUOLI[k];
      return '<label class="carta-ruolo"><input type="radio" name="' + (nome || 'ruolo') + '" value="' + k + '"' + (scelto === k ? ' checked' : '') + '>' +
        '<span class="carta-ruolo-testa"><b class="segno-ruolo">' + k.toUpperCase() + '</b><b>' + R.nome + '</b><small>· ' + R.breve + '</small></span>' +
        '<span class="carta-ruolo-frasi">' + R.frasi.join(' ') + '</span></label>';
    }).join('') + '</fieldset>';
  };
  // nel proprio profilo niente lettere: solo cosa si fa
  A.MOTTO = {
    a: ['Cerca', 'scegli i filtri, trova le persone giuste e scrivi tu per primo.'],
    b: ['Fatti trovare', 'più il profilo è completo, più richieste riceverai.']
  };
  A.motto = function (r) { return r && A.MOTTO[r] ? '<b>' + A.MOTTO[r][0] + ':</b> ' + A.MOTTO[r][1] : ''; };
  A.etichettaRuolo = function (r) { return r ? '<span class="etichetta ruolo ruolo-' + r + '">' + r.toUpperCase() + '</span>' : ''; };
  A.fotoArte = function (rif) { return /^arte-|\/arte-/.test(rif || ''); };
  A.avatar = function (persona, classe) {
    const f = persona && persona.foto && persona.foto[0];
    const src = f ? A.foto(f) : A.FotoFinte.iniziali((persona && persona.nome) || '?', ((persona && persona.id) || 'x').charCodeAt(0));
    return '<img class="avatar ' + (classe || '') + '" src="' + A.esc(src) + '" alt="" loading="lazy" decoding="async">';
  };

  /* ---------- filtri (Maschio, Femmina, Altro…) ---------- */
  A.filtri = [];
  A.voce = {};
  A.impostaFiltri = function (elenco) {
    A.filtri = elenco || [];
    A.voce = {};
    A.filtri.forEach((f) => f.valori.forEach((v) => { A.voce[v.id] = { id: v.id, nome: v.nome, descrizione: v.descrizione, filtro: f }; }));
  };
  // l'ordine dei filtri: alfabetico (ora) oppure dal più usato nelle ricerche (basta cambiare «ordineFiltri» in config.js)
  A.inOrdine = function (filtri) {
    // l'ordine alfabetico è quello della lingua scelta (i nomi tradotti)
    const confronta = new Intl.Collator(A.lingua(), { numeric: true, sensitivity: 'base' }).compare;
    const nome = (x) => (A.traduci ? A.traduci(x.nome) : x.nome);
    const perUso = (window.A2B_CONFIG || {}).ordineFiltri === 'uso';
    const ord = (x, y) => (perUso ? (y.uso || 0) - (x.uso || 0) : 0) || confronta(nome(x), nome(y));
    return (filtri || []).slice().sort(ord).map((f) => Object.assign({}, f, { valori: f.valori.slice().sort(ord) }));
  };
  A.nomiVoci = (ids) => (ids || []).filter((id) => A.voce[id]).map((id) => A.voce[id].nome);
  // le prime voci come etichette (di solito genere e zona); tutte con «quante» assente
  A.etichette = function (ids, classe, quante) {
    const nomi = A.nomiVoci(ids);
    return nomi.slice(0, quante || nomi.length).map((n) => '<span class="etichetta ' + (classe || '') + '">' + A.esc(n) + '</span>').join('');
  };
  // tutte le caratteristiche, gruppo per gruppo (Zona: Centro · Lingue: Italiano, Inglese…)
  A.caratteristiche = function (ids) {
    const righe = A.filtri.map(function (f) {
      const voci = f.valori.filter((v) => (ids || []).indexOf(v.id) >= 0).map((v) => v.nome);
      return voci.length ? '<div><dt>' + A.esc(f.nome) + '</dt><dd>' + A.esc(voci.join(', ')) + '</dd></div>' : '';
    }).join('');
    return righe ? '<dl class="caratteristiche">' + righe + '</dl>' : '';
  };

  /* ---------- avvisi a comparsa ---------- */
  let tempoToast = null;
  A.avviso = function (testo, tipo) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.className = 'toast ' + (tipo || '') + ' visibile';
    t.textContent = testo;
    clearTimeout(tempoToast);
    tempoToast = setTimeout(() => { t.className = 'toast ' + (tipo || ''); }, tipo === 'errore' ? 4200 : 2600);
  };
  A.errore = function (e) {
    const m = (e && e.message) || String(e || 'Qualcosa è andato storto');
    A.avviso(m, e && e.anteprima ? 'anteprima' : 'errore');
  };

  /* ---------- finestre (al posto di alert/confirm del browser) ---------- */
  A.finestra = function (opz) {
    return new Promise(function (fine) {
      const fondo = document.createElement('div');
      fondo.className = 'finestra-fondo';
      fondo.innerHTML =
        '<div class="finestra" role="dialog" aria-modal="true" aria-labelledby="finestra-titolo">' +
        (opz.icona ? '<div class="finestra-icona">' + A.icona(opz.icona) + '</div>' : '') +
        '<h2 id="finestra-titolo">' + A.esc(opz.titolo || '') + '</h2>' +
        (opz.testo ? '<p>' + A.esc(opz.testo) + '</p>' : '') + (opz.html || '') +
        '<div class="finestra-bottoni">' +
        (opz.no === false ? '' : '<button type="button" class="bottone secondario" data-f="no">' + A.esc(opz.no || 'Annulla') + '</button>') +
        '<button type="button" class="bottone ' + (opz.pericolo ? 'pericolo' : 'primario') + '" data-f="si">' + A.esc(opz.si || 'Ok') + '</button>' +
        '</div></div>';
      const prima = document.activeElement;
      function chiudi(v) {
        document.removeEventListener('keydown', tasti, true);
        fondo.classList.add('via');
        setTimeout(() => fondo.remove(), 160);
        if (prima && prima.focus) try { prima.focus(); } catch (e) { /* niente */ }
        fine(v);
      }
      function tasti(e) {
        if (e.key === 'Escape') { e.preventDefault(); chiudi(opz.no === false); }
        if (e.key === 'Tab') { // il fuoco resta dentro la finestra
          const b = A.$$('button, input, textarea, select', fondo);
          if (!b.length) return;
          const i = b.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); b[b.length - 1].focus(); } else if (!e.shiftKey && i === b.length - 1) { e.preventDefault(); b[0].focus(); }
        }
      }
      fondo.addEventListener('click', function (e) {
        const b = e.target.closest('[data-f]');
        if (b) chiudi(b.dataset.f === 'si' ? (opz.valore ? opz.valore(fondo) : true) : b.dataset.f === 'no' ? false : b.dataset.f);
        else if (e.target === fondo) chiudi(false);
      });
      document.addEventListener('keydown', tasti, true);
      document.body.appendChild(fondo);
      setTimeout(() => { const b = A.$('[data-f="si"]', fondo); if (b) b.focus(); }, 30);
    });
  };
  A.conferma = (opz) => A.finestra(opz);

  // le decisioni dell'amministrazione su di te: cosa, perché, su quale base, e il tasto per contestarle
  const TIPO_DECISIONE = { sospensione: 'Account sospeso', riattivazione: 'Account riattivato', rimozione_commento: 'Voto o commento rimosso', esito_segnalazione: 'Esito della tua segnalazione' };
  A.htmlComunicazioni = function (lista) {
    if (!lista || !lista.length) return '';
    return '<section class="riquadro comunicazioni"><h2>Comunicazioni dall’amministrazione</h2><ul class="elenco-comunicazioni">' + lista.map(function (k) {
      const contestabile = (k.tipo === 'sospensione' || k.tipo === 'rimozione_commento');
      return '<li class="comunicazione' + (k.letta ? '' : ' nuova') + '"><div class="comunicazione-testa"><b>' + TIPO_DECISIONE[k.tipo] + '</b><span class="tenue">' + A.tempoFa(k.creato_il) + '</span></div>' +
        '<p>' + A.testoLungo(k.motivo) + '</p>' +
        (contestabile ? '<p class="nota">In base a: ' + (k.base === 'legge' ? 'la legge' : 'i termini d’uso') + '</p>' +
          (k.contestazione ? '<p class="nota">Hai contestato: «' + A.esc(k.contestazione) + '». La riesaminiamo.</p>'
            : '<button type="button" class="bottone testo piccolo" data-a="contesta" data-id="' + k.id + '">Non sono d’accordo: contesta</button>') : '') + '</li>';
    }).join('') + '</ul></section>';
  };
  A.contesta = function (id) {
    return A.finestra({ titolo: 'Contesta la decisione', html: '<label class="campo"><span>Perché non sei d’accordo?</span><textarea id="testo-contesta" rows="4" maxlength="1000"></textarea></label>' +
      '<p class="nota">La decisione verrà riesaminata dall’amministrazione.</p>', si: 'Invia', valore: (f) => A.$('#testo-contesta', f).value }).then(function (t) {
      if (t === false) return false;
      return A.Dati.chiama('contesta_comunicazione', { p_id: id, p_testo: t }).then(function () { A.avviso('Contestazione inviata'); return true; }, function (e) { A.errore(e); return false; });
    });
  };

  // segnalare all'amministrazione una persona, una chat o un commento: motivo + due righe facoltative
  A.MOTIVI = [['falso', 'Profilo falso o foto non sue'], ['offensivo', 'Offese, minacce o molestie'], ['minorenne', 'Sembra minorenne'],
    ['illegale', 'Contenuti o richieste illegali'], ['spam', 'Spam, soldi o incontri a pagamento'], ['altro', 'Altro']];
  A.segnala = function (opz) {
    return A.finestra({
      titolo: opz.valutazione ? 'Segnala questo commento' : 'Segnala ' + (opz.nome || ''),
      html: '<p class="nota">La segnalazione arriva solo all’amministrazione, che controlla anche la chat. ' + (opz.valutazione ? 'Chi ha scritto il commento non saprà chi l’ha segnalato.' : A.esc(opz.nome || '') + ' non saprà che l’hai segnalato.') + '</p>' +
        '<fieldset class="motivi-segnala"><legend>Perché?</legend>' + A.MOTIVI.map((m) => '<label class="spunta"><input type="radio" name="motivo" value="' + m[0] + '"><span>' + m[1] + '</span></label>').join('') + '</fieldset>' +
        '<label class="campo"><span>Racconta in breve (facoltativo)</span><textarea id="segnala-testo" rows="3" maxlength="500"></textarea></label>',
      si: 'Invia la segnalazione', no: 'Annulla',
      valore: function (f) { const r = A.$('input[name=motivo]:checked', f); return { motivo: r ? r.value : null, testo: A.$('#segnala-testo', f).value }; }
    }).then(function (v) {
      if (!v) return null;
      if (!v.motivo) { A.avviso('Scegli il motivo della segnalazione', 'errore'); return null; }
      return A.Dati.chiama('segnala', { p_id: opz.valutazione ? null : opz.id, p_motivo: v.motivo, p_testo: v.testo, p_chat: opz.chat || null, p_valutazione: opz.valutazione || null })
        .then(function (r) { A.avviso('Segnalazione inviata: grazie, la controlliamo'); return r; }, function (e) { A.errore(e); return null; });
    });
  };
  // il tastierino del codice di 4 numeri (come nel clone di WhatsApp): quattro pallini e i tasti da 0 a 9
  A.tastiera = function (id) {
    return '<div class="tastiera-codice" id="' + id + '"><div class="pallini" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<div class="tasti">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<button type="button" data-n="' + n + '">' + n + '</button>').join('') +
      '<span></span><button type="button" data-n="0">0</button><button type="button" data-c="1" aria-label="Cancella">⌫</button></div></div>';
  };
  // prova(codice) → Promise<true se va bene>; se no i pallini tremano e si ricomincia
  A.preparaTastiera = function (id, prova) {
    const t = document.getElementById(id);
    if (!t) return;
    let k = '', occupato = false;
    const pallini = A.$$('.pallini i', t);
    const ridisegna = () => pallini.forEach((x, i) => x.classList.toggle('pieno', i < k.length));
    function premi(c) {
      if (occupato) return;
      if (c === 'x') k = k.slice(0, -1); else if (k.length < 4) k += c;
      ridisegna();
      if (k.length === 4) {
        occupato = true;
        Promise.resolve(prova(k)).then(function (ok) {
          occupato = false;
          if (ok) return;
          t.classList.remove('sbagliato'); void t.offsetWidth; t.classList.add('sbagliato');
          k = ''; ridisegna();
        }, function (e) { occupato = false; k = ''; ridisegna(); A.errore(e); });
      }
    }
    t.addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      premi(b.dataset.c ? 'x' : b.dataset.n);
    });
    t.addEventListener('keydown', function (e) {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); premi(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); premi('x'); }
    });
    const primo = A.$('button[data-n="1"]', t);
    if (primo) primo.focus({ preventScroll: true });
  };
  // chiede un codice nuovo in una finestra: Promise<'1234' | null>
  let giriCodice = 0;
  A.chiediCodice = function (titolo) {
    return new Promise(function (fine) {
      let preso = null;
      const id = 'codice-nuovo-' + (++giriCodice); // ogni finestra il suo tastierino (la precedente sta ancora sparendo)
      const p = A.finestra({ titolo: titolo, html: A.tastiera(id) + '<p class="nota">4 numeri da ricordare: senza, la chat non si apre.</p>', si: 'Annulla', no: false });
      setTimeout(function () {
        A.preparaTastiera(id, function (k) {
          preso = k;
          const b = A.$('.finestra [data-f="si"]');
          if (b) b.click();
          return true;
        });
      }, 40);
      p.then(function () { fine(preso); });
    });
  };

  /* ---------- voto con le stelle (da 1 a 10, cioè mezze stelle) ---------- */
  // «dal vivo» o «in chat»: come si sono conosciuti chi vota e chi è votato
  A.contattoEtichetta = function (c) {
    if (c === 'dal_vivo') return '<span class="etichetta piccola contatto-vivo">dal vivo</span>';
    if (c === 'chat') return '<span class="etichetta piccola">in chat</span>';
    return '';
  };
  A.votoInput = function (valore) {
    return '<div class="voto-input" role="slider" tabindex="0" aria-label="Il tuo voto" aria-valuemin="1" aria-valuemax="10" aria-valuenow="' + (valore || 0) + '" data-voto="' + (valore || 0) + '">' +
      A.stelle(valore || 0, 'grandi') + '<span class="voto-input-testo">' + (valore ? valore + '/10 · ' + A.parolaVoto(valore) : 'Tocca le stelle') + '</span></div>';
  };
  function aggiornaVoto(el, v) {
    v = Math.max(1, Math.min(10, v));
    el.dataset.voto = v;
    el.setAttribute('aria-valuenow', v);
    el.querySelector('.stelle').style.setProperty('--pieno', v * 10 + '%');
    el.querySelector('.voto-input-testo').textContent = v + '/10 · ' + A.parolaVoto(v);
    el.dispatchEvent(new CustomEvent('voto', { bubbles: true, detail: v }));
  }
  function votoDaPunto(el, x) {
    const r = el.querySelector('.stelle').getBoundingClientRect();
    return Math.ceil(Math.max(0.01, Math.min(1, (x - r.left) / r.width)) * 10);
  }
  document.addEventListener('pointerdown', function (e) {
    const el = e.target.closest('.voto-input');
    if (!el || !e.target.closest('.stelle')) return;
    e.preventDefault();
    try { el.focus({ preventScroll: true }); } catch (er) { el.focus(); }
    aggiornaVoto(el, votoDaPunto(el, e.clientX));
    function muovi(ev) { aggiornaVoto(el, votoDaPunto(el, ev.clientX)); }
    function su() { document.removeEventListener('pointermove', muovi); document.removeEventListener('pointerup', su); document.removeEventListener('pointercancel', su); }
    document.addEventListener('pointermove', muovi);
    document.addEventListener('pointerup', su);
    document.addEventListener('pointercancel', su);
  });
  document.addEventListener('keydown', function (e) {
    const el = e.target.closest && e.target.closest('.voto-input');
    if (!el) return;
    const v = Number(el.dataset.voto) || 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); aggiornaVoto(el, v + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); aggiornaVoto(el, v - 1); }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); aggiornaVoto(el, e.key === '0' ? 10 : Number(e.key)); }
  });

  /* ---------- varie ---------- */
  A.caricamento = (testo) => '<div class="caricamento"><span class="rotella" aria-hidden="true"></span>' + A.esc(testo || 'Un attimo…') + '</div>';
  A.vuoto = (icona, titolo, testo, bottoni) =>
    '<div class="vuoto"><div class="vuoto-icona" aria-hidden="true">' + A.icona(icona) + '</div><h2>' + A.esc(titolo) + '</h2>' +
    (testo ? '<p>' + A.esc(testo) + '</p>' : '') + (bottoni || '') + '</div>';
  A.testoLungo = (s) => A.esc(s).replace(/\n/g, '<br>');
  A.ritarda = function (f, ms) { let t = null; return function () { const a = arguments; clearTimeout(t); t = setTimeout(() => f.apply(null, a), ms); }; };
  A.attendi = (ms) => new Promise((ok) => setTimeout(ok, ms));
  A.crescita = function (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'; };
})();
