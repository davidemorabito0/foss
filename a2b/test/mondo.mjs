// Prova sul «mondo» della modalità prova: le 22 persone inventate, con voti, preferiti, chat e blocchi.
// Si lancia con:   cd a2b/test && npm install && node mondo.mjs
//  1. il mondo si crea con il motore della prova e si copia identico nel database vero
//  2. ogni persona (e l'amministratore, anche «con gli occhi» di ognuno) chiama tutte le funzioni
//     di lettura sui due: le risposte devono essere identiche
//  3. regole d'oro, controllate persona per persona:
//     - nessuno vede mai i propri voti: né numeri né commenti
//     - chi è bloccato vede tutto esattamente come se il blocco non ci fosse
//     - chi blocca non vede più l'altra persona (tranne nell'elenco dei bloccati)
//     - Scopri trova esattamente le persone giuste per ogni combinazione di filtri
//     - medie, fasce e commenti dei voti sono giusti, e i commenti sono anonimi
//     - un profilo sospeso sparisce; solo l'amministratore fa le cose da amministratore
import { createRequire } from 'module';
import { normalizzatore, databaseVero } from './strumenti.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const Motore = require('../js/motore-prova.js');
globalThis.A2BMotore = Motore;
require('../js/prova-gente.js');

let ok = 0, ko = 0;
const vero = (cond, cosa) => { if (cond) ok++; else { ko++; if (ko <= 40) console.log('  ✗ ' + cosa); } };

/* ---------- il mondo ---------- */
let TESTO = null;
Motore.crea({ semina: true, archivio: { leggi: () => null, scrivi: (k, v) => { TESTO = v; } } });
delete globalThis.window; // il database in memoria non deve credere di stare in un browser
const mondo = JSON.parse(TESTO);
mondo.impostazioni = { codice_chat: null }; // qui si controllano le chat senza il codice uguale per tutti (che ha la sua prova nel copione)
TESTO = JSON.stringify(mondo);
const persone = mondo.utenti.map((u) => u.id);
const ADMIN = mondo.admin[0];
const gente = persone.filter((id) => mondo.profili[id]);
const nomeDi = (id) => (mondo.profili[id] ? mondo.profili[id].nome : 'Admin');
const norm = normalizzatore(persone.map((id) => [id, '«' + nomeDi(id) + '»']));
const attivi = gente.filter((id) => !mondo.profili[id].sospeso && mondo.profili[id].completo);
const sospesi = gente.filter((id) => mondo.profili[id].sospeso);
console.log('— il mondo: ' + gente.length + ' persone, ' + mondo.valutazioni.length + ' valutazioni, ' + mondo.scelte.length +
  ' swipe, ' + mondo.chat.length + ' chat, ' + mondo.messaggi.length + ' messaggi, ' + mondo.blocchi.length + ' blocchi, ' + sospesi.length + ' sospeso');

function motoreDa(testo) {
  const m = Motore.crea({ archivio: { leggi: () => testo, scrivi: () => {} } });
  return { chiama: async (u, f, p) => m.chiama(f, p, u) };
}

async function databaseDa(w) {
  const pg = await databaseVero();
  const q = (sql, p) => pg.db.query(sql, p || []);
  const J = (x) => JSON.stringify(x);
  await q('delete from interno.filtri');
  await q('insert into auth.users (id, email, created_at) select * from jsonb_to_recordset($1::jsonb) as x(id uuid, email text, created_at timestamptz)', [J(w.utenti)]);
  const tabella = async (nome, righe) => { if (righe.length) await q(`insert into ${nome} select * from jsonb_populate_recordset(null::${nome}, $1::jsonb)`, [J(righe)]); };
  await tabella('interno.profili', Object.values(w.profili));
  for (const a of w.admin) await q('insert into interno.amministratori (utente_id) values ($1)', [a]);
  await tabella('interno.filtri', w.filtri);
  await tabella('interno.filtri_valori', w.valori);
  await tabella('interno.profili_filtri', w.pf.map(([p, v]) => ({ profilo_id: p, valore_id: v })));
  await tabella('interno.scelte', w.scelte);
  await tabella('interno.valutazioni', w.valutazioni);
  await tabella('interno.blocchi', w.blocchi);
  await tabella('interno.chat', w.chat);
  await tabella('interno.messaggi', w.messaggi);
  await tabella('interno.letture', w.letture);
  await tabella('public.avvisi', w.avvisi);
  await tabella('interno.contatti', w.contatti);
  await tabella('interno.richieste', w.richieste);
  await q("update interno.impostazioni set valore = $1 where chiave = 'codice_chat'", [w.impostazioni ? w.impostazioni.codice_chat : null]);
  for (const t of ['interno.filtri', 'interno.filtri_valori', 'interno.valutazioni', 'interno.chat', 'interno.messaggi', 'public.avvisi']) {
    await q(`select setval(pg_get_serial_sequence('${t}', 'id'), greatest((select coalesce(max(id), 0) from ${t}), 1), (select count(*) > 0 from ${t}))`);
  }
  return pg;
}

async function esegui(X, lista) {
  const out = [];
  for (const [u, nome, p] of lista) {
    try { out.push({ r: await X.chiama(u, nome, p) }); } catch (e) { out.push({ e: e.message }); }
  }
  return out;
}

/* ---------- le chiamate ---------- */
const COMBO = [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3], [99]];
function letture(u, come) {
  const L = [];
  const add = (nome, p) => L.push([u, nome, Object.assign({}, p, come ? { p_come: come } : {})]);
  add('io_profilo', {});
  L.push([u, 'elenco_filtri', {}]);
  for (const v of COMBO) { add('conta_profili', { p_valori: v }); add('cerca_profili', { p_valori: v, p_limite: 50 }); }
  add('cerca_profili', { p_valori: [], p_limite: 3 });
  add('cerca_profili', { p_valori: [], p_escludi: gente.slice(0, 6), p_limite: 50 });
  for (const q of persone) {
    add('vedi_profilo', { p_id: q });
    add('commenti_profilo', { p_id: q, p_limite: 100 });
    add('commenti_profilo', { p_id: q, p_offset: 2, p_limite: 3 });
  }
  add('i_miei_preferiti', {}); add('i_miei_scartati', {}); add('le_mie_chat', {}); add('i_miei_bloccati', {});
  for (const c of mondo.chat) add('apri_chat', { p_chat: c.id });
  add('apri_chat', { p_chat: 1, p_prima_di: 5 });
  add('apri_chat', { p_chat: 999 });
  return L;
}
function lettureAdmin(u) {
  const L = [];
  const add = (nome, p) => L.push([u, nome, p || {}]);
  add('admin_riepilogo');
  for (const c of ['', 'giu', 'A2B.PROVA', 'zzz']) add('admin_utenti', { p_cerca: c });
  add('admin_utenti', { p_limite: 5, p_offset: 5 });
  for (const q of persone) add('admin_utente', { p_id: q });
  for (const s of ['', 'attiva', 'in_attesa', 'bloccata', 'boh']) add('admin_elenco_chat', { p_stato: s });
  for (const c of mondo.chat) add('admin_chat', { p_chat: c.id });
  add('admin_elenco_valutazioni', { p_limite: 200 });
  add('admin_elenco_valutazioni', { p_limite: 10, p_offset: 10 });
  add('admin_filtri');
  return L;
}

const LISTA = [];
for (const u of persone) LISTA.push(...letture(u));
for (const q of gente) LISTA.push(...letture(ADMIN, q));
LISTA.push(...lettureAdmin(ADMIN));
for (const u of gente) LISTA.push(...lettureAdmin(u));
for (const u of gente) LISTA.push([u, 'io_profilo', { p_come: gente.find((x) => x !== u) }], [u, 'vedi_profilo', { p_id: u, p_come: gente.find((x) => x !== u) }]);

/* ---------- 1-2. le due versioni rispondono uguale ---------- */
console.log('— ' + LISTA.length + ' chiamate su database vero e motore della prova');
const pg = await databaseDa(mondo);
const RP = await esegui(pg, LISTA);
const RM = await esegui(motoreDa(TESTO), LISTA);
let diverse = 0;
for (let i = 0; i < LISTA.length; i++) {
  const a = JSON.stringify(norm(RP[i])), b = JSON.stringify(norm(RM[i]));
  if (a !== b) {
    diverse++;
    if (diverse <= 5) {
      const [u, nome, p] = LISTA[i];
      console.log('    #' + i + ' ' + nomeDi(u) + ' ' + nome + ' ' + JSON.stringify(norm(p)) + '\n      database: ' + a.slice(0, 600) + '\n      prova:    ' + b.slice(0, 600));
    }
  }
}
vero(diverse === 0, diverse + ' risposte diverse tra database e prova');
const errori = RP.filter((x) => x.e).length;
console.log('    ' + (LISTA.length - diverse) + ' risposte identiche (' + errori + ' sono rifiuti attesi o errori: controllati sotto)');

/* ---------- 3. regole d'oro ---------- */
const cammina = (x, f) => { if (x && typeof x === 'object') { f(x); for (const k of Object.keys(x)) cammina(x[k], f); } };
const sceltoDa = (u, q) => mondo.scelte.find((s) => s.autore === u && s.destinatario === q);
const blocca = (a, b) => mondo.blocchi.some((x) => x.autore === a && x.bloccato === b);
const chatTra = (a, b) => mondo.chat.find((c) => (c.da === a && c.a === b) || (c.da === b && c.a === a));
const haValore = (q, v) => mondo.pf.some(([p, x]) => p === q && x === v);

function controllaTutto(R, etichetta) {
  const tag = (s) => '[' + etichetta + '] ' + s;
  let privacy = 0, ricerche = 0, voti = 0, anonimi = 0, admin = 0, blocchi = 0;

  for (let i = 0; i < LISTA.length; i++) {
    const [u, nome, p] = LISTA[i];
    const res = R[i];
    const occhi = p.p_come && u === ADMIN ? p.p_come : (u !== ADMIN && !p.p_come ? u : null);
    const sospeso = mondo.profili[u] && mondo.profili[u].sospeso && !p.p_come;

    // nessuno vede i propri voti (neppure l'admin quando guarda con gli occhi di qualcuno)
    if (occhi && !nome.startsWith('admin_') && !sospeso) {
      if (res.r !== undefined) {
        cammina(res.r, (o) => {
          if (o.id === occhi && 'valutazione' in o) { vero(o.valutazione === null, tag(nomeDi(occhi) + ' vede la propria media in ' + nome)); privacy++; }
          if (o.id === occhi && 'valutazioni' in o) { vero(o.valutazioni === null, tag(nomeDi(occhi) + ' vede le proprie valutazioni in ' + nome)); privacy++; }
        });
        const ricevuti = new Set(mondo.valutazioni.filter((v) => v.destinatario === occhi && v.commento).map((v) => v.commento));
        for (const v of mondo.valutazioni) if (v.destinatario !== occhi) ricevuti.delete(v.commento);
        const testo = JSON.stringify(res.r);
        for (const c of ricevuti) { vero(!testo.includes(c), tag(nomeDi(occhi) + ' legge un commento ricevuto in ' + nome + ': ' + c)); privacy++; }
      }
      if (nome === 'commenti_profilo' && p.p_id === occhi) { vero(res.e === 'Le tue valutazioni le vedono solo gli altri', tag(nomeDi(occhi) + ' legge i propri commenti')); privacy++; }
    }

    // Scopri trova esattamente chi deve
    if ((nome === 'cerca_profili' || nome === 'conta_profili') && occhi && attivi.includes(occhi) && !sospeso) {
      const sel = {};
      for (const id of p.p_valori || []) {
        const v = mondo.valori.find((x) => x.id === id);
        if (!v || !v.attivo) continue;
        (sel[v.filtro_id] = sel[v.filtro_id] || []).push(id);
      }
      // le A trovano solo le B; le B non cercano
      const attesi = mondo.profili[occhi].ruolo === 'b' ? [] : attivi.filter((q) => q !== occhi && mondo.profili[q].ruolo === 'b' && mondo.profili[q].visibile && !sceltoDa(occhi, q) && !blocca(occhi, q) && !chatTra(occhi, q) &&
        Object.values(sel).every((ids) => ids.some((v) => haValore(q, v))));
      if (nome === 'conta_profili') { vero(res.r === attesi.length, tag('conta per ' + nomeDi(occhi) + ' ' + JSON.stringify(p.p_valori) + ': ' + res.r + ' invece di ' + attesi.length)); ricerche++; }
      else if (p.p_limite === 50) {
        const esclusi = p.p_escludi || [];
        const att = attesi.filter((q) => !esclusi.includes(q)).sort();
        const got = (res.r || []).map((x) => x.id).sort();
        vero(JSON.stringify(att) === JSON.stringify(got), tag('Scopri di ' + nomeDi(occhi) + ' ' + JSON.stringify(p.p_valori) + ': ' + got.map(nomeDi) + ' invece di ' + att.map(nomeDi)));
        const ordine = (res.r || []).map((x) => x.id);
        ricerche++;
        vero(new Set(ordine).size === ordine.length, tag('nessun doppione in Scopri'));
      }
    }

    // medie, fasce, commenti: giusti e anonimi
    if (nome === 'vedi_profilo' && res.r && occhi && p.p_id !== occhi) {
      const vs = mondo.valutazioni.filter((v) => v.destinatario === p.p_id);
      const V = res.r.valutazioni;
      const somma = vs.reduce((a, v) => a + v.voto, 0);
      const media = vs.length ? Math.round((somma * 10) / vs.length) / 10 : null;
      const fasce = [vs.filter((v) => v.voto >= 9).length, vs.filter((v) => v.voto >= 7 && v.voto <= 8).length,
        vs.filter((v) => v.voto >= 5 && v.voto <= 6).length, vs.filter((v) => v.voto >= 3 && v.voto <= 4).length, vs.filter((v) => v.voto <= 2).length];
      const ultimi = vs.filter((v) => v.commento).sort((a, b) => (a.aggiornato_il < b.aggiornato_il ? 1 : a.aggiornato_il > b.aggiornato_il ? -1 : b.id - a.id)).slice(0, 5);
      const okV = V && (media === null ? V.media === null : Math.abs(V.media - media) < 1e-9) && V.numero === vs.length &&
        JSON.stringify(V.fasce) === JSON.stringify(fasce) && V.commenti === vs.filter((v) => v.commento).length &&
        V.dal_vivo === vs.filter((v) => v.contatto === 'dal_vivo').length &&
        JSON.stringify(V.ultimi.map((x) => [x.id, x.voto, x.commento, x.mio, x.contatto])) === JSON.stringify(ultimi.map((v) => [v.id, v.voto, v.commento, v.autore === occhi, v.contatto]));
      vero(okV, tag('valutazioni di ' + nomeDi(p.p_id) + ' viste da ' + nomeDi(occhi) + ': ' + JSON.stringify(V).slice(0, 200)));
      vero(Math.abs((res.r.valutazione ? res.r.valutazione.media : null) - media) < 1e-9 || (media === null && res.r.valutazione.media === null), tag('media nella scheda di ' + nomeDi(p.p_id)));
      voti++;
      const mia = mondo.valutazioni.find((v) => v.autore === occhi && v.destinatario === p.p_id);
      vero(mia ? res.r.mia_valutazione && res.r.mia_valutazione.voto === mia.voto && res.r.mia_valutazione.commento === mia.commento : res.r.mia_valutazione === null,
        tag('il proprio voto a ' + nomeDi(p.p_id) + ' visto da ' + nomeDi(occhi)));
      const k = [occhi, p.p_id].sort();
      vero(res.r.posso_votare === mondo.contatti.some((c) => c.a === k[0] && c.b === k[1]), tag('può votare ' + nomeDi(p.p_id) + ' solo dopo un contatto (' + nomeDi(occhi) + ')'));
    }
    if ((nome === 'vedi_profilo' || nome === 'commenti_profilo') && res.r) {
      const elenco = nome === 'commenti_profilo' ? res.r : (res.r.valutazioni ? res.r.valutazioni.ultimi : []);
      for (const c of elenco) {
        vero(Object.keys(c).sort().join() === 'commento,contatto,data,id,mio,voto', tag('commento non anonimo: ' + Object.keys(c).join()));
        anonimi++;
      }
    }
    if (nome === 'commenti_profilo' && res.r && occhi && p.p_id !== occhi && p.p_limite === 100) {
      const att = mondo.valutazioni.filter((v) => v.destinatario === p.p_id && v.commento).length;
      vero(res.r.length === Math.min(att, 100), tag('tutti i commenti di ' + nomeDi(p.p_id) + ': ' + res.r.length + ' invece di ' + att));
    }

    // una chat la aprono solo le due persone che ci sono dentro
    if (nome === 'apri_chat' && occhi && !sospeso) {
      const c = mondo.chat.find((x) => x.id === p.p_chat);
      const dentro = c && (c.da === occhi || c.a === occhi);
      const altroSospeso = c && sospesi.includes(c.da === occhi ? c.a : c.da);
      vero(dentro && !altroSospeso ? res.r !== undefined : res.e !== undefined, tag('chat ' + p.p_chat + ' aperta da ' + nomeDi(occhi) + ': ' + JSON.stringify(res).slice(0, 120)));
      if (dentro && res.r) {
        const nascosti = mondo.messaggi.filter((m) => m.chat_id === c.id && m.nascosto && m.autore !== occhi).map((m) => m.testo);
        for (const t of nascosti) vero(!JSON.stringify(res.r).includes(t), tag(nomeDi(occhi) + ' legge un messaggio fermato dal blocco'));
      }
    }

    // solo l'admin fa l'admin; nessuno guarda con gli occhi degli altri
    if (u !== ADMIN && (nome.startsWith('admin_') || p.p_come)) {
      vero(res.e === 'Non autorizzato' || (sospeso && res.e === 'Non autorizzato'), tag(nomeDi(u) + ' chiama ' + nome + (p.p_come ? ' con gli occhi di un altro' : '') + ': ' + JSON.stringify(res).slice(0, 120)));
      admin++;
    }
    if (u === ADMIN && nome.startsWith('admin_')) vero(res.r !== undefined || (nome === 'admin_utente' && res.e), tag('admin: ' + nome + ' → ' + res.e));

    // sospesi: non entrano e non si vedono
    if (sospeso && nome !== 'elenco_filtri') vero(res.e === 'Il tuo account è sospeso' || res.e === 'Non autorizzato', tag(nomeDi(u) + ' (sospeso) usa ' + nome + ': ' + JSON.stringify(res).slice(0, 100)));
    if (occhi && !sospeso && res.r) {
      // (l'admin che guarda con gli occhi di chi è sospeso vede il suo profilo: è lui stesso)
      cammina(res.r, (o) => { if (sospesi.includes(o.id) && o.id !== occhi && 'valutazione' in o) vero(false, tag(nomeDi(occhi) + ' vede il profilo sospeso di ' + nomeDi(o.id) + ' in ' + nome)); });
    }
    if (nome === 'vedi_profilo' && occhi && sospesi.includes(p.p_id) && p.p_id !== occhi && !sospeso) vero(res.e === 'Profilo non trovato', tag('profilo sospeso aperto da ' + nomeDi(occhi)));

    // chi blocca non vede più l'altra persona
    if (occhi && !sospeso && res.r) {
      for (const b of mondo.blocchi.filter((x) => x.autore === occhi)) {
        if (['cerca_profili', 'i_miei_preferiti', 'i_miei_scartati', 'le_mie_chat'].includes(nome)) {
          const vede = JSON.stringify(res.r).includes(b.bloccato);
          vero(!vede, tag(nomeDi(occhi) + ' vede ancora ' + nomeDi(b.bloccato) + ' (bloccato) in ' + nome));
          blocchi++;
        }
        if (nome === 'i_miei_bloccati') vero(res.r.some((x) => x.id === b.bloccato) === !sospesi.includes(b.bloccato), tag(nomeDi(b.bloccato) + ' tra i bloccati di ' + nomeDi(occhi) + ' (i sospesi non si vedono)'));
        if (nome === 'vedi_profilo' && p.p_id === b.bloccato) vero(res.r.bloccato_da_me === true, tag('bloccato_da_me per ' + nomeDi(b.bloccato)));
      }
    }
  }
  console.log('    [' + etichetta + '] ' + privacy + ' controlli sui voti propri, ' + ricerche + ' ricerche, ' + voti + ' riepiloghi voti, ' +
    anonimi + ' commenti anonimi, ' + admin + ' rifiuti da admin, ' + blocchi + ' controlli su chi blocca');
}
console.log('— regole d\'oro sulle risposte');
controllaTutto(RP, 'database');
controllaTutto(RM, 'prova');

/* ---------- si vota solo dopo un contatto ---------- */
console.log('— voti solo dopo un contatto');
{
  const conosciuti = (x, y) => { const k = [x, y].sort(); return mondo.contatti.some((c) => c.a === k[0] && c.b === k[1]); };
  vero(mondo.valutazioni.every((v) => conosciuti(v.autore, v.destinatario)), 'nel mondo della prova ogni voto viene da un contatto');
  const prove = [];
  for (const u of attivi) for (const q of attivi) if (u !== q && !conosciuti(u, q)) prove.push([u, 'valuta', { p_id: q, p_voto: 7, p_commento: 'prova', p_contatto: 'dal_vivo' }]);
  const rp = await esegui(await databaseDa(mondo), prove), rm = await esegui(motoreDa(TESTO), prove);
  const rifiutati = (r) => r.every((x) => x.e && /solo chi hai conosciuto/.test(x.e));
  vero(rifiutati(rp), '[database] un voto senza contatto è sempre rifiutato');
  vero(rifiutati(rm), '[prova] un voto senza contatto è sempre rifiutato');
  console.log('    ' + prove.length + ' coppie senza contatto: voto rifiutato in tutte e due le versioni');
  const vivo = mondo.valutazioni.filter((v) => v.contatto === 'dal_vivo').length;
  console.log('    ' + mondo.contatti.length + ' contatti, ' + vivo + ' voti dal vivo e ' + (mondo.valutazioni.length - vivo) + ' solo in chat');
}

/* ---------- A e B: scrive per prima sempre la A, e sempre a una B ---------- */
console.log('— A e B: la A contatta, la B risponde');
{
  const ruolo = (x) => mondo.profili[x].ruolo;
  vero(gente.every((x) => ruolo(x) === 'a' || ruolo(x) === 'b'), 'ognuno è una A o una B');
  vero(mondo.chat.every((c) => ruolo(c.da) === 'a' && ruolo(c.a) === 'b'), 'nel mondo della prova ogni chat l\'ha aperta una A verso una B');
  vero(mondo.valutazioni.every((v) => ruolo(v.autore) !== ruolo(v.destinatario)), 'si votano solo A e B tra loro');
  vero(mondo.scelte.every((x) => ruolo(x.autore) === 'a' && ruolo(x.destinatario) === 'b'), 'solo le A scelgono, e solo tra le B');
  const prove = [];
  for (const u of attivi) for (const q of attivi) {
    if (u === q || chatTra(u, q) || blocca(u, q)) continue;
    if (ruolo(u) === 'b' || ruolo(q) === 'a') prove.push([u, 'richiedi_chat', { p_id: q, p_testo: 'Ciao' }]);
  }
  const rp = await esegui(await databaseDa(mondo), prove), rm = await esegui(motoreDa(TESTO), prove);
  const ok = (r) => r.every((x, i) => x.e && (ruolo(prove[i][0]) === 'b' ? /Scrivono per prime solo le A/ : /solo alle B/).test(x.e));
  vero(ok(rp), '[database] una B non scrive mai per prima, una A non scrive a un\'altra A');
  vero(ok(rm), '[prova] una B non scrive mai per prima, una A non scrive a un\'altra A');
  const vetrine = attivi.filter((x) => ruolo(x) === 'b').map((x) => [x, 'la_mia_vetrina', {}]).concat(attivi.filter((x) => ruolo(x) === 'a').map((x) => [x, 'la_mia_vetrina', {}]));
  const vp = await esegui(await databaseDa(mondo), vetrine), vm = await esegui(motoreDa(TESTO), vetrine);
  const dv = vp.map((x, i) => (JSON.stringify(norm(x)) === JSON.stringify(norm(vm[i])) ? null : JSON.stringify(x).slice(0, 300) + ' ≠ ' + JSON.stringify(vm[i]).slice(0, 300))).filter(Boolean);
  vero(!dv.length, 'la vetrina è uguale nelle due versioni ' + (dv[0] || ''));
  vero(vp.every((x, i) => (ruolo(vetrine[i][0]) === 'b' ? x.r && x.r.piu_cercate.length > 0 : /vetrina è per le B/.test(x.e))), 'ogni B ha la sua vetrina, le A no');
  console.log('    ' + prove.length + ' richieste fuori regola rifiutate in tutte e due le versioni, ' + vetrine.length + ' vetrine');
}

/* ---------- chi è bloccato vede tutto come prima ---------- */
console.log('— blocco invisibile: chi è bloccato vede tutto identico, con e senza il blocco');
for (const b of mondo.blocchi) {
  const senza = JSON.parse(TESTO);
  senza.blocchi = senza.blocchi.filter((x) => !(x.autore === b.autore && x.bloccato === b.bloccato));
  const L = letture(b.bloccato);
  const conMot = (await esegui(motoreDa(TESTO), L)).map(norm), senzaMot = (await esegui(motoreDa(JSON.stringify(senza)), L)).map(norm);
  const conPg = (await esegui(await databaseDa(mondo), L)).map(norm), senzaPg = (await esegui(await databaseDa(senza), L)).map(norm);
  const diff = (x, y) => x.map((r, i) => (JSON.stringify(r) === JSON.stringify(y[i]) ? null : L[i][1] + ' ' + JSON.stringify(norm(L[i][2])))).filter(Boolean);
  const dm = diff(conMot, senzaMot), dp = diff(conPg, senzaPg);
  vero(dm.length === 0, '[prova] ' + nomeDi(b.bloccato) + ' si accorge del blocco di ' + nomeDi(b.autore) + ' in: ' + dm.slice(0, 3).join(' | '));
  vero(dp.length === 0, '[database] ' + nomeDi(b.bloccato) + ' si accorge del blocco di ' + nomeDi(b.autore) + ' in: ' + dp.slice(0, 3).join(' | '));
  console.log('    ' + nomeDi(b.autore) + ' blocca ' + nomeDi(b.bloccato) + ': ' + L.length + ' risposte confrontate, ' + (dm.length + dp.length ? 'DIFFERENZE' : 'identiche'));
}

console.log('\n' + (ko ? '✗ ' + ko + ' controlli falliti, ' : '✓ ') + ok + ' controlli passati');
process.exit(ko ? 1 : 0);
