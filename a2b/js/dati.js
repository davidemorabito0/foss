/* Hey U! · collegamento ai dati
 * Un solo modo di parlare con i dati per tutta l'app:
 *  - modalità prova: il motore nel browser (js/motore-prova.js) con la gente inventata;
 *  - modalità vera: Supabase (accesso, funzioni del database, foto, notifiche in tempo reale).
 * Qui c'è anche l'«anteprima» dell'amministratore: guarda l'app con gli occhi di un'altra persona, in sola lettura. */
(function () {
  'use strict';
  const A = window.A2B = window.A2B || {};
  const C = window.A2B_CONFIG || {};
  const LIBRERIA = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';

  // funzioni che si possono chiamare «con gli occhi di» un'altra persona (parametro p_come)
  const CON_OCCHI = ['io_profilo', 'cerca_profili', 'conta_profili', 'vedi_profilo', 'commenti_profilo',
    'i_miei_preferiti', 'i_miei_scartati', 'le_mie_chat', 'apri_chat', 'i_miei_bloccati'];
  const SEMPRE_OK = ['elenco_filtri'];
  const MSG_ANTEPRIMA = 'Anteprima: puoi solo guardare, niente viene salvato';

  /* ---------- piccolo sistema di avvisi interni ---------- */
  const ascoltatori = {};
  function emetti(tipo, dato) { (ascoltatori[tipo] || []).slice().forEach(function (f) { try { f(dato); } catch (e) { console.error(e); } }); }
  function ascolta(tipo, f) { (ascoltatori[tipo] = ascoltatori[tipo] || []).push(f); }

  function memoria(tipo) {
    try { const s = window[tipo]; const k = '__a2b_prova__'; s.setItem(k, '1'); s.removeItem(k); return s; } catch (e) { return null; }
  }
  const locale = memoria('localStorage');
  const sessione = memoria('sessionStorage');
  const leggi = (s, k) => { try { return s ? s.getItem(k) : null; } catch (e) { return null; } };
  const scrivi = (s, k, v) => { try { if (s) { if (v == null) s.removeItem(k); else s.setItem(k, v); } } catch (e) { /* pieno o vietato */ } };

  const Dati = {
    modo: C.supabaseUrl && C.supabaseChiave ? 'vero' : 'prova',
    anteprima: null, // { id, nome } quando l'amministratore guarda come un'altra persona
    ascolta: ascolta,
    emetti: emetti
  };
  let utente = null;

  /* ---------- anteprima ---------- */
  Dati.entraAnteprima = function (id, nome) { Dati.anteprima = { id: id, nome: nome || '' }; emetti('anteprima', Dati.anteprima); };
  Dati.esciAnteprima = function () { Dati.anteprima = null; emetti('anteprima', null); };
  Dati.utente = function () { return utente; };
  Dati.chi = function () { return Dati.anteprima ? Dati.anteprima.id : utente; }; // di chi sono gli occhi
  Dati.chiave = function () { return (utente || '-') + '|' + (Dati.anteprima ? Dati.anteprima.id : ''); };

  function preparaParametri(nome, par) {
    par = Object.assign({}, par || {});
    if (Dati.anteprima) {
      if (CON_OCCHI.indexOf(nome) >= 0) par.p_come = Dati.anteprima.id;
      else if (SEMPRE_OK.indexOf(nome) < 0) { const e = new Error(MSG_ANTEPRIMA); e.anteprima = true; throw e; }
    }
    return par;
  }

  /* ---------- foto: riduzione nel browser prima di salvarle ---------- */
  function riduci(file, lato, qualita) {
    return new Promise(function (ok, ko) {
      if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) { ko(new Error('Solo foto (jpg, png o webp): niente video')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const k = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        ok(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Questa immagine non si riesce ad aprire')); };
      img.src = url;
    });
  }

  // l'impronta della password (SHA-256 con il nome come sale): la password in chiaro non si salva mai
  function impronta(nome, password) {
    const testo = 'a2b|' + window.A2BMotore.chiaveNome(nome) + '|' + password;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo)).then(function (b) {
        return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
      });
    }
    let h = 2166136261; // riserva per browser senza crypto.subtle
    for (let i = 0; i < testo.length; i++) { h ^= testo.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return Promise.resolve('f' + h.toString(16));
  }
  function controllaPassword(password) {
    if (typeof password !== 'string' || password.length < 6) return Promise.reject(new Error('La password deve avere almeno 6 caratteri'));
    return null;
  }

  /* =====================================================================
   * MODALITÀ PROVA
   * ===================================================================== */
  function avviaProva() {
    const archivio = locale ? { leggi: (k) => leggi(locale, k), scrivi: (k, v) => { locale.setItem(k, v); } } : null;
    const motore = window.A2BMotore.crea({ archivio: archivio, semina: true });
    const CHI = 'a2b_prova_chi';
    let chiMem = leggi(sessione, CHI);
    if (chiMem && !motore.utenti().some((u) => u.id === chiMem)) chiMem = null;
    utente = chiMem;

    // un'altra scheda del browser ha cambiato i dati: si ricarica e si avvisa l'app (una volta sola per raffica)
    let attesa = null;
    window.addEventListener('storage', function (e) {
      if (e.key !== window.A2BMotore.CHIAVE) return;
      clearTimeout(attesa);
      attesa = setTimeout(function () {
        motore.ricarica();
        if (utente && !motore.utenti().some((u) => u.id === utente)) { utente = null; scrivi(sessione, CHI, null); emetti('utente', null); return; }
        emetti('cambiato');
      }, 120);
    });

    Dati.chiama = function (nome, par) {
      return new Promise(function (ok, ko) {
        try {
          const p = preparaParametri(nome, par);
          ok(motore.chiama(nome, p, utente));
        } catch (e) { ko(e); }
      });
    };
    Dati.prova = {
      persone: function () { return motore.utenti(); },
      entra: function (id) { Dati.anteprima = null; utente = id; scrivi(sessione, CHI, id); emetti('utente', id); },
      nuovo: function () { const id = motore.nuovoUtente(null); Dati.prova.entra(id); return id; },
      passa: function (secondi) { motore.passa(secondi); }, // solo per le prove: il tempo passa
      codiceChat: function (k) { motore.codiceChat(k); }, // solo per le prove: codice per tutte le chat acceso/spento
      ricomincia: function () { motore.ricomincia(); Dati.anteprima = null; utente = null; scrivi(sessione, CHI, null); emetti('utente', null); },
      filtri: function () { // i filtri sono uguali per tutti: servono per scrivere «Maschio», «Femmina»… anche prima di entrare
        const u = motore.utenti().find((x) => x.admin) || motore.utenti()[0];
        return u ? motore.chiama('elenco_filtri', {}, u.id) : [];
      },
      salvaSuDisco: !!locale
    };
    Dati.esci = function () { Dati.anteprima = null; utente = null; scrivi(sessione, CHI, null); emetti('utente', null); return Promise.resolve(); };
    Dati.accedi = function (nome, password) {
      return impronta(nome, password).then(function (h) { Dati.prova.entra(motore.accedi(nome, h)); });
    };
    Dati.registrati = function (nome, password, ruolo) {
      return controllaPassword(password) || impronta(nome, password).then(function (h) { Dati.prova.entra(motore.registra(nome, h, ruolo)); return {}; });
    };
    Dati.nomeArte = function () { const u = motore.utenti().find((x) => x.id === utente); return (u && u.nome_arte) || null; };
    Dati.ruoloIscrizione = function () { const u = motore.utenti().find((x) => x.id === utente); return (u && u.ruolo_iscrizione) || null; };
    Dati.preparaFoto = function (file, tipo) {
      return riduci(file, 720, 0.74).then(function (c) {
        let q = 0.74, s = c.toDataURL('image/jpeg', q);
        while (s.length > 260000 && q > 0.4) { q -= 0.1; s = c.toDataURL('image/jpeg', q); }
        return (tipo === 'arte' ? 'arte-' : '') + s;
      });
    };
    Dati.togliFoto = function () { return Promise.resolve(); };
    return Promise.resolve();
  }

  /* =====================================================================
   * MODALITÀ VERA (Supabase)
   * ===================================================================== */
  let sb = null, canale = null, giro = null, nomeArteVero = null, ruoloVero = null;

  function caricaLibreria() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (ok, ko) {
      const s = document.createElement('script');
      s.src = LIBRERIA; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = ok;
      s.onerror = function () { ko(new Error('Non riesco a collegarmi: controlla la connessione e ricarica la pagina')); };
      document.head.appendChild(s);
    });
  }
  function messaggio(err) {
    const m = (err && (err.message || err.error_description || err.msg)) || 'Qualcosa è andato storto';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Connessione assente: riprova tra poco';
    if (/Invalid login credentials/i.test(m)) return 'Nome d’arte o password sbagliati';
    if (/Email not confirmed/i.test(m)) return 'Account non attivo: scrivi all’amministrazione';
    if (/Database error saving new user|Troppe iscrizioni/i.test(m)) return 'Troppe iscrizioni in questo momento: riprova tra due minuti';
    if (/User already registered/i.test(m)) return 'Questo nome d’arte è già preso: scegline un altro';
    if (/Password should be at least/i.test(m)) return 'La password deve avere almeno 6 caratteri';
    if (/rate limit|too many/i.test(m)) return 'Troppi tentativi: aspetta qualche minuto';
    if (/JWT expired|invalid JWT/i.test(m)) return 'Sessione scaduta: accedi di nuovo';
    return m;
  }
  const errore = (err) => { const e = new Error(messaggio(err)); e.originale = err; return e; };

  function collegaAvvisi() {
    if (canale) { sb.removeChannel(canale); canale = null; }
    if (!utente) return;
    canale = sb.channel('avvisi-' + utente)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'avvisi', filter: 'utente=eq.' + utente },
        function (p) { emetti('avviso', p.new); })
      .subscribe();
  }

  function avviaVero() {
    return caricaLibreria().then(function () {
      sb = window.supabase.createClient(C.supabaseUrl, C.supabaseChiave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sb.auth.onAuthStateChange(function (evento, sessione) {
        // come consiglia Supabase: dentro questo avviso non si chiamano altre sue funzioni,
        // si rimanda di un attimo (altrimenti l'accesso può restare bloccato)
        setTimeout(function () {
          const nuovo = sessione && sessione.user ? sessione.user.id : null;
          nomeArteVero = sessione && sessione.user && sessione.user.user_metadata ? sessione.user.user_metadata.nome_arte || null : null;
          ruoloVero = sessione && sessione.user && sessione.user.user_metadata ? sessione.user.user_metadata.ruolo || null : null;
          if (evento === 'PASSWORD_RECOVERY') emetti('nuova-password');
          if (nuovo !== utente) { utente = nuovo; Dati.anteprima = null; collegaAvvisi(); emetti('utente', utente); }
        }, 0);
      });
      return sb.auth.getSession();
    }).then(function (r) {
      utente = r.data && r.data.session ? r.data.session.user.id : null;
      const um = r.data && r.data.session && r.data.session.user.user_metadata;
      nomeArteVero = (um && um.nome_arte) || null;
      ruoloVero = (um && um.ruolo) || null;
      collegaAvvisi();
      // riserva: se il tempo reale non arriva, ogni 20 secondi si controlla lo stesso
      clearInterval(giro);
      giro = setInterval(function () { if (utente && document.visibilityState === 'visible') emetti('controllo'); }, 20000);
      Dati.chiama = function (nome, par) {
        let p;
        try { p = preparaParametri(nome, par); } catch (e) { return Promise.reject(e); }
        return sb.rpc(nome, p).then(function (r) {
          if (r.error) throw errore(r.error);
          return r.data === undefined ? null : r.data;
        }, function (e) { throw errore(e); });
      };
      // niente email: il nome d'arte diventa un indirizzo interno che non riceve posta (dominio .invalid).
      // Su Supabase va spenta la conferma via email (Authentication › Sign In / Providers › Email › Confirm email).
      const indirizzo = (nome) => window.A2BMotore.chiaveNome(nome) + '@nomi.a2b.invalid';
      Dati.accedi = function (nome, password) {
        if (!window.A2BMotore.chiaveNome(nome)) return Promise.reject(new Error('Nome d’arte o password sbagliati'));
        return sb.auth.signInWithPassword({ email: indirizzo(nome), password: password }).then(function (r) { if (r.error) throw errore(r.error); });
      };
      Dati.registrati = function (nome, password, ruolo) {
        if (ruolo !== 'a' && ruolo !== 'b') return Promise.reject(new Error('Scegli se sei una A o una B'));
        const n = String(nome || '').trim().replace(/\s+/g, ' ');
        if (Array.from(n).length < 2 || Array.from(n).length > 40 || !window.A2BMotore.chiaveNome(n)) {
          return Promise.reject(new Error('Il nome d’arte deve avere da 2 a 40 caratteri, con almeno una lettera o un numero'));
        }
        return controllaPassword(password) || sb.auth.signUp({ email: indirizzo(n), password: password,
          options: { data: { nome_arte: n, ruolo: ruolo, termini_accettati: new Date().toISOString(), versione_termini: '2026-12-11' } } }).then(function (r) {
          if (r.error) throw errore(r.error);
          if (!r.data.session) throw new Error('Iscrizione non completata: sul server va spenta la conferma via email');
          return {};
        });
      };
      Dati.nomeArte = function () { return nomeArteVero; };
      Dati.ruoloIscrizione = function () { return ruoloVero; };
      Dati.nuovaPassword = function (password) {
        return sb.auth.updateUser({ password: password }).then(function (r) { if (r.error) throw errore(r.error); });
      };
      Dati.esci = function () { Dati.anteprima = null; return sb.auth.signOut().then(function () { utente = null; emetti('utente', null); }); };
      Dati.preparaFoto = function (file, tipo) {
        if (!utente) return Promise.reject(new Error('Devi accedere per continuare'));
        return riduci(file, 1280, 0.82).then(function (c) {
          return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.82); });
        }).then(function (blob) {
          const nome = utente + '/' + (tipo === 'arte' ? 'arte-' : 'scatto-') + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.floor(Math.random() * 1e6)) + '.jpg';
          return sb.storage.from('foto').upload(nome, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
            .then(function (r) { if (r.error) throw errore(r.error); return nome; });
        });
      };
      Dati.togliFoto = function (rif) {
        const mie = (rif || []).filter((x) => typeof x === 'string' && x.indexOf(utente + '/') === 0);
        if (!mie.length) return Promise.resolve();
        return sb.storage.from('foto').remove(mie).then(function () {}, function () {});
      };
    });
  }

  /* ---------- in comune ---------- */
  Dati.urlFoto = function (rif) {
    if (!rif) return '';
    if (rif.indexOf('arte-') === 0) rif = rif.slice(5); // la foto d'arte nella prova
    if (rif.indexOf('gen:') === 0) return A.FotoFinte ? A.FotoFinte.url(rif) : '';
    if (rif.indexOf('data:') === 0) return rif;
    return C.supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/foto/' + rif.split('/').map(encodeURIComponent).join('/');
  };
  Dati.avvia = function () { return Dati.modo === 'vero' ? avviaVero() : avviaProva(); };

  A.Dati = Dati;
})();
