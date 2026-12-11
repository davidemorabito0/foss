/* Hey U! · motore della modalità prova
 *
 * Fa nel browser, con dati finti, quello che il database fa su Supabase (sql/a2b.sql):
 * stesse funzioni, stessi parametri, stesse risposte, stessi errori.
 * Se cambi una regola qui, cambiala anche nel file SQL (e viceversa): le prove in test/
 * fanno girare lo stesso copione sui due e confrontano ogni singola risposta.
 */
(function (radice) {
  'use strict';

  const CHIAVE = 'a2b_prova_v1';
  const SPAZI = /^[ \t\r\n]+|[ \t\r\n]+$/g;

  function Errore(msg) { const e = new Error(msg); e.a2b = true; return e; }
  // il nome d'arte come chiave d'accesso: minuscole, senza accenti, solo lettere e numeri («Lupo Blu» = «lupo-blu»)
  function chiaveNome(n) {
    return String(n == null ? '' : n).trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  const trim = (s) => (s == null ? '' : String(s)).replace(SPAZI, '');
  const lung = (s) => Array.from(s).length;
  const perOrdine = (x, y) => x.ordine - y.ordine || x.id - y.id;
  const copia = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

  function uuid() {
    if (radice.crypto && radice.crypto.randomUUID) return radice.crypto.randomUUID();
    let s = '';
    for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s.slice(0, 8) + '-' + s.slice(8, 12) + '-4' + s.slice(13, 16) + '-a' + s.slice(17, 20) + '-' + s.slice(20);
  }

  function vuoto() {
    return {
      versione: 8,
      seq: { filtro: 0, valore: 0, valutazione: 0, chat: 0, messaggio: 0, avviso: 0, segnalazione: 0, comunicazione: 0 },
      utenti: [], admin: [], profili: {}, filtri: [], valori: [], pf: [],
      scelte: [], valutazioni: [], blocchi: [], chat: [], messaggi: [], letture: [], avvisi: [],
      contatti: [], richieste: [], uso_filtri: [], codici_chat: [], segnalazioni: [], comunicazioni: [],
      impostazioni: { codice_chat: '0000', limite_iscrizioni: 5 } // codice per tutte le chat (null = spento); iscrizioni ogni 2 minuti
    };
  }

  // i 10 filtri di partenza, con nomi provvisori (come in sql/a2b.sql)
  const FILTRI_BASE = [
    ['Genere', 'Tu sei', 'singolo', true, ['Maschio', 'Femmina', 'Altro']],
    ['Zona', 'In che zona di Milano vivi?', 'singolo', false, ['Centro', 'Navigli e Porta Genova', 'Isola e Garibaldi', 'Città Studi e Lambrate', 'Porta Romana e Corvetto', 'San Siro e De Angeli', 'Bicocca e Niguarda', 'Fuori Milano']],
    ['Altezza', 'Quanto sei alto', 'singolo', false, ['Meno di 160 cm', '160–169 cm', '170–179 cm', '180–189 cm', '190 cm e più']],
    ['Peso', 'Quanto pesi', 'singolo', false, ['Meno di 55 kg', '55–69 kg', '70–84 kg', '85–99 kg', '100 kg e più']],
    ['Occhi', 'Colore degli occhi', 'singolo', false, ['Castani', 'Azzurri', 'Verdi', 'Grigi']],
    ['Capelli', 'Colore dei capelli', 'singolo', false, ['Neri', 'Castani', 'Biondi', 'Rossi', 'Grigi o bianchi', 'Rasati']],
    ['Lingue', 'Che lingue parli', 'multiplo', false, ['Italiano', 'Inglese', 'Spagnolo', 'Francese', 'Tedesco']],
    ['Studi', 'Titolo di studio', 'singolo', false, ['Licenza media', 'Diploma', 'Laurea', 'Dottorato']],
    ['Lavoro', 'Che lavoro fai', 'singolo', false, ['Studente', 'Dipendente', 'Libero professionista', 'Imprenditore', 'In cerca di lavoro']],
    ['Fumo', 'Fumi?', 'singolo', false, ['Non fumo', 'Ogni tanto', 'Fumo']]
  ];
  function filtroBase(db) {
    if (db.filtri.length) return;
    FILTRI_BASE.forEach(function (g, o) {
      const f = { id: ++db.seq.filtro, nome: g[0], domanda: g[1], tipo: g[2], obbligatorio: g[3], ordine: o, attivo: true };
      db.filtri.push(f);
      g[4].forEach(function (x, i) {
        const k = x.split('|');
        db.valori.push({ id: ++db.seq.valore, filtro_id: f.id, nome: k[0], descrizione: k[1] || '', ordine: i, attivo: true });
      });
    });
  }

  function crea(opz) {
    opz = opz || {};
    let ultimo = 0;
    const orologio = opz.ora || function () {
      const t = Math.max(Date.now(), ultimo + 1);
      ultimo = t;
      return new Date(t).toISOString();
    };
    const archivio = opz.archivio || null;
    let db = null;
    let chi = null;   // auth.uid() della chiamata in corso
    let T = null;     // now() della chiamata in corso

    function nuovoDb() {
      const d = vuoto();
      filtroBase(d);
      if (opz.semina && Motore.semina) Motore.semina(d, aiutiSemina());
      return d;
    }
    function carica() {
      if (archivio) {
        try {
          const s = archivio.leggi(CHIAVE);
          if (s) { const d = JSON.parse(s); if (d && d.versione === 8) return d; }
        } catch (e) { /* archivio illeggibile: si riparte */ }
      }
      // niente di salvato: si crea il mondo di prova e lo si salva SUBITO,
      // così le altre schede aperte trovano le stesse persone
      const d = nuovoDb();
      if (archivio) { try { archivio.scrivi(CHIAVE, JSON.stringify(d)); } catch (e) { /* spazio esaurito */ } }
      return d;
    }
    function salva(testo) {
      if (!archivio) return true;
      try { archivio.scrivi(CHIAVE, testo || JSON.stringify(db)); return true; } catch (e) { return false; }
    }
    db = carica();

    /* ---------- piccoli aiuti ---------- */
    const eAdmin = (u) => db.admin.indexOf(u) >= 0;
    const profilo = (id) => (id && Object.prototype.hasOwnProperty.call(db.profili, id) ? db.profili[id] : null);
    const valore = (id) => db.valori.find((v) => v.id === id) || null;
    const filtro = (id) => db.filtri.find((f) => f.id === id) || null;
    const valoreAttivo = (id) => { const v = valore(id); return !!(v && v.attivo && filtro(v.filtro_id) && filtro(v.filtro_id).attivo); };
    const haBloccato = (a, b) => db.blocchi.some((x) => x.autore === a && x.bloccato === b);
    const chatTra = (a, b) => db.chat.find((c) => (c.da === a && c.a === b) || (c.da === b && c.a === a)) || null;
    const altro = (c, viewer) => (c.da === viewer ? c.a : c.da);
    const valoriDi = (p) => db.pf.filter((x) => x[0] === p).map((x) => x[1]).sort((a, b) => a - b);
    const max = (a, b) => (a > b ? a : b);

    // solo l'anno di nascita: l'età è l'anno in corso meno quello di nascita
    function eta(a) { return a == null ? null : new Date().getFullYear() - a; }
    const menoMinuti = (iso, m) => new Date(new Date(iso).getTime() - m * 60000).toISOString();
    const piuSecondi = (iso, n) => new Date(new Date(iso).getTime() + n * 1000).toISOString();
    const uso = (id) => { const k = db.uso_filtri.find((y) => y.valore_id === id); return k ? k.volte : 0; };
    // messaggi: testo, GIF o a tempo (sparisce N secondi dopo che chi lo riceve l'ha aperto)
    const tipoDi = (m) => m.tipo || 'testo';
    const svanito = (m) => tipoDi(m) === 'effimero' && (!!m.svanito || (m.visto_il != null && piuSecondi(m.visto_il, m.secondi) <= T));
    function messaggioJson(m, u) {
      const sv = svanito(m);
      return {
        id: m.id, mio: m.autore === u, tipo: tipoDi(m),
        testo: sv ? null : (tipoDi(m) === 'effimero' && m.autore !== u && m.visto_il == null ? null : m.testo),
        secondi: m.secondi == null ? null : m.secondi, visto: m.visto_il != null, svanito: sv,
        scade_il: tipoDi(m) === 'effimero' && m.visto_il != null ? piuSecondi(m.visto_il, m.secondi) : null, creato_il: m.creato_il
      };
    }
    function pulisciATempo() { db.messaggi.forEach(function (m) { if (tipoDi(m) === 'effimero' && !m.svanito && m.visto_il != null && svanito(m)) m.svanito = true; }); }
    const GIF_OK = /^https:\/\/media\.giphy\.com\/media\/[A-Za-z0-9]{1,40}\/200\.gif$/;
    const GIF_PROVA = /^gen:gif:[a-z]{1,20}$/;
    // il codice delle chat: si tiene solo un'impronta (qui basta una semplice, il database usa sha256)
    function impronta(c, u, k) { let h = 2166136261; const t = 'a2b|' + c + '|' + u + '|' + k; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); }
    const limite = () => { const n = db.impostazioni && db.impostazioni.limite_iscrizioni; return typeof n === 'number' ? n : null; };
    function controllaIscrizioni(adesso) {
      const n = limite();
      const da = new Date(new Date(adesso).getTime() - 120000).toISOString();
      if (n != null && db.utenti.filter((x) => x.created_at > da).length >= n) throw Errore('Troppe iscrizioni in questo momento: riprova tra due minuti');
    }
    const predefinito = () => { const d = db.impostazioni && db.impostazioni.codice_chat; return d && /^[0-9]{4}$/.test(d) ? d : null; };
    function provaCodice(u, c, k) {
      let r = db.codici_chat.find((x) => x.utente === u && x.chat_id === c);
      if (!r) {
        const d = predefinito();
        if (!d) return 'nessuno';
        r = { utente: u, chat_id: c, impronta: impronta(c, u, d), errori: 0, attesa_fino: null, predefinito: true };
        db.codici_chat.push(r);
      }
      if (r.attesa_fino != null && r.attesa_fino > T) return 'attendi';
      if (k == null) return 'serve';
      if (/^[0-9]{4}$/.test(k) && r.impronta === impronta(c, u, k)) { r.errori = 0; r.attesa_fino = null; return 'ok'; }
      if (r.errori + 1 >= 5) { r.errori = 0; r.attesa_fino = new Date(new Date(T).getTime() + 5 * 60000).toISOString(); return 'attendi'; }
      r.errori++;
      return 'sbagliato';
    }
    const protetta = (u, c) => predefinito() != null || db.codici_chat.some((k) => k.utente === u && k.chat_id === c);
    // foto: «arte-» davanti (o «<utente>/arte-…» nell'archivio) = l'unica foto d'arte caricata come allegato;
    // tutte le altre sono scatti fatti con la fotocamera del telefono. Solo immagini, mai video.
    function fotoValida(x, u) {
      if (typeof x !== 'string') return false;
      const y = x.indexOf('arte-') === 0 ? x.slice(5) : x;
      if (/^gen:[a-z]+:\d{1,9}$/.test(y)) return true;
      if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(y)) return true;
      return x.indexOf(u + '/') === 0 && /^(arte|scatto)-[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(x.slice(u.length + 1));
    }
    const fotoArte = (x) => /^arte-|\/arte-/.test(x);
    function arrotonda(s, n) { return Math.floor((20 * s + n) / (2 * n)) / 10; }

    /* ---------- chi sta guardando (interno.io) ---------- */
    function io(p_come) {
      const u = chi;
      if (!u) throw Errore('Devi accedere per continuare');
      if (p_come != null && p_come !== u) {
        if (!eAdmin(u)) throw Errore('Non autorizzato');
        if (!profilo(p_come)) throw Errore('Profilo non trovato');
        return p_come;
      }
      const r = profilo(u);
      if (r && r.sospeso) throw Errore('Il tuo account è sospeso');
      return u;
    }
    function ioCompleto() {
      const u = io(null);
      const r = profilo(u);
      if (!r || !r.completo) throw Errore('Completa prima il tuo profilo');
      return u;
    }
    function soloAdmin() {
      if (!chi || !eAdmin(chi)) throw Errore('Non autorizzato');
      return chi;
    }

    /* ---------- schede e valutazioni ---------- */
    function valutazione(p) {
      let s = 0, n = 0;
      for (const v of db.valutazioni) if (v.destinatario === p) { s += v.voto; n++; }
      return { media: n ? arrotonda(s, n) : null, numero: n };
    }
    function scheda(p, viewer) {
      const r = profilo(p);
      if (!r) return null;
      return {
        id: r.id, nome: r.nome, eta: eta(r.anno), ruolo: r.ruolo, foto: r.foto.slice(), descrizione: r.descrizione,
        valori: valoriDi(r.id), valutazione: r.id === viewer ? null : valutazione(r.id)
      };
    }
    const piuRecenti = (x, y) => (x.aggiornato_il < y.aggiornato_il ? 1 : x.aggiornato_il > y.aggiornato_il ? -1 : y.id - x.id);
    const commentoJson = (w, viewer) => ({ id: w.id, voto: w.voto, commento: w.commento, data: w.aggiornato_il, mio: viewer == null ? null : w.autore === viewer, contatto: w.contatto });
    const coppia = (x, y) => (x < y ? [x, y] : [y, x]);
    const inContatto = (x, y) => { const k = coppia(x, y); return db.contatti.some((c) => c.a === k[0] && c.b === k[1]); };
    function segnaContatto(x, y) { const k = coppia(x, y); if (!inContatto(x, y)) db.contatti.push({ a: k[0], b: k[1], creato_il: T }); }
    function richiesteRimaste(u) {
      const da = menoMinuti(T, 24 * 60);
      return Math.max(10 - db.richieste.filter((r) => r.autore === u && r.creato_il > da).length, 0);
    }
    function riepilogo(p, viewer) {
      const tutte = db.valutazioni.filter((v) => v.destinatario === p);
      const s = tutte.reduce((a, v) => a + v.voto, 0), n = tutte.length;
      const fasce = [0, 0, 0, 0, 0];
      tutte.forEach((v) => { fasce[v.voto >= 9 ? 0 : v.voto >= 7 ? 1 : v.voto >= 5 ? 2 : v.voto >= 3 ? 3 : 4]++; });
      const conTesto = tutte.filter((v) => v.commento !== '').sort(piuRecenti);
      return {
        media: n ? arrotonda(s, n) : null, numero: n, fasce: fasce, commenti: conTesto.length,
        dal_vivo: tutte.filter((v) => v.contatto === 'dal_vivo').length,
        ultimi: conTesto.slice(0, 5).map((w) => commentoJson(w, viewer))
      };
    }
    function chatVista(c, viewer) {
      const bloccata = haBloccato(viewer, altro(c, viewer));
      return {
        id: c.id, direzione: c.da === viewer ? 'inviata' : 'ricevuta', stato: bloccata ? 'bloccata' : c.stato,
        puo_scrivere: bloccata ? false : c.stato === 'attiva' ? true : c.da !== viewer, creata_il: c.creata_il
      };
    }
    function candidati(u, valori) {
      const gruppi = {};
      for (const id of (valori || [])) {
        if (id == null || !valoreAttivo(id)) continue;
        const fid = valore(id).filtro_id;
        (gruppi[fid] = gruppi[fid] || []).push(id);
      }
      const insiemi = Object.keys(gruppi).map((k) => gruppi[k]);
      if (profilo(u) && profilo(u).ruolo === 'b') return []; // le B non cercano
      return Object.keys(db.profili).map((k) => db.profili[k]).filter((p) =>
        p.id !== u && p.completo && p.visibile && !p.sospeso && p.ruolo === 'b' &&
        !db.scelte.some((s) => s.autore === u && s.destinatario === p.id) &&
        !haBloccato(u, p.id) && !chatTra(u, p.id) &&
        insiemi.every((ids) => ids.some((id) => db.pf.some((x) => x[0] === p.id && x[1] === id)))
      ).sort((x, y) => (x.ultimo_accesso < y.ultimo_accesso ? 1 : x.ultimo_accesso > y.ultimo_accesso ? -1 : (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)));
    }
    function avvisa(utente, tipo, chatId) {
      const limite = menoMinuti(T, 2 * 24 * 60);
      db.avvisi = db.avvisi.filter((a) => !(a.utente === utente && a.creato_il < limite));
      db.avvisi.push({ id: ++db.seq.avviso, utente: utente, tipo: tipo, chat_id: chatId, creato_il: T });
    }
    function leggiFino(chatId, utente, quando) {
      const l = db.letture.find((x) => x.chat_id === chatId && x.utente === utente);
      if (l) l.letto_fino = max(l.letto_fino, quando);
      else db.letture.push({ chat_id: chatId, utente: utente, letto_fino: quando });
    }
    function togliChat(id) {
      db.chat = db.chat.filter((c) => c.id !== id);
      db.messaggi = db.messaggi.filter((m) => m.chat_id !== id);
      db.letture = db.letture.filter((l) => l.chat_id !== id);
      db.avvisi = db.avvisi.filter((a) => a.chat_id !== id);
      db.codici_chat = db.codici_chat.filter((k) => k.chat_id !== id);
    }
    function togliProfilo(u) {
      db.chat.filter((c) => c.da === u || c.a === u).forEach((c) => togliChat(c.id));
      db.segnalazioni = db.segnalazioni.filter((x) => x.segnalato !== u);
      db.comunicazioni = db.comunicazioni.filter((x) => x.utente !== u);
      db.segnalazioni.forEach(function (x) { if (x.autore === u) x.autore = null; });
      delete db.profili[u];
      db.pf = db.pf.filter((x) => x[0] !== u);
      db.scelte = db.scelte.filter((s) => s.autore !== u && s.destinatario !== u);
      db.valutazioni = db.valutazioni.filter((v) => v.autore !== u && v.destinatario !== u);
      db.blocchi = db.blocchi.filter((b) => b.autore !== u && b.bloccato !== u);
      db.messaggi = db.messaggi.filter((m) => m.autore !== u);
      db.letture = db.letture.filter((l) => l.utente !== u);
      db.contatti = db.contatti.filter((c) => c.a !== u && c.b !== u);
      db.richieste = db.richieste.filter((r) => r.autore !== u && r.destinatario !== u);
      db.codici_chat = db.codici_chat.filter((k) => k.utente !== u);
    }
    function adminChatRiga(c) {
      const msg = db.messaggi.filter((m) => m.chat_id === c.id);
      const bl = db.blocchi.filter((b) => (b.autore === c.da && b.bloccato === c.a) || (b.autore === c.a && b.bloccato === c.da))
        .sort((x, y) => (x.creato_il < y.creato_il ? -1 : x.creato_il > y.creato_il ? 1 : 0));
      return {
        id: c.id,
        da: { id: c.da, nome: profilo(c.da) ? profilo(c.da).nome : null },
        a: { id: c.a, nome: profilo(c.a) ? profilo(c.a).nome : null },
        stato: c.stato,
        bloccata_da: bl.map((b) => b.autore),
        creata_il: c.creata_il,
        accettata_il: c.accettata_il,
        messaggi: msg.length,
        nascosti: msg.filter((m) => m.nascosto).length,
        ultimo_il: msg.reduce((a, m) => max(a, m.creato_il), '') || c.creata_il
      };
    }
    const bloccoTra = (c) => db.blocchi.some((b) => (b.autore === c.da && b.bloccato === c.a) || (b.autore === c.a && b.bloccato === c.da));
    const limita = (x, def, alto) => Math.min(Math.max(x == null ? def : x, 1), alto);
    const scosta = (x) => Math.max(x == null ? 0 : x, 0);

    /* ---------- le funzioni (stessi nomi del database) ---------- */
    const F = {};

    F.io_profilo = function (p) {
      const u = io(p.p_come);
      const r = profilo(u);
      if (p.p_come == null && r && r.ultimo_accesso < menoMinuti(T, 2)) r.ultimo_accesso = T;
      if (!r) {
        return { id: u, completo: false, admin: eAdmin(u), nome: '', anno: null, ruolo: null, lingua: null, eta: null, descrizione: '', foto: [], valori: [], ricerca: [], visibile: true };
      }
      return {
        id: r.id, completo: r.completo, admin: eAdmin(u), nome: r.nome, anno: r.anno, eta: eta(r.anno), ruolo: r.ruolo, lingua: r.lingua || 'it',
        descrizione: r.descrizione, foto: r.foto.slice(), valori: valoriDi(u), ricerca: r.ricerca.slice(), visibile: r.visibile
      };
    };

    F.elenco_filtri = function () {
      io(null);
      return db.filtri.filter((f) => f.attivo).sort(perOrdine).map((f) => ({
        id: f.id, nome: f.nome, domanda: f.domanda, tipo: f.tipo, obbligatorio: f.obbligatorio,
        uso: db.valori.filter((v) => v.filtro_id === f.id && v.attivo).reduce((a, v) => a + uso(v.id), 0),
        valori: db.valori.filter((v) => v.filtro_id === f.id && v.attivo).sort(perOrdine)
          .map((v) => ({ id: v.id, nome: v.nome, descrizione: v.descrizione, uso: uso(v.id) }))
      }));
    };

    F.salva_profilo = function (p) {
      const u = io(null);
      const nome = trim(p.p_nome), descr = trim(p.p_descrizione);
      const foto = p.p_foto == null ? [] : p.p_foto;
      const valori = p.p_valori == null ? [] : p.p_valori;
      if (lung(nome) < 1 || lung(nome) > 40) throw Errore('Il nome d’arte deve avere da 1 a 40 caratteri');
      if (Object.keys(db.profili).some((k) => k !== u && db.profili[k].nome.toLowerCase() === nome.toLowerCase())) throw Errore('Questo nome d’arte è già usato da un’altra persona');
      const prima = profilo(u) ? profilo(u).ruolo : null;
      if (prima != null && p.p_ruolo != null && p.p_ruolo !== prima) throw Errore('A o B si sceglie una volta sola: non si cambia');
      const ruolo = prima != null ? prima : p.p_ruolo;
      if (ruolo !== 'a' && ruolo !== 'b') throw Errore('Dicci se sei una A (cerchi e scrivi) o una B (ti fai trovare)');
      const anno = Number(p.p_anno);
      if (p.p_anno == null || p.p_anno === '' || !Number.isInteger(anno) || anno < 1900) throw Errore('Scrivi un anno di nascita valido');
      if (anno > new Date().getFullYear() - 18) throw Errore('Devi avere almeno 18 anni');
      if (lung(descr) > 1000) throw Errore('La descrizione può avere al massimo 1000 caratteri');
      if (foto.length > 6) throw Errore('Puoi mettere al massimo 6 foto');
      if (foto.some((x) => !fotoValida(x, u))) throw Errore('Foto non valida');
      if (foto.filter(fotoArte).length > 1) throw Errore('Puoi mettere una sola foto d’arte: le altre vanno scattate con il telefono');
      if (valori.some((x) => x == null || !valoreAttivo(x))) throw Errore('Filtro non valido');
      for (const f of db.filtri.filter((f) => f.attivo).sort(perOrdine)) {
        const n = db.valori.filter((v) => v.filtro_id === f.id && valori.indexOf(v.id) >= 0).length;
        if (f.tipo === 'singolo' && n > 1) throw Errore('Per «' + f.nome + '» puoi scegliere una sola voce');
        if (f.obbligatorio && n === 0) throw Errore('Scegli una voce per «' + f.nome + '»');
      }
      let r = profilo(u);
      if (!r) {
        r = db.profili[u] = { id: u, nome: '', anno: null, ruolo: null, lingua: 'it', descrizione: '', foto: [], ricerca: [], visibile: true, sospeso: false, completo: false, creato_il: T, aggiornato_il: T, ultimo_accesso: T };
      }
      r.nome = nome; r.anno = anno; r.ruolo = ruolo; r.descrizione = descr; r.foto = foto.slice();
      r.visibile = p.p_visibile == null ? true : !!p.p_visibile; r.completo = true; r.aggiornato_il = T;
      db.pf = db.pf.filter((x) => x[0] !== u || valori.indexOf(x[1]) >= 0);
      valori.forEach((x) => { if (!db.pf.some((y) => y[0] === u && y[1] === x)) db.pf.push([u, x]); });
      return F.io_profilo({});
    };

    F.salva_ricerca = function (p) {
      const u = io(null);
      const r = profilo(u);
      if (r) r.ricerca = Array.from(new Set((p.p_valori || []).filter((x) => x != null))).sort((a, b) => a - b);
      // ogni voce usata in una ricerca conta una volta
      Array.from(new Set((p.p_valori || []).filter((x) => x != null && valore(x)))).forEach(function (x) {
        const k = db.uso_filtri.find((y) => y.valore_id === x);
        if (k) { k.volte++; k.ultimo_il = T; } else db.uso_filtri.push({ valore_id: x, volte: 1, ultimo_il: T });
      });
      return null;
    };

    F.cerca_profili = function (p) {
      const u = io(p.p_come);
      const escludi = p.p_escludi || [];
      return candidati(u, p.p_valori).filter((x) => escludi.indexOf(x.id) < 0)
        .slice(0, limita(p.p_limite, 20, 50)).map((x) => scheda(x.id, u));
    };

    F.conta_profili = function (p) {
      const u = io(p.p_come);
      return Math.min(candidati(u, p.p_valori).length, 1001); // come il database: si conta fino a 1001
    };

    F.vedi_profilo = function (p) {
      const u = io(p.p_come);
      const r = profilo(p.p_id);
      if (!r || !r.completo || (r.sospeso && p.p_id !== u && !(p.p_come == null && eAdmin(u)))) throw Errore('Profilo non trovato');
      const res = scheda(p.p_id, u);
      res.e_me = p.p_id === u;
      if (p.p_id === u) {
        res.valutazioni = null; res.mia_valutazione = null; res.scelta = null; res.bloccato_da_me = false; res.chat = null;
        res.posso_votare = false; res.richieste_rimaste = null;
        return res;
      }
      const c = chatTra(u, p.p_id);
      const mia = db.valutazioni.find((v) => v.autore === u && v.destinatario === p.p_id);
      const s = db.scelte.find((x) => x.autore === u && x.destinatario === p.p_id);
      res.valutazioni = riepilogo(p.p_id, u);
      res.mia_valutazione = mia ? { voto: mia.voto, commento: mia.commento, data: mia.aggiornato_il, contatto: mia.contatto } : null;
      res.posso_votare = inContatto(u, p.p_id);
      res.richieste_rimaste = richiesteRimaste(u);
      res.scelta = s ? s.tipo : null;
      res.bloccato_da_me = haBloccato(u, p.p_id);
      res.chat = c ? chatVista(c, u) : null;
      return res;
    };

    F.commenti_profilo = function (p) {
      const u = io(p.p_come);
      if (p.p_id === u) throw Errore('Le tue valutazioni le vedono solo gli altri');
      const da = scosta(p.p_offset);
      return db.valutazioni.filter((v) => v.destinatario === p.p_id && v.commento !== '').sort(piuRecenti)
        .slice(da, da + limita(p.p_limite, 20, 100)).map((w) => commentoJson(w, u));
    };

    F.valuta = function (p) {
      const u = ioCompleto();
      if (p.p_id === u) throw Errore('Non puoi valutare il tuo profilo');
      const voto = p.p_voto;
      if (voto == null || !Number.isInteger(voto) || voto < 1 || voto > 10) throw Errore('Il voto va da 1 a 10');
      const commento = trim(p.p_commento);
      if (lung(commento) > 1000) throw Errore('Il commento può avere al massimo 1000 caratteri');
      const d = profilo(p.p_id);
      if (!d || !d.completo || d.sospeso) throw Errore('Profilo non trovato');
      if (!inContatto(u, p.p_id)) throw Errore('Puoi votare solo chi hai conosciuto: prima dovete scrivervi in chat');
      const contatto = p.p_contatto;
      if (contatto !== 'chat' && contatto !== 'dal_vivo') throw Errore('Dicci se vi siete solo scritti o anche visti dal vivo');
      const nuovo = ++db.seq.valutazione; // come nel database: il numero si consuma anche quando si aggiorna
      const v = db.valutazioni.find((x) => x.autore === u && x.destinatario === p.p_id);
      if (v) { v.voto = voto; v.commento = commento; v.contatto = contatto; v.aggiornato_il = T; }
      else db.valutazioni.push({ id: nuovo, autore: u, destinatario: p.p_id, voto: voto, commento: commento, contatto: contatto, creato_il: T, aggiornato_il: T });
      return { voto: voto, commento: commento, contatto: contatto };
    };

    F.togli_valutazione = function (p) {
      const u = io(null);
      db.valutazioni = db.valutazioni.filter((v) => !(v.autore === u && v.destinatario === p.p_id));
      return null;
    };

    // la vetrina della B (vedi il database): preferiti, richieste e le caratteristiche più cercate dalle A
    F.la_mia_vetrina = function (p) {
      const u = io(p.p_come);
      const me = profilo(u);
      if (!me || me.ruolo !== 'b') throw Errore('La vetrina è per le B, le persone che si fanno trovare');
      const conteggi = {};
      Object.keys(db.profili).map((k) => db.profili[k]).filter((a) => a.ruolo === 'a' && a.completo && !a.sospeso).forEach(function (a) {
        a.ricerca.forEach(function (v) { if (valoreAttivo(v)) conteggi[v] = (conteggi[v] || 0) + 1; });
      });
      const piu = Object.keys(conteggi).map(Number).sort((x, y) => conteggi[y] - conteggi[x] || x - y).slice(0, 12)
        .map((v) => ({ id: v, volte: conteggi[v], mio: db.pf.some((x) => x[0] === u && x[1] === v) }));
      return {
        preferiti: db.scelte.filter((s) => s.destinatario === u && s.tipo === 'preferito' && profilo(s.autore) && !profilo(s.autore).sospeso).length,
        richieste: db.chat.filter((c) => c.a === u).length,
        cercano: Object.keys(db.profili).map((k) => db.profili[k]).filter((a) => a.ruolo === 'a' && a.completo && !a.sospeso && a.ricerca.length > 0).length,
        piu_cercate: piu
      };
    };

    F.scegli = function (p) {
      const u = ioCompleto();
      if (p.p_tipo !== 'preferito' && p.p_tipo !== 'scartato') throw Errore('Scelta non valida');
      if (p.p_id === u) throw Errore('Non puoi scegliere il tuo profilo');
      const d = profilo(p.p_id);
      if (!d || !d.completo) throw Errore('Profilo non trovato');
      if (profilo(u).ruolo === 'b') throw Errore('Le B non scelgono: si fanno trovare');
      if (d.ruolo !== 'b') throw Errore('Puoi scegliere solo tra le B, le persone che si fanno trovare');
      const s = db.scelte.find((x) => x.autore === u && x.destinatario === p.p_id);
      if (s) { s.tipo = p.p_tipo; s.creato_il = T; }
      else db.scelte.push({ autore: u, destinatario: p.p_id, tipo: p.p_tipo, creato_il: T });
      return null;
    };

    F.annulla_scelta = function (p) {
      const u = io(null);
      db.scelte = db.scelte.filter((s) => !(s.autore === u && s.destinatario === p.p_id));
      return null;
    };

    function scelti(u, tipo) {
      return db.scelte.filter((s) => s.autore === u && s.tipo === tipo && profilo(s.destinatario) && profilo(s.destinatario).completo && !profilo(s.destinatario).sospeso &&
          !haBloccato(u, s.destinatario))
        .sort((x, y) => (x.creato_il < y.creato_il ? 1 : x.creato_il > y.creato_il ? -1 : (x.destinatario < y.destinatario ? -1 : 1)))
        .map((s) => Object.assign(scheda(s.destinatario, u), { scelto_il: s.creato_il }));
    }
    F.i_miei_preferiti = function (p) { return scelti(io(p.p_come), 'preferito'); };
    F.i_miei_scartati = function (p) { return scelti(io(p.p_come), 'scartato'); };

    F.richiedi_chat = function (p) {
      const u = ioCompleto();
      const t = trim(p.p_testo);
      if (p.p_id === u) throw Errore('Non puoi scrivere al tuo profilo');
      if (lung(t) > 2000) throw Errore('Il messaggio può avere al massimo 2000 caratteri');
      const d = profilo(p.p_id);
      if (!d || !d.completo || d.sospeso) throw Errore('Profilo non trovato');
      if (haBloccato(u, p.p_id)) throw Errore('Hai bloccato questa persona: sbloccala per scriverle');
      let c = chatTra(u, p.p_id);
      if (c) {
        if (c.stato === 'in_attesa' && c.da === p.p_id) {
          F.accetta_chat({ p_chat: c.id });
          if (t !== '') F.scrivi({ p_chat: c.id, p_testo: t });
        } else if (c.stato === 'attiva' && t !== '') {
          F.scrivi({ p_chat: c.id, p_testo: t });
        }
        return { chat_id: c.id };
      }
      // scrive per prima sempre la A, e sempre a una B: la B risponde, ma non contatta
      if (profilo(u).ruolo !== 'a') throw Errore('Scrivono per prime solo le A: tu puoi rispondere quando ti scrivono');
      if (d.ruolo !== 'b') throw Errore('Puoi scrivere solo alle B, le persone che si fanno trovare');
      if (richiesteRimaste(u) <= 0) throw Errore('Puoi mandare al massimo 10 richieste al giorno: riprova domani');
      const vecchie = menoMinuti(T, 24 * 60);
      db.richieste = db.richieste.filter((r) => !(r.autore === u && r.creato_il <= vecchie));
      db.richieste.push({ autore: u, destinatario: p.p_id, creato_il: T });
      const muto = haBloccato(p.p_id, u);
      c = { id: ++db.seq.chat, da: u, a: p.p_id, stato: 'in_attesa', creata_il: T, accettata_il: null };
      db.chat.push(c);
      if (t !== '') db.messaggi.push({ id: ++db.seq.messaggio, chat_id: c.id, autore: u, testo: t, nascosto: muto, tipo: 'testo', secondi: null, visto_il: null, svanito: false, creato_il: T });
      db.letture.push({ chat_id: c.id, utente: u, letto_fino: T });
      if (!muto) avvisa(p.p_id, 'richiesta', c.id);
      return { chat_id: c.id };
    };

    F.accetta_chat = function (p) {
      const u = ioCompleto();
      const c = db.chat.find((x) => x.id === p.p_chat && x.a === u);
      if (!c) throw Errore('Chat non trovata');
      if (haBloccato(u, c.da)) throw Errore('Hai bloccato questa persona: sbloccala per scriverle');
      if (c.stato === 'in_attesa') {
        c.stato = 'attiva'; c.accettata_il = T;
        segnaContatto(c.da, c.a);
        if (!haBloccato(c.da, u)) avvisa(c.da, 'accettata', c.id);
      }
      return chatVista(c, u);
    };

    F.scrivi = function (p) {
      const u = ioCompleto();
      const t = trim(p.p_testo);
      const tipo = p.p_tipo == null ? 'testo' : p.p_tipo;
      if (['testo', 'gif', 'effimero'].indexOf(tipo) < 0) throw Errore('Tipo di messaggio non valido');
      if (t === '') throw Errore('Il messaggio è vuoto');
      if (lung(t) > 2000) throw Errore('Il messaggio può avere al massimo 2000 caratteri');
      if (tipo === 'gif' && !GIF_OK.test(t) && !GIF_PROVA.test(t)) throw Errore('GIF non valida');
      if (tipo === 'effimero' && [5, 10, 30, 60].indexOf(p.p_secondi) < 0) throw Errore('Scegli dopo quanti secondi sparisce: 5, 10, 30 o 60');
      const c = db.chat.find((x) => x.id === p.p_chat && (x.da === u || x.a === u));
      if (!c) throw Errore('Chat non trovata');
      const o = altro(c, u);
      if (haBloccato(u, o)) throw Errore('Hai bloccato questa persona: sbloccala per scriverle');
      if (profilo(o) && profilo(o).sospeso) throw Errore('Chat non trovata');
      if (c.stato === 'in_attesa') {
        if (c.da === u) throw Errore('Aspetta la risposta: potrai scrivere di nuovo quando accetta la richiesta');
        c.stato = 'attiva'; c.accettata_il = T;
        segnaContatto(c.da, c.a);
      }
      if (tipo === 'gif' && db.messaggi.filter((g) => g.autore === u && tipoDi(g) === 'gif' && g.creato_il > menoMinuti(T, 5)).length >= 2) {
        throw Errore('Puoi mandare al massimo 2 GIF ogni 5 minuti: usale con calma');
      }
      pulisciATempo();
      const muto = haBloccato(o, u);
      const m = { id: ++db.seq.messaggio, chat_id: c.id, autore: u, testo: t, nascosto: muto, tipo: tipo,
        secondi: tipo === 'effimero' ? p.p_secondi : null, visto_il: null, svanito: false, creato_il: T };
      db.messaggi.push(m);
      leggiFino(c.id, u, T);
      if (!muto) avvisa(o, 'messaggio', c.id);
      return Object.assign(messaggioJson(m, u), { letto: false });
    };

    F.vedi_effimero = function (p) {
      const u = ioCompleto();
      const m = db.messaggi.find((x) => x.id === p.p_messaggio && x.autore !== u && !x.nascosto && tipoDi(x) === 'effimero' &&
        db.chat.some((c) => c.id === x.chat_id && (c.da === u || c.a === u)) && !(profilo(x.autore) && profilo(x.autore).sospeso));
      if (!m) throw Errore('Messaggio non trovato');
      if (svanito(m)) throw Errore('Il messaggio è sparito');
      if (m.visto_il == null) m.visto_il = T;
      return messaggioJson(m, u);
    };

    F.imposta_codice_chat = function (p) {
      const u = ioCompleto();
      if (!db.chat.some((c) => c.id === p.p_chat && (c.da === u || c.a === u))) throw Errore('Chat non trovata');
      const nuovo = p.p_codice == null ? null : p.p_codice;
      if (nuovo != null && !/^[0-9]{4}$/.test(nuovo)) throw Errore('Il codice è fatto di 4 numeri');
      const e = provaCodice(u, p.p_chat, p.p_vecchio == null ? null : p.p_vecchio);
      if (e !== 'nessuno' && e !== 'ok') return { esito: e, protetta: true };
      db.codici_chat = db.codici_chat.filter((k) => !(k.utente === u && k.chat_id === p.p_chat));
      if (nuovo != null) db.codici_chat.push({ utente: u, chat_id: p.p_chat, impronta: impronta(p.p_chat, u, nuovo), errori: 0, attesa_fino: null, predefinito: false });
      return { esito: 'ok', protetta: nuovo != null };
    };

    F.segna_letta = function (p) {
      const u = io(null);
      if (!db.chat.some((c) => c.id === p.p_chat && (c.da === u || c.a === u))) throw Errore('Chat non trovata');
      leggiFino(p.p_chat, u, T);
      return null;
    };

    F.annulla_richiesta = function (p) {
      const u = io(null);
      const c = db.chat.find((x) => x.id === p.p_chat && x.da === u && x.stato === 'in_attesa');
      if (!c) throw Errore('Richiesta non trovata');
      togliChat(c.id);
      return null;
    };

    function visibili(c, u) {
      return db.messaggi.filter((m) => m.chat_id === c.id && (m.autore === u || !m.nascosto)).sort((x, y) => x.id - y.id);
    }

    F.le_mie_chat = function (p) {
      const u = io(p.p_come);
      return db.chat.filter((c) => {
        if (c.da !== u && c.a !== u) return false;
        const o = profilo(altro(c, u));
        return o && !o.sospeso && !haBloccato(u, o.id);
      }).map((c) => {
        const vis = visibili(c, u);
        const m = vis.length ? vis[vis.length - 1] : null;
        const l = db.letture.find((x) => x.chat_id === c.id && x.utente === u);
        const fino = l ? l.letto_fino : '';
        const j = chatVista(c, u);
        j.altro = scheda(altro(c, u), u);
        j.protetta = protetta(u, c.id);
        j.ultimo = m && !j.protetta ? { testo: tipoDi(m) === 'testo' ? m.testo : null, tipo: tipoDi(m), mio: m.autore === u, creato_il: m.creato_il } : null;
        j.non_letti = db.messaggi.filter((n) => n.chat_id === c.id && n.autore !== u && !n.nascosto && n.creato_il > fino).length;
        j.aggiornata_il = m ? m.creato_il : c.creata_il;
        return j;
      }).sort((x, y) => (x.aggiornata_il < y.aggiornata_il ? 1 : x.aggiornata_il > y.aggiornata_il ? -1 : y.id - x.id));
    };

    F.apri_chat = function (p) {
      const u = io(p.p_come);
      const c = db.chat.find((x) => x.id === p.p_chat && (x.da === u || x.a === u));
      if (!c) throw Errore('Chat non trovata');
      const o = altro(c, u);
      if (profilo(o) && profilo(o).sospeso) throw Errore('Chat non trovata');
      // chat protetta dal codice: senza il codice giusto non si vede niente (l'amministratore in anteprima sì)
      let e;
      if (p.p_come == null) {
        e = provaCodice(u, c.id, p.p_codice == null ? null : p.p_codice);
        if (e !== 'nessuno' && e !== 'ok') return { id: c.id, protetta: true, esito: e, altro: scheda(o, u) };
      } else e = protetta(u, c.id) ? 'ok' : 'nessuno';
      const l = db.letture.find((x) => x.chat_id === c.id && x.utente === o);
      const lettoAltro = l ? l.letto_fino : null;
      const prima = visibili(c, u).filter((m) => p.p_prima_di == null || m.id < p.p_prima_di);
      const pagina = prima.slice(Math.max(prima.length - 60, 0));
      const j = chatVista(c, u);
      j.altro = scheda(o, u);
      j.protetta = e === 'ok'; j.esito = 'ok';
      j.altri_prima = prima.length > 60;
      j.messaggi = pagina.map((m) => Object.assign(messaggioJson(m, u), {
        letto: m.autore === u && c.stato === 'attiva' && !m.nascosto && lettoAltro != null && lettoAltro >= m.creato_il
      }));
      return j;
    };

    F.blocca = function (p) {
      const u = ioCompleto();
      if (p.p_id === u) throw Errore('Non puoi bloccare il tuo profilo');
      if (!profilo(p.p_id)) throw Errore('Profilo non trovato');
      if (!haBloccato(u, p.p_id)) db.blocchi.push({ autore: u, bloccato: p.p_id, creato_il: T });
      return null;
    };

    F.sblocca = function (p) {
      const u = io(null);
      db.blocchi = db.blocchi.filter((b) => !(b.autore === u && b.bloccato === p.p_id));
      return null;
    };

    F.i_miei_bloccati = function (p) {
      const u = io(p.p_come);
      return db.blocchi.filter((b) => b.autore === u && profilo(b.bloccato) && !profilo(b.bloccato).sospeso)
        .sort((x, y) => (x.creato_il < y.creato_il ? 1 : x.creato_il > y.creato_il ? -1 : (x.bloccato < y.bloccato ? -1 : 1)))
        .map((b) => Object.assign(scheda(b.bloccato, u), { bloccato_il: b.creato_il }));
    };

    F.elimina_account = function () {
      const u = chi;
      if (!u) throw Errore('Devi accedere per continuare');
      togliProfilo(u);
      db.utenti = db.utenti.filter((x) => x.id !== u);
      db.admin = db.admin.filter((x) => x !== u);
      db.avvisi = db.avvisi.filter((a) => a.utente !== u);
      return null;
    };

    /* ---------- amministratore ---------- */
    F.admin_riepilogo = function () {
      soloAdmin();
      const prof = Object.keys(db.profili).map((k) => db.profili[k]);
      const tot = db.valutazioni.reduce((a, v) => a + v.voto, 0);
      return {
        utenti: db.utenti.length, codice_chat: predefinito() != null,
        profili: prof.filter((x) => x.completo).length,
        sospesi: prof.filter((x) => x.sospeso).length,
        in_pausa: prof.filter((x) => x.completo && !x.visibile).length,
        valutazioni: db.valutazioni.length,
        media: db.valutazioni.length ? arrotonda(tot, db.valutazioni.length) : null,
        commenti: db.valutazioni.filter((v) => v.commento !== '').length,
        chat_attive: db.chat.filter((c) => c.stato === 'attiva').length,
        richieste: db.chat.filter((c) => c.stato === 'in_attesa').length,
        blocchi: db.blocchi.length,
        messaggi: db.messaggi.length,
        nascosti: db.messaggi.filter((m) => m.nascosto).length,
        preferiti: db.scelte.filter((s) => s.tipo === 'preferito').length,
        scartati: db.scelte.filter((s) => s.tipo === 'scartato').length
      };
    };

    F.admin_utenti = function (p) {
      soloAdmin();
      const q = trim(p.p_cerca).toLowerCase();
      const tutti = db.utenti.filter((au) => {
        const r = profilo(au.id);
        return ((r ? r.nome : '') + ' ' + (au.email || '')).toLowerCase().indexOf(q) >= 0;
      }).sort((x, y) => (x.created_at < y.created_at ? 1 : x.created_at > y.created_at ? -1 : (x.id < y.id ? -1 : 1)));
      const da = scosta(p.p_offset);
      return {
        totale: tutti.length,
        elenco: tutti.slice(da, da + limita(p.p_limite, 50, 200)).map((au) => {
          const r = profilo(au.id);
          return {
            id: au.id, email: au.email, nome: r ? r.nome : '', ruolo: r ? r.ruolo : null, eta: r ? eta(r.anno) : null, foto: r ? r.foto.slice() : [],
            completo: r ? r.completo : false, visibile: r ? r.visibile : true, sospeso: r ? r.sospeso : false, admin: eAdmin(au.id),
            valori: valoriDi(au.id), valutazione: valutazione(au.id), creato_il: au.created_at, ultimo_accesso: r ? r.ultimo_accesso : null
          };
        })
      };
    };

    F.admin_utente = function (p) {
      soloAdmin();
      const au = db.utenti.find((x) => x.id === p.p_id);
      if (!au) throw Errore('Utente non trovato');
      const r = profilo(p.p_id);
      const nome = (id) => (profilo(id) ? profilo(id).nome : null);
      const data = (x, y) => (x.creato_il < y.creato_il ? 1 : x.creato_il > y.creato_il ? -1 : 0);
      return {
        id: p.p_id, email: au.email, admin: eAdmin(p.p_id),
        profilo: r ? {
          nome: r.nome, anno: r.anno, ruolo: r.ruolo, eta: eta(r.anno), descrizione: r.descrizione, foto: r.foto.slice(), valori: valoriDi(r.id),
          visibile: r.visibile, sospeso: r.sospeso, completo: r.completo, creato_il: r.creato_il, ultimo_accesso: r.ultimo_accesso
        } : null,
        valutazione: riepilogo(p.p_id, null),
        ricevute: db.valutazioni.filter((v) => v.destinatario === p.p_id && profilo(v.autore)).sort(piuRecenti)
          .map((v) => ({ id: v.id, voto: v.voto, commento: v.commento, data: v.aggiornato_il, contatto: v.contatto, autore: { id: v.autore, nome: nome(v.autore) } })),
        date: db.valutazioni.filter((v) => v.autore === p.p_id && profilo(v.destinatario)).sort(piuRecenti)
          .map((v) => ({ id: v.id, voto: v.voto, commento: v.commento, data: v.aggiornato_il, contatto: v.contatto, destinatario: { id: v.destinatario, nome: nome(v.destinatario) } })),
        chat: db.chat.filter((c) => c.da === p.p_id || c.a === p.p_id)
          .sort((x, y) => (x.creata_il < y.creata_il ? 1 : x.creata_il > y.creata_il ? -1 : y.id - x.id)).map(adminChatRiga),
        blocchi_fatti: db.blocchi.filter((b) => b.autore === p.p_id && profilo(b.bloccato)).sort(data)
          .map((b) => ({ id: b.bloccato, nome: nome(b.bloccato), data: b.creato_il })),
        blocchi_ricevuti: db.blocchi.filter((b) => b.bloccato === p.p_id && profilo(b.autore)).sort(data)
          .map((b) => ({ id: b.autore, nome: nome(b.autore), data: b.creato_il })),
        preferiti: db.scelte.filter((s) => s.autore === p.p_id && s.tipo === 'preferito').length,
        scartati: db.scelte.filter((s) => s.autore === p.p_id && s.tipo === 'scartato').length,
        piace_a: db.scelte.filter((s) => s.destinatario === p.p_id && s.tipo === 'preferito').length,
        scartato_da: db.scelte.filter((s) => s.destinatario === p.p_id && s.tipo === 'scartato').length
      };
    };

    F.admin_elenco_chat = function (p) {
      soloAdmin();
      const st = p.p_stato || '';
      const da = scosta(p.p_offset);
      return db.chat.filter((c) => st === '' || (st === 'bloccata' && bloccoTra(c)) ||
        ((st === 'in_attesa' || st === 'attiva') && c.stato === st && !bloccoTra(c)))
        .map(adminChatRiga)
        .sort((x, y) => (x.ultimo_il < y.ultimo_il ? 1 : x.ultimo_il > y.ultimo_il ? -1 : y.id - x.id))
        .slice(da, da + limita(p.p_limite, 50, 200));
    };

    F.admin_chat = function (p) {
      soloAdmin();
      const c = db.chat.find((x) => x.id === p.p_chat);
      if (!c) throw Errore('Chat non trovata');
      const j = adminChatRiga(c);
      j.messaggi = db.messaggi.filter((m) => m.chat_id === c.id).sort((x, y) => x.id - y.id)
        .map((m) => ({ id: m.id, autore: m.autore, tipo: tipoDi(m), testo: m.testo, svanito: svanito(m), creato_il: m.creato_il, nascosto: m.nascosto }));
      return j;
    };

    F.imposta_lingua = function (p) {
      const u = io(null);
      if (['it', 'en', 'ru', 'es'].indexOf(p.p_lingua) < 0) throw Errore('Lingua non disponibile');
      if (profilo(u)) profilo(u).lingua = p.p_lingua;
      return p.p_lingua;
    };

    const MOTIVI = ['falso', 'offensivo', 'minorenne', 'illegale', 'spam', 'altro'];
    F.segnala = function (p) {
      const u = ioCompleto();
      const t = trim(p.p_testo);
      if (MOTIVI.indexOf(p.p_motivo) < 0) throw Errore('Scegli il motivo della segnalazione');
      if (lung(t) > 500) throw Errore('La segnalazione può avere al massimo 500 caratteri');
      let chi = p.p_id == null ? null : p.p_id;
      if (p.p_valutazione != null) {
        const v = db.valutazioni.find((x) => x.id === p.p_valutazione && x.commento !== '');
        if (!v) throw Errore('Commento non trovato');
        chi = v.autore;
      }
      if (chi == null || !profilo(chi) || !profilo(chi).completo) throw Errore('Profilo non trovato');
      if (chi === u) throw Errore('Non puoi segnalare te stesso');
      if (p.p_chat != null && !db.chat.some((c) => c.id === p.p_chat && ((c.da === u && c.a === chi) || (c.a === u && c.da === chi)))) throw Errore('Chat non trovata');
      if (db.segnalazioni.filter((x) => x.autore === u && x.creato_il > menoMinuti(T, 24 * 60)).length >= 20) throw Errore('Hai fatto troppe segnalazioni oggi: riprova domani');
      const s = { id: ++db.seq.segnalazione, autore: u, segnalato: chi, chat_id: p.p_chat == null ? null : p.p_chat, valutazione_id: p.p_valutazione == null ? null : p.p_valutazione,
        motivo: p.p_motivo, testo: t, stato: 'aperta', nota: '', esito: null, esterna: false, segnalante_nome: null, segnalante_email: null, contenuto: '', creato_il: T, chiusa_il: null };
      db.segnalazioni.push(s);
      return { id: s.id, stato: s.stato };
    };
    F.admin_segnalazioni = function (p) {
      soloAdmin();
      const stato = p.p_stato == null ? 'aperta' : p.p_stato;
      const elenco = db.segnalazioni.filter((s) => s.stato === stato && (s.segnalato == null || profilo(s.segnalato)))
        .sort((x, y) => (x.creato_il < y.creato_il ? 1 : x.creato_il > y.creato_il ? -1 : y.id - x.id)).slice(0, 200)
        .map(function (s) {
          const a = s.autore && profilo(s.autore), b = s.segnalato ? profilo(s.segnalato) : null;
          const v = s.valutazione_id == null ? null : db.valutazioni.find((x) => x.id === s.valutazione_id);
          return { id: s.id, motivo: s.motivo, testo: s.testo, stato: s.stato, nota: s.nota, creato_il: s.creato_il, chiusa_il: s.chiusa_il,
            chat_id: s.chat_id && db.chat.some((c) => c.id === s.chat_id) ? s.chat_id : null,
            autore: a ? { id: a.id, nome: a.nome } : null,
            segnalato: b ? { id: b.id, nome: b.nome, sospeso: b.sospeso } : null,
            esterna: !!s.esterna, segnalante_nome: s.segnalante_nome || null, segnalante_email: s.segnalante_email || null, contenuto: s.contenuto || '', esito: s.esito || null,
            valutazione: v ? { id: v.id, voto: v.voto, commento: v.commento, destinatario: v.destinatario } : null };
        });
      const contestazioni = db.comunicazioni.filter((k) => k.contestazione != null && profilo(k.utente))
        .sort((x, y) => (x.contestata_il < y.contestata_il ? 1 : x.contestata_il > y.contestata_il ? -1 : y.id - x.id)).slice(0, 100)
        .map((k) => ({ id: k.id, tipo: k.tipo, motivo: k.motivo, contestazione: k.contestazione, contestata_il: k.contestata_il,
          utente: { id: k.utente, nome: profilo(k.utente).nome, sospeso: profilo(k.utente).sospeso } }));
      return { aperte: db.segnalazioni.filter((s) => s.stato === 'aperta').length, chiuse: db.segnalazioni.filter((s) => s.stato === 'chiusa').length, elenco: elenco, contestazioni: contestazioni };
    };
    const ESITI = { nessuna_violazione: 'Abbiamo esaminato la tua segnalazione: non abbiamo trovato violazioni.',
      rimosso: 'Abbiamo esaminato la tua segnalazione: il contenuto è stato rimosso.',
      sospeso: 'Abbiamo esaminato la tua segnalazione: l’account segnalato è stato sospeso.',
      avvisato: 'Abbiamo esaminato la tua segnalazione: abbiamo richiamato la persona segnalata.' };
    F.admin_chiudi_segnalazione = function (p) {
      soloAdmin();
      const nota = p.p_nota == null ? '' : p.p_nota;
      if (lung(nota) > 500) throw Errore('La nota può avere al massimo 500 caratteri');
      const esito = p.p_esito == null ? 'nessuna_violazione' : p.p_esito;
      if (!ESITI[esito]) throw Errore('Esito non valido');
      const s = db.segnalazioni.find((x) => x.id === p.p_id);
      if (!s) throw Errore('Segnalazione non trovata');
      s.stato = 'chiusa'; s.chiusa_il = T; s.nota = trim(nota); s.esito = esito;
      if (s.autore && !s.esterna) comunica(s.autore, 'esito_segnalazione', ESITI[esito], 'termini', s.id);
      return null;
    };

    F.admin_limite_iscrizioni = function (p) {
      soloAdmin();
      const n = p.p_quante == null ? null : p.p_quante;
      if (n != null && (n < 1 || n > 1000)) throw Errore('Il limite va da 1 a 1000 iscrizioni');
      db.impostazioni = Object.assign({}, db.impostazioni, { limite_iscrizioni: n });
      return { limite: n };
    };

    F.admin_controllo = function () {
      soloAdmin();
      const prima = (min) => new Date(new Date(T).getTime() - min * 60000).toISOString();
      const conta = (min) => db.utenti.filter((x) => x.created_at > prima(min)).length;
      const prof = Object.keys(db.profili).map((k) => db.profili[k]);
      const ultime = db.utenti.slice().sort((x, y) => (x.created_at < y.created_at ? 1 : x.created_at > y.created_at ? -1 : (x.id < y.id ? -1 : 1))).slice(0, 20)
        .map(function (x) { const pr = profilo(x.id); return { id: x.id, nome: pr ? pr.nome : '', ruolo: pr ? pr.ruolo : null, completo: !!(pr && pr.completo), creato_il: x.created_at }; });
      const usati = db.uso_filtri.slice().sort((x, y) => y.volte - x.volte || x.valore_id - y.valore_id).slice(0, 10)
        .filter((x) => valore(x.valore_id))
        .map((x) => ({ id: x.valore_id, nome: valore(x.valore_id).nome, filtro: filtro(valore(x.valore_id).filtro_id).nome, volte: x.volte }));
      const aTempo = db.messaggi.filter((m) => tipoDi(m) === 'effimero');
      return {
        iscrizioni: { due_minuti: conta(2), ora: conta(60), giorno: conta(24 * 60), settimana: conta(7 * 24 * 60), totale: db.utenti.length,
          senza_email: db.utenti.filter((x) => x.email == null || /@nomi\.a2b\.invalid$/.test(x.email)).length, limite: limite() },
        ultime: ultime,
        ruoli: { a: prof.filter((x) => x.completo && x.ruolo === 'a').length, b: prof.filter((x) => x.completo && x.ruolo === 'b').length },
        lingue: ['it', 'en', 'ru', 'es'].reduce(function (o, l) { o[l] = prof.filter((x) => x.completo && (x.lingua || 'it') === l).length; return o; }, {}),
        codice_chat: predefinito() != null,
        codici_personali: db.codici_chat.filter((k) => !k.predefinito).length,
        a_tempo: { totale: aTempo.length, da_leggere: aTempo.filter((m) => m.visto_il == null && !m.svanito).length, spariti: aTempo.filter(svanito).length },
        segnalazioni_aperte: db.segnalazioni.filter((s) => s.stato === 'aperta').length,
        gif_giorno: db.messaggi.filter((m) => tipoDi(m) === 'gif' && m.creato_il > prima(24 * 60)).length,
        richieste_giorno: db.richieste.filter((x) => x.creato_il > prima(24 * 60)).length,
        filtri_piu_usati: usati
      };
    };

    F.admin_codice_chat = function (p) {
      soloAdmin();
      const k = p.p_codice == null ? null : p.p_codice;
      if (k != null && !/^[0-9]{4}$/.test(k)) throw Errore('Il codice è fatto di 4 numeri');
      db.impostazioni = Object.assign({}, db.impostazioni, { codice_chat: k });
      db.codici_chat = db.codici_chat.filter((x) => !x.predefinito);
      return { codice_chat: k != null };
    };

    F.admin_elenco_valutazioni = function (p) {
      soloAdmin();
      const da = scosta(p.p_offset);
      return {
        totale: db.valutazioni.length,
        elenco: db.valutazioni.slice().sort(piuRecenti).slice(da, da + limita(p.p_limite, 50, 200))
          .filter((v) => profilo(v.autore) && profilo(v.destinatario))
          .map((v) => ({
            id: v.id, voto: v.voto, commento: v.commento, data: v.aggiornato_il, contatto: v.contatto,
            autore: { id: v.autore, nome: profilo(v.autore).nome }, destinatario: { id: v.destinatario, nome: profilo(v.destinatario).nome }
          }))
      };
    };

    // le decisioni dell'amministrazione arrivano sempre spiegate alla persona (vedi il database)
    function comunica(utente, tipo, motivo, base, segnalazione) {
      db.comunicazioni.push({ id: ++db.seq.comunicazione, utente: utente, tipo: tipo, motivo: motivo, base: base || 'termini',
        segnalazione_id: segnalazione == null ? null : segnalazione, letta: false, contestazione: null, contestata_il: null, creato_il: T });
    }
    const pieno = (x) => (x == null ? '' : String(x).trim());
    F.admin_elimina_valutazione = function (p) {
      soloAdmin();
      const base = p.p_base == null ? 'termini' : p.p_base;
      if (base !== 'termini' && base !== 'legge') throw Errore('Base della decisione non valida');
      const v = db.valutazioni.find((x) => x.id === p.p_id);
      db.valutazioni = db.valutazioni.filter((x) => x.id !== p.p_id);
      if (v) comunica(v.autore, 'rimozione_commento', pieno(p.p_motivo) || 'Il tuo voto o commento non rispettava i termini d’uso', base);
      return null;
    };

    F.admin_sospendi = function (p) {
      const u = soloAdmin();
      if (p.p_id === u) throw Errore('Non puoi sospendere il tuo account');
      const base = p.p_base == null ? 'termini' : p.p_base;
      if (base !== 'termini' && base !== 'legge') throw Errore('Base della decisione non valida');
      const r = profilo(p.p_id);
      if (!r) throw Errore('Profilo non trovato');
      r.sospeso = !!p.p_sospeso;
      comunica(p.p_id, r.sospeso ? 'sospensione' : 'riattivazione', pieno(p.p_motivo) || (r.sospeso ? 'Violazione dei termini d’uso' : 'Il tuo account è di nuovo attivo'), base);
      return null;
    };

    F.segnala_esterno = function (p) {
      const c = pieno(p.p_contenuto), t = pieno(p.p_spiegazione), n = pieno(p.p_nome), e = pieno(p.p_email).toLowerCase();
      const motivo = p.p_motivo == null ? 'illegale' : p.p_motivo;
      if (MOTIVI.indexOf(motivo) < 0) throw Errore('Scegli il motivo della segnalazione');
      if (lung(c) < 2 || lung(c) > 300) throw Errore('Indica dove si trova il contenuto (nome d’arte o link)');
      if (lung(t) < 10 || lung(t) > 2000) throw Errore('Spiega perché il contenuto è illegale (da 10 a 2000 caratteri)');
      if (p.p_buona_fede !== true) throw Errore('Devi dichiarare che la segnalazione è fatta in buona fede');
      if (motivo !== 'minorenne' && (lung(n) < 1 || lung(n) > 100 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw Errore('Scrivi nome ed email: servono per risponderti');
      if (db.segnalazioni.filter((x) => x.esterna && x.creato_il > menoMinuti(T, 60)).length >= 50) throw Errore('Troppe segnalazioni in questo momento: riprova più tardi');
      const chi = Object.keys(db.profili).find((k) => db.profili[k].nome.toLowerCase() === c.toLowerCase()) || null;
      const s = { id: ++db.seq.segnalazione, autore: null, segnalato: chi, chat_id: null, valutazione_id: null, motivo: motivo, testo: t, stato: 'aperta', nota: '',
        esito: null, esterna: true, segnalante_nome: n || null, segnalante_email: e || null, contenuto: c, creato_il: T, chiusa_il: null };
      db.segnalazioni.push(s);
      return { id: s.id, ricevuta: true };
    };

    F.le_mie_comunicazioni = function () {
      const u = chi;
      if (!u) throw Errore('Devi accedere per continuare');
      const mie = db.comunicazioni.filter((k) => k.utente === u).sort((x, y) => (x.creato_il < y.creato_il ? 1 : x.creato_il > y.creato_il ? -1 : y.id - x.id));
      const r = mie.map((k) => ({ id: k.id, tipo: k.tipo, motivo: k.motivo, base: k.base, letta: k.letta, contestazione: k.contestazione, contestata_il: k.contestata_il, creato_il: k.creato_il }));
      mie.forEach(function (k) { k.letta = true; });
      return r;
    };

    F.contesta_comunicazione = function (p) {
      const u = chi;
      if (!u) throw Errore('Devi accedere per continuare');
      const k = db.comunicazioni.find((x) => x.id === p.p_id && x.utente === u);
      if (!k || (k.tipo !== 'sospensione' && k.tipo !== 'rimozione_commento')) throw Errore('Decisione non trovata');
      if (k.contestazione != null) throw Errore('Hai già contestato questa decisione');
      const t = pieno(p.p_testo);
      if (lung(t) < 5 || lung(t) > 1000) throw Errore('Spiega in breve perché non sei d’accordo (da 5 a 1000 caratteri)');
      k.contestazione = t; k.contestata_il = T;
      return null;
    };

    F.admin_imposta_admin = function (p) {
      const u = soloAdmin();
      if (!db.utenti.some((x) => x.id === p.p_id)) throw Errore('Utente non trovato');
      if (p.p_admin) { if (!eAdmin(p.p_id)) db.admin.push(p.p_id); }
      else {
        if (p.p_id === u) throw Errore("Non puoi togliere l'amministrazione al tuo account");
        db.admin = db.admin.filter((x) => x !== p.p_id);
      }
      return null;
    };

    F.admin_filtri = function () {
      soloAdmin();
      return db.filtri.slice().sort(perOrdine).map((f) => ({
        id: f.id, nome: f.nome, domanda: f.domanda, tipo: f.tipo, obbligatorio: f.obbligatorio, attivo: f.attivo, ordine: f.ordine,
        valori: db.valori.filter((v) => v.filtro_id === f.id).sort(perOrdine).map((v) => ({
          id: v.id, nome: v.nome, descrizione: v.descrizione, attivo: v.attivo, ordine: v.ordine,
          persone: db.pf.filter((x) => x[1] === v.id).length, uso: uso(v.id)
        }))
      }));
    };

    F.admin_salva_filtro = function (p) {
      soloAdmin();
      const nome = trim(p.p_nome), domanda = trim(p.p_domanda);
      const tipo = p.p_tipo === undefined ? 'singolo' : p.p_tipo;
      if (lung(nome) < 1 || lung(nome) > 40) throw Errore('Il nome del filtro deve avere da 1 a 40 caratteri');
      if (lung(domanda) > 80) throw Errore('La domanda può avere al massimo 80 caratteri');
      if (tipo !== 'singolo' && tipo !== 'multiplo') throw Errore('Tipo di filtro non valido');
      const obb = !!p.p_obbligatorio, att = p.p_attivo == null ? true : !!p.p_attivo;
      if (p.p_id == null) {
        const f = { id: ++db.seq.filtro, nome: nome, domanda: domanda, tipo: tipo, obbligatorio: obb, attivo: att,
          ordine: db.filtri.length ? Math.max.apply(null, db.filtri.map((x) => x.ordine)) + 1 : 0 };
        db.filtri.push(f);
        return f.id;
      }
      const f = filtro(p.p_id);
      if (!f) throw Errore('Filtro non trovato');
      f.nome = nome; f.domanda = domanda; f.tipo = tipo; f.obbligatorio = obb; f.attivo = att;
      return f.id;
    };

    F.admin_salva_valore = function (p) {
      soloAdmin();
      const nome = trim(p.p_nome), descr = trim(p.p_descrizione);
      if (lung(nome) < 1 || lung(nome) > 40) throw Errore('Il nome della voce deve avere da 1 a 40 caratteri');
      if (lung(descr) > 80) throw Errore('La descrizione può avere al massimo 80 caratteri');
      const att = p.p_attivo == null ? true : !!p.p_attivo;
      if (p.p_id == null) {
        if (!filtro(p.p_filtro)) throw Errore('Filtro non trovato');
        const fratelli = db.valori.filter((x) => x.filtro_id === p.p_filtro);
        const v = { id: ++db.seq.valore, filtro_id: p.p_filtro, nome: nome, descrizione: descr, attivo: att,
          ordine: fratelli.length ? Math.max.apply(null, fratelli.map((x) => x.ordine)) + 1 : 0 };
        db.valori.push(v);
        return v.id;
      }
      const v = valore(p.p_id);
      if (!v) throw Errore('Voce non trovata');
      v.nome = nome; v.descrizione = descr; v.attivo = att;
      return v.id;
    };

    F.admin_ordina_filtri = function (p) {
      soloAdmin();
      (p.p_ids || []).forEach((id, i) => { const f = filtro(id); if (f) f.ordine = i; });
      return null;
    };

    F.admin_ordina_valori = function (p) {
      soloAdmin();
      (p.p_ids || []).forEach((id, i) => { const v = valore(id); if (v) v.ordine = i; });
      return null;
    };

    F.admin_elimina_filtro = function (p) {
      soloAdmin();
      const ids = db.valori.filter((v) => v.filtro_id === p.p_id).map((v) => v.id);
      db.filtri = db.filtri.filter((f) => f.id !== p.p_id);
      db.valori = db.valori.filter((v) => v.filtro_id !== p.p_id);
      db.pf = db.pf.filter((x) => ids.indexOf(x[1]) < 0);
      db.uso_filtri = db.uso_filtri.filter((x) => ids.indexOf(x.valore_id) < 0);
      return null;
    };

    F.admin_elimina_valore = function (p) {
      soloAdmin();
      db.valori = db.valori.filter((v) => v.id !== p.p_id);
      db.pf = db.pf.filter((x) => x[1] !== p.p_id);
      db.uso_filtri = db.uso_filtri.filter((x) => x.valore_id !== p.p_id);
      return null;
    };

    /* ---------- accesso dall'esterno ---------- */
    function chiama(nome, parametri, utente) {
      if (!Object.prototype.hasOwnProperty.call(F, nome)) throw Errore('Funzione sconosciuta: ' + nome);
      const prima = JSON.stringify(db);
      chi = utente || null;
      T = orologio();
      try {
        const r = F[nome](parametri || {});
        const dopo = JSON.stringify(db);
        // si salva solo se è cambiato qualcosa (le letture non scrivono e non svegliano le altre schede)
        if (dopo !== prima && !salva(dopo)) { /* spazio esaurito nel browser: i dati restano in memoria */ }
        return copia(r);
      } catch (e) {
        db = JSON.parse(prima); // come una transazione: se qualcosa va storto non resta niente a metà
        throw e;
      } finally {
        chi = null;
      }
    }

    // accesso senza email: nome d'arte + password (l'impronta della password, mai la password in chiaro)
    function nomePreso(k, tranne) {
      return db.utenti.some((x) => x.chiave === k && x.id !== tranne) ||
        Object.keys(db.profili).some((id) => id !== tranne && chiaveNome(db.profili[id].nome) === k);
    }
    function registra(nome, impronta, ruolo) {
      const n = String(nome == null ? '' : nome).trim().replace(/\s+/g, ' ');
      const k = chiaveNome(n);
      if (lung(n) < 2 || lung(n) > 40 || !k) throw Errore('Il nome d’arte deve avere da 2 a 40 caratteri, con almeno una lettera o un numero');
      if (!impronta) throw Errore('Scegli una password');
      if (ruolo !== 'a' && ruolo !== 'b') throw Errore('Scegli se sei una A o una B');
      if (nomePreso(k, null)) throw Errore('Questo nome d’arte è già preso: scegline un altro');
      controllaIscrizioni(orologio());
      const id = uuid();
      db.utenti.push({ id: id, email: null, nome_arte: n, chiave: k, impronta: impronta, ruolo: ruolo, created_at: orologio() });
      salva();
      return id;
    }
    function accedi(nome, impronta) {
      const k = chiaveNome(nome);
      const u = db.utenti.find((x) => x.chiave && x.chiave === k && x.impronta === impronta);
      if (!u) throw Errore('Nome d’arte o password sbagliati');
      return u.id;
    }

    function nuovoUtente(email) {
      controllaIscrizioni(orologio());
      const id = uuid();
      db.utenti.push({ id: id, email: email || null, created_at: orologio() });
      salva();
      return id;
    }

    function aiutiSemina() {
      return { uuid: uuid, filtroBase: filtroBase };
    }

    return {
      chiama: chiama,
      nuovoUtente: nuovoUtente,
      registra: registra,
      accedi: accedi,
      rendiAdmin: function (id) { if (!eAdmin(id)) db.admin.push(id); salva(); },
      // solo per le prove automatiche: due persone che si sono già conosciute in chat
      // solo per le prove automatiche: il tempo passa (messaggi e attese dei codici vanno indietro)
      // solo per le prove automatiche: accende o spegne il codice uguale per tutte le chat
      codiceChat: function (k) { db.impostazioni = Object.assign({}, db.impostazioni, { codice_chat: k }); db.codici_chat = db.codici_chat.filter((x) => !x.predefinito); salva(); },
      limiteIscrizioni: function (n) { db.impostazioni = Object.assign({}, db.impostazioni, { limite_iscrizioni: n }); salva(); },
      passa: function (secondi) {
        const indietro = (iso) => (iso == null ? iso : new Date(new Date(iso).getTime() - secondi * 1000).toISOString());
        db.utenti.forEach(function (x) { x.created_at = indietro(x.created_at); });
        db.messaggi.forEach(function (m) { m.creato_il = indietro(m.creato_il); m.visto_il = indietro(m.visto_il); });
        db.codici_chat.forEach(function (k) { k.attesa_fino = indietro(k.attesa_fino); });
        salva();
      },
      conosci: function (x, y) { const k = x < y ? [x, y] : [y, x]; if (!db.contatti.some((c) => c.a === k[0] && c.b === k[1])) db.contatti.push({ a: k[0], b: k[1], creato_il: orologio() }); salva(); },
      utenti: function () {
        return db.utenti.map((u) => {
          const r = profilo(u.id);
          return { id: u.id, email: u.email, nome_arte: u.nome_arte || null, ruolo_iscrizione: u.ruolo || null, ruolo: r ? r.ruolo : null, nome: r ? r.nome : '', foto: r ? r.foto.slice() : [], valori: valoriDi(u.id), admin: eAdmin(u.id), completo: !!(r && r.completo) };
        });
      },
      ricomincia: function () { db = nuovoDb(); salva(); },
      ricarica: function () { db = carica(); },
      funzioni: Object.keys(F)
    };
  }

  const Motore = { crea: crea, CHIAVE: CHIAVE, chiaveNome: chiaveNome, semina: null };
  if (typeof module !== 'undefined' && module.exports) module.exports = Motore;
  else radice.A2BMotore = Motore;
})(typeof window !== 'undefined' ? window : globalThis);
