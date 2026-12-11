/* Hey U! · il tuo profilo: scheda (con la valutazione «mistero»), modifica e primo ingresso, preferiti,
 * persone bloccate e scartate, uscita. Nella prova: cambia persona e ricomincia. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;

  /* =====================================================================
   * MODIFICA / BENVENUTO
   * ===================================================================== */
  let M = null; // stato del modulo

  function annoMax() { return new Date().getFullYear() - 18; }
  // foto: una sola «foto d'arte» caricata come allegato; le altre si scattano con la fotocamera (autentiche). Solo foto, niente video.
  function fotoGriglia() {
    let html = M.foto.map(function (f, i) {
      const arte = A.fotoArte(f);
      return '<div class="foto-casella piena">' +
        '<img src="' + A.esc(A.foto(f)) + '" alt="' + (arte ? 'Foto d’arte' : 'Foto scattata') + ', ' + (i + 1) + ' di ' + M.foto.length + '">' +
        '<span class="foto-tipo' + (arte ? ' arte' : '') + '">' + (arte ? 'Arte' : A.icona('foto') + '<span class="nascosto">Scattata con il telefono</span>') + '</span>' +
        (i === 0 ? '<span class="foto-prima">Principale</span>' : '<button type="button" class="foto-btn sx" data-a="foto-prima" data-i="' + i + '" aria-label="Metti come foto principale">' + A.icona('su') + '</button>') +
        '<button type="button" class="foto-btn dx" data-a="foto-togli" data-i="' + i + '" aria-label="Togli questa foto">' + A.icona('chiudi') + '</button></div>';
    }).join('');
    if (M.caricando) html += '<div class="foto-casella"><span class="rotella"></span></div>';
    return html || '<p class="foto-vuota tenue">Ancora nessuna foto.</p>';
  }
  function fotoComandi() {
    const pieno = M.foto.length >= 6 || M.caricando, arte = M.foto.some(A.fotoArte);
    return '<button type="button" class="bottone secondario piccolo" data-a="foto-scatta"' + (pieno ? ' disabled' : '') + '>' + A.icona('foto') + 'Scatta una foto</button>' +
      (arte ? '<span class="nota-breve">Foto d’arte già messa</span>' :
        '<label class="bottone secondario piccolo' + (pieno ? ' spento' : '') + '">' + A.icona('immagine') + 'Carica la foto d’arte' +
        '<input type="file" accept="image/jpeg,image/png,image/webp" id="scegli-arte" class="nascosto"' + (pieno ? ' disabled' : '') + '></label>') +
      (D.modo === 'prova' ? '<button type="button" class="bottone testo piccolo" data-a="foto-prova"' + (pieno ? ' disabled' : '') + '>' + A.icona('dado') + 'Scatto di prova</button>' : '');
  }
  function disegnaModulo() {
    const io = app.io || {};
    const benvenuto = !io.completo;
    const fisso = !!(D.nomeArte && D.nomeArte());
    const filtri = A.inOrdine(A.filtri).filter((f) => f.valori.length);
    app.vista().innerHTML =
      '<div class="pagina modifica">' +
      '<header class="testata">' + (benvenuto ? '' : '<a class="tondo" href="#profilo" aria-label="Torna al profilo">' + A.icona('indietro') + '</a>') +
      '<div><span class="occhiello">' + (benvenuto ? 'Primo passo' : 'Il tuo profilo') + '</span><h1>' + (benvenuto ? 'Crea il tuo profilo' : 'Modifica profilo') + '</h1></div></header>' +
      (benvenuto ? '<p class="tenue intro">Bastano pochi dati. Gli altri vedranno nome d’arte, età, foto e descrizione. La tua valutazione la vedranno solo loro: tu no.</p>' : '') +
      A.avvisoAnonimo() +
      '<form class="modulo" id="modulo-profilo" novalidate>' +
      '<div class="due-colonne">' +
      '<label class="campo"><span>Nome d’arte</span><input name="nome" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" required placeholder="Es. Lupo Blu, Stella23" aria-describedby="nota-nome" value="' + A.esc(M.nome) + '"' + (fisso ? ' readonly' : '') + '>' +
      '<small class="nota" id="nota-nome">' + (fisso ? 'È anche il nome con cui entri: non si cambia.' : 'Un soprannome inventato: mai il tuo nome vero.') + '</small></label>' +
      '<label class="campo"><span>Anno di nascita</span><input name="anno" type="number" inputmode="numeric" required min="1900" max="' + annoMax() + '" placeholder="Es. ' + (annoMax() - 7) + '" aria-describedby="nota-anno" value="' + A.esc(M.anno == null ? '' : String(M.anno)) + '">' +
      '<small class="nota" id="nota-anno">Solo l’anno: su Hey U! sono tutti maggiorenni.</small></label>' +
      '</div>' +
      (io.ruolo ? '<p class="ruolo-fisso">' + A.icona(io.ruolo === 'b' ? 'stella' : 'scopri') + '<span>' + A.motto(io.ruolo) + '</span></p>' : A.sceltaRuolo(M.ruolo)) +
      ((io.ruolo || M.ruolo) === 'b' ? '<p class="consiglio-b">' + A.icona('stella') + '<span><b>Fatti trovare:</b> compila tutte le caratteristiche qui sotto. Ogni voce che metti è un filtro in più con cui ti trovano.</span></p>' : '') +
      filtri.map(function (f) {
        return '<fieldset class="gruppo-filtro"><legend>' + A.esc(f.domanda || f.nome) + (f.obbligatorio ? ' <small class="obbligo">obbligatorio</small>' : '') +
          (f.tipo === 'multiplo' ? ' <small class="tenue">· puoi sceglierne più di uno</small>' : '') + '</legend><div class="tessere' + (f.valori.some((v) => v.descrizione) ? '' : ' compatte') + '">' +
          f.valori.map(function (v) {
            const on = M.valori.indexOf(v.id) >= 0;
            return '<button type="button" class="tessera' + (on ? ' attiva' : '') + '" aria-pressed="' + on + '" data-a="profilo-voce" data-filtro="' + f.id + '" data-id="' + v.id + '">' +
              '<b>' + A.esc(v.nome) + '</b>' + (v.descrizione ? '<small>' + A.esc(v.descrizione) + '</small>' : '') + '<span class="tessera-spunta">' + A.icona('spunta') + '</span></button>';
          }).join('') + '</div></fieldset>';
      }).join('') +
      '<fieldset class="gruppo-filtro"><legend>Foto <small class="tenue">· solo foto, fino a 6</small></legend>' +
      '<p class="nota spiega-foto">Una sola <b>foto d’arte</b> si può caricare dal telefono o dal computer. Tutte le altre si <b>scattano qui</b> con la fotocamera: così sono vere.</p>' +
      '<div class="foto-griglia" id="foto-griglia">' + fotoGriglia() + '</div>' +
      '<div class="foto-comandi" id="foto-comandi">' + fotoComandi() + '</div>' +
      '</fieldset>' +
      '<label class="campo"><span>Descrizione <small class="tenue" id="conta-descr">' + Array.from(M.descrizione).length + '/1000</small></span>' +
      '<textarea name="descrizione" rows="5" maxlength="1000" placeholder="Racconta qualcosa di te, senza dati personali (niente numeri, indirizzi, social)">' + A.esc(M.descrizione) + '</textarea></label>' +
      (benvenuto ? '' : '<div class="riquadro riga-interruttore"><div><b>Visibile in Scopri</b><p class="nota">Se lo spegni nessuno ti trova nelle ricerche. Le chat restano.</p></div>' +
        '<button type="button" class="interruttore" role="switch" aria-checked="' + M.visibile + '" data-a="modulo-visibile" aria-label="Visibile in Scopri"><i></i></button></div>') +
      '<div class="piede-modulo"><button type="submit" class="bottone primario largo grande">' + (benvenuto ? 'Entra in Hey U!' : 'Salva') + '</button>' +
      (benvenuto && app.admin ? '<a class="bottone testo" href="#admin">Più tardi: vai al pannello admin</a>' : '') +
      (benvenuto && D.modo === 'prova' ? '<button type="button" class="bottone testo" data-a="prova-cambia">Entra come un’altra persona</button>' : '') +
      '</div></form></div>';
    const f = document.getElementById('modulo-profilo');
    f.addEventListener('submit', salvaProfilo);
    f.addEventListener('input', function (e) {
      if (e.target.name === 'nome') M.nome = e.target.value;
      if (e.target.name === 'anno') M.anno = e.target.value;
      if (e.target.name === 'ruolo') M.ruolo = e.target.value;
      if (e.target.name === 'descrizione') { M.descrizione = e.target.value; document.getElementById('conta-descr').textContent = Array.from(M.descrizione).length + '/1000'; }
    });
    f.addEventListener('change', function (e) {
      if (e.target.id === 'scegli-arte') { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) aggiungiFoto(file, 'arte'); }
    });
  }
  function ridisegnaFoto() {
    const g = document.getElementById('foto-griglia'), c = document.getElementById('foto-comandi');
    if (g) g.innerHTML = fotoGriglia();
    if (c) c.innerHTML = fotoComandi();
  }
  function aggiungiFoto(file, tipo) {
    if (!file) return;
    if (M.foto.length >= 6) { A.avviso('Puoi mettere al massimo 6 foto', 'errore'); return; }
    if (tipo === 'arte' && M.foto.some(A.fotoArte)) { A.avviso('Hai già la foto d’arte: le altre vanno scattate con il telefono', 'errore'); return; }
    M.caricando = true; ridisegnaFoto();
    D.preparaFoto(file, tipo).then(function (rif) {
      if (M.foto.length < 6 && !(tipo === 'arte' && M.foto.some(A.fotoArte))) M.foto.push(rif);
    }).catch(A.errore).then(function () { M.caricando = false; ridisegnaFoto(); });
  }
  app.azioni['foto-scatta'] = function () {
    if (M.foto.length >= 6) { A.avviso('Puoi mettere al massimo 6 foto', 'errore'); return; }
    A.Fotocamera.scatta().then(function (blob) { if (blob && M) aggiungiFoto(blob, 'scatto'); });
  };
  app.azioni['foto-togli'] = function (b) { M.foto.splice(Number(b.dataset.i), 1); ridisegnaFoto(); };
  app.azioni['foto-prima'] = function (b) { const i = Number(b.dataset.i); const f = M.foto.splice(i, 1)[0]; M.foto.unshift(f); ridisegnaFoto(); };
  app.azioni['foto-prova'] = function () {
    if (M.foto.length >= 6) { A.avviso('Puoi mettere al massimo 6 foto', 'errore'); return; }
    const tipi = A.FotoFinte.tipi.filter((t) => t !== 'ritratto');
    const tipo = M.foto.some((f) => f.indexOf('gen:ritratto') === 0) ? tipi[Math.floor(Math.random() * tipi.length)] : 'ritratto';
    M.foto.push('gen:' + tipo + ':' + (1 + Math.floor(Math.random() * 99999)));
    ridisegnaFoto();
  };
  app.azioni['profilo-voce'] = function (b) {
    const id = Number(b.dataset.id), fid = Number(b.dataset.filtro);
    const f = A.filtri.find((x) => x.id === fid);
    const on = M.valori.indexOf(id) >= 0;
    if (f && f.tipo === 'singolo') {
      const fratelli = f.valori.map((v) => v.id);
      M.valori = M.valori.filter((x) => fratelli.indexOf(x) < 0);
      if (!on || f.obbligatorio) M.valori.push(id); // se è obbligatorio non si può lasciare vuoto
    } else if (on) M.valori = M.valori.filter((x) => x !== id); else M.valori.push(id);
    A.$$('[data-a="profilo-voce"][data-filtro="' + fid + '"]').forEach(function (t) {
      const s = M.valori.indexOf(Number(t.dataset.id)) >= 0;
      t.classList.toggle('attiva', s); t.setAttribute('aria-pressed', String(s));
    });
  };
  app.azioni['modulo-visibile'] = function (b) { M.visibile = !M.visibile; b.setAttribute('aria-checked', String(M.visibile)); };
  app.azioni['prova-cambia'] = function () { D.esci(); };

  function salvaProfilo(e) {
    e.preventDefault();
    const f = e.target;
    if (M.caricando) { A.avviso('Aspetta che le foto finiscano di caricarsi'); return; }
    if (!M.nome.trim()) { A.avviso('Scrivi il tuo nome d’arte', 'errore'); f.nome.focus(); return; }
    if (!M.ruolo) { A.avviso('Scegli se sei una A (cerchi) o una B (ti fai trovare)', 'errore'); return; }
    if (!/^\d{4}$/.test(String(M.anno || ''))) { A.avviso('Scrivi il tuo anno di nascita', 'errore'); f.anno.focus(); return; }
    if (Number(M.anno) > annoMax()) { A.avviso('Devi avere almeno 18 anni', 'errore'); f.anno.focus(); return; }
    const prima = (app.io && app.io.foto) || [];
    const b = A.$('[type=submit]', f);
    const benvenuto = !(app.io && app.io.completo);
    app.esegui(b, function () {
      return D.chiama('salva_profilo', {
        p_nome: M.nome, p_anno: Number(M.anno), p_descrizione: M.descrizione, p_foto: M.foto,
        p_valori: M.valori.slice().sort((x, y) => x - y), p_visibile: M.visibile, p_ruolo: M.ruolo || null
      });
    }).then(function (io) {
      if (io === app.ERRORE) return;
      D.togliFoto(prima.filter((x) => io.foto.indexOf(x) < 0));
      app.io = io; app.me = io; app.admin = !!io.admin;
      if (io.lingua !== A.lingua()) D.chiama('imposta_lingua', { p_lingua: A.lingua() }).then(function (l) { if (app.io) app.io.lingua = l; }, function () {});
      M = null;
      A.avviso(benvenuto ? 'Profilo creato: ti diamo il benvenuto!' : 'Profilo salvato');
      app.vai(benvenuto ? 'scopri' : 'profilo');
    });
  }

  app.schermate.modifica = function () {
    const io = app.io || {};
    if (!M || M.id !== io.id) {
      M = { id: io.id, ruolo: io.ruolo || (D.ruoloIscrizione && D.ruoloIscrizione()) || null, nome: io.nome || (D.nomeArte && D.nomeArte()) || '', anno: io.anno == null ? '' : io.anno, descrizione: io.descrizione || '', foto: (io.foto || []).slice(),
        valori: (io.valori || []).filter((v) => A.voce[v]), visibile: io.visibile !== false, caricando: false };
    }
    disegnaModulo();
  };
  app.schermate.modifica.azzera = function () { M = null; };

  /* =====================================================================
   * IL MIO PROFILO
   * ===================================================================== */
  let liste = { bloccati: null, scartati: null };

  function elencoPersone(el, tipo) {
    if (el == null) return A.caricamento();
    if (!el.length) return '<p class="tenue">' + (tipo === 'bloccati' ? 'Nessuna persona bloccata.' : 'Nessuna persona scartata.') + '</p>';
    return '<ul class="elenco-persone">' + el.map(function (p) {
      return '<li>' + '<a class="chi" href="#persona-' + p.id + '">' + A.avatar(p) + '<span><b>' + A.esc(p.nome) + (p.eta != null ? ', ' + p.eta : '') + '</b>' +
        '<small>' + (tipo === 'bloccati' ? 'Blocco: ' + A.tempoFa(p.bloccato_il) : 'Hai detto no: ' + A.tempoFa(p.scelto_il)) + '</small></span></a>' +
        '<button type="button" class="bottone piccolo secondario" data-a="' + (tipo === 'bloccati' ? 'profilo-sblocca' : 'profilo-riprendi') + '" data-id="' + p.id + '" data-nome="' + A.esc(p.nome) + '">' +
          (tipo === 'bloccati' ? 'Sblocca' : 'Rimetti in Scopri') + '</button></li>';
    }).join('') + '</ul>';
  }

  function disegnaProfilo() {
    const io = app.io;
    const ant = D.anteprima;
    let html = '<div class="pagina profilo">' +
      '<header class="testata"><div><span class="occhiello">Il tuo profilo</span><h1>' + A.esc(io.nome || (app.admin ? 'Amministratore' : 'Profilo')) + '</h1></div></header>';
    if (!io.completo) {
      html += A.vuoto('profilo', ant ? 'Profilo non completato' : 'Non hai ancora un profilo pubblico',
        ant ? 'Questa persona non ha completato il profilo: non compare nelle ricerche.' : 'Il tuo account è da amministratore. Se vuoi usare Hey U! anche come persona, crea il tuo profilo.',
        ant ? '' : '<div class="fila centro"><a class="bottone primario" href="#modifica">Crea il profilo</a><a class="bottone secondario" href="#admin">Pannello admin</a></div>');
    } else {
      html += '<div class="io-scheda">' +
        '<div class="io-foto">' + (io.foto.length ? '<img src="' + A.esc(A.foto(io.foto[0])) + '" alt="La tua foto principale">' : A.avatar(io, 'grande')) + '</div>' +
        '<div class="io-testo"><h2>' + A.esc(io.nome) + ' <span class="eta">' + (io.eta == null ? '' : io.eta) + '</span></h2>' +
        (io.ruolo ? '<p class="io-ruolo">' + A.icona(io.ruolo === 'b' ? 'stella' : 'scopri') + '<span>' + A.motto(io.ruolo) + '</span></p>' : '') +
        '<div class="etichette">' + A.etichette(io.valori, '', 2) + (io.visibile ? '' : '<span class="etichetta pausa">In pausa</span>') + '</div>' +
        (io.descrizione ? '<p class="descrizione corta" translate="no">' + A.esc(io.descrizione) + '</p>' : '<p class="tenue">Nessuna descrizione.</p>') + '</div></div>' +
        '<section class="riquadro mistero piccolo">' +
        '<div class="mistero-segno" aria-hidden="true">?</div>' +
        '<div><h2>La tua valutazione è un mistero</h2>' +
        '<p>Voti e commenti ricevuti li vedono solo gli altri. Nessuno può vedere i propri.</p></div></section>' +
        '<div class="griglia-bottoni">' +
        '<a class="bottone secondario" href="#modifica">' + A.icona('matita') + 'Modifica</a>' +
        '<a class="bottone secondario" href="#persona-' + io.id + '">' + A.icona('occhio') + 'Come ti vedono</a>' +
        (io.ruolo === 'b' ? '<a class="bottone secondario" href="#vetrina">' + A.icona('stella') + 'La tua vetrina</a>' : '<a class="bottone secondario" href="#preferiti">' + A.icona('cuore') + 'Preferiti</a>') +
        '</div>' +
        '<div id="comunicazioni"></div>' +
        '<div class="riquadro lingua-profilo"><b>Lingua dell’app</b>' + A.sceltaLingua() + '</div>' +
        '<div class="riquadro riga-interruttore"><div><b>Visibile in Scopri</b><p class="nota">Se lo spegni nessuno ti trova nelle ricerche. Le chat restano.</p></div>' +
          '<button type="button" class="interruttore" role="switch" aria-checked="' + io.visibile + '" data-a="profilo-visibile" aria-label="Visibile in Scopri"><i></i></button></div>' +
        '<section class="riquadro"><h2>Persone bloccate</h2><p class="nota">Non sanno di essere bloccate.</p><div id="lista-bloccati">' + elencoPersone(liste.bloccati, 'bloccati') + '</div></section>' +
        (io.ruolo === 'b' ? '' : '<section class="riquadro"><h2>Persone a cui hai detto no</h2><p class="nota">Non le vedi più in Scopri. Puoi rimetterle.</p><div id="lista-scartati">' + elencoPersone(liste.scartati, 'scartati') + '</div></section>');
    }
    if (!ant) {
      if (D.modo === 'prova') {
        html += '<section class="riquadro prova-box"><span class="occhiello">Modalità prova</span>' +
          '<p>Stai usando Hey U! come <b>' + A.esc(io.nome || 'Amministratore') + '</b>. Cambia persona per vedere l’app con altri occhi: per esempio entra come chi ti ha scritto e guarda le sue chat.</p>' +
          '<div class="fila"><button type="button" class="bottone primario" data-a="esci">' + A.icona('scambia') + 'Cambia persona</button>' +
          '<button type="button" class="bottone testo" data-a="prova-ricomincia">' + A.icona('ricomincia') + 'Ricomincia da capo</button></div></section>';
      } else {
        html += '<section class="riquadro"><h2>Account</h2><div class="fila">' +
          '<button type="button" class="bottone secondario" data-a="esci">' + A.icona('esci') + 'Esci</button>' +
          '<button type="button" class="bottone testo pericolo" data-a="elimina-account">Elimina l’account</button></div>' + A.linkLegali() + '</section>';
      }
      html += '<p class="nota centro versione">Hey U! ' + A.esc((window.A2B_CONFIG || {}).versione || '') + '</p>';
    }
    html += '</div>';
    app.vista().innerHTML = html;
  }

  function caricaListe(giro) {
    const chiave = D.chiave();
    if (!D.anteprima) {
      D.chiama('le_mie_comunicazioni').then(function (k) { const el = document.getElementById('comunicazioni'); if (el && chiave === D.chiave()) el.innerHTML = A.htmlComunicazioni(k); }, function () {});
    }
    return Promise.all([D.chiama('i_miei_bloccati'), D.chiama('i_miei_scartati')]).then(function (r) {
      if (chiave !== D.chiave()) return;
      liste = { bloccati: r[0], scartati: r[1] };
      if (giro !== undefined && giro !== app.giro) return;
      const b = document.getElementById('lista-bloccati'), s = document.getElementById('lista-scartati');
      if (b) b.innerHTML = elencoPersone(liste.bloccati, 'bloccati');
      if (s) s.innerHTML = elencoPersone(liste.scartati, 'scartati');
    }, function () {});
  }

  app.azioni['profilo-visibile'] = function (b) {
    const io = app.io, nuovo = !io.visibile;
    app.esegui(b, function () {
      return D.chiama('salva_profilo', { p_nome: io.nome, p_anno: io.anno, p_descrizione: io.descrizione, p_foto: io.foto, p_valori: io.valori, p_visibile: nuovo });
    }).then(function (r) {
      if (r === app.ERRORE) return;
      app.io = r; app.me = r;
      A.avviso(nuovo ? 'Sei di nuovo visibile in Scopri' : 'Profilo in pausa: nessuno ti trova nelle ricerche');
      disegnaProfilo(); caricaListe();
    });
  };
  app.azioni['profilo-sblocca'] = function (b) {
    app.esegui(b, function () { return D.chiama('sblocca', { p_id: b.dataset.id }); }).then(function (r) {
      if (r === app.ERRORE) return;
      A.avviso('Blocco tolto: ' + b.dataset.nome + ' torna visibile');
      app.aggiornaBadge();
      caricaListe();
    });
  };
  app.azioni['profilo-riprendi'] = function (b) {
    app.esegui(b, function () { return D.chiama('annulla_scelta', { p_id: b.dataset.id }); }).then(function (r) {
      if (r === app.ERRORE) return;
      if (app.schermate.scopri.azzera) app.schermate.scopri.azzera();
      A.avviso(b.dataset.nome + ' tornerà in Scopri');
      caricaListe();
    });
  };
  app.azioni['elimina-account'] = function (b) {
    A.conferma({
      icona: 'cestino', titolo: 'Eliminare l’account?',
      testo: 'Spariscono per sempre profilo, foto, chat, voti dati e ricevuti. Non si può tornare indietro.',
      html: '<label class="campo"><span>Per confermare scrivi ELIMINA</span><input id="conferma-elimina" autocomplete="off"></label>',
      si: 'Elimina per sempre', pericolo: true,
      valore: (f) => A.$('#conferma-elimina', f).value.trim().toUpperCase() === 'ELIMINA'
    }).then(function (ok) {
      if (!ok) { return; }
      const foto = (app.me && app.me.foto) || [];
      app.esegui(b, function () { return D.togliFoto(foto).then(function () { return D.chiama('elimina_account'); }); }).then(function (r) {
        if (r === app.ERRORE) return;
        A.avviso('Account eliminato');
        D.esci();
      });
    });
  };

  app.schermate.profilo = function (r, giro) {
    liste = { bloccati: null, scartati: null };
    // il profilo si rilegge ogni volta (nella prova può essere cambiato da un'altra scheda)
    return app.aggiornaIo().then(function () {
      if (giro !== app.giro) return;
      disegnaProfilo();
      if (app.io.completo) caricaListe(giro);
    });
  };
  app.schermate.profilo.azzera = function () { liste = { bloccati: null, scartati: null }; };

  /* =====================================================================
   * PREFERITI
   * ===================================================================== */
  app.schermate.preferiti = function (r, giro) {
    app.vista().innerHTML = '<div class="pagina preferiti"><header class="testata"><div><span class="occhiello">Preferiti</span><h1>Le persone che ti piacciono</h1></div></header><div id="griglia-preferiti">' + A.caricamento() + '</div></div>';
    return D.chiama('i_miei_preferiti').then(function (el) {
      if (giro !== app.giro) return;
      const g = document.getElementById('griglia-preferiti');
      if (!el.length) {
        g.innerHTML = A.vuoto('cuore', 'Ancora nessun preferito', 'In Scopri trascina una scheda a destra (o premi il cuore) per salvarla qui.', '<a class="bottone primario" href="#scopri">' + A.icona('scopri') + 'Vai a Scopri</a>');
        return;
      }
      g.innerHTML = '<div class="griglia-schede">' + el.map(function (p) {
        const src = p.foto.length ? A.foto(p.foto[0]) : A.FotoFinte.iniziali(p.nome, p.id.charCodeAt(0));
        return '<a class="mini-scheda" href="#persona-' + p.id + '"><img src="' + A.esc(src) + '" alt="" loading="lazy">' +
          '<span class="mini-info"><b>' + A.esc(p.nome) + (p.eta != null ? ', ' + p.eta : '') + '</b>' + A.pastiglia(p.valutazione) + '</span></a>';
      }).join('') + '</div>';
    }, function (e) { if (giro === app.giro) A.errore(e); });
  };
})();
