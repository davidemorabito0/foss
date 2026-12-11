// Prova di carico: tante persone iscritte, tanti voti, tante chat. Quanto ci mettono le funzioni?
// Si lancia con:   cd a2b/test && node carico.mjs [persone]
// Il database in memoria è più lento di un Postgres vero (Supabase): i tempi reali sono più bassi.
import { databaseVero } from './strumenti.mjs';

const N = Number(process.argv[2]) || 20000;
const VOTI = N * 15, SWIPE = N * 10, CHAT = Math.round(N * 1.5), MSG = CHAT * 5;
const pg = await databaseVero();
const q = (sql, p) => pg.db.query(sql, p || []);
const t0 = Date.now();
const passo = async (cosa, sql) => { const t = Date.now(); await pg.db.exec(sql); console.log('    ' + cosa + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)'); };

console.log('— preparo ' + N.toLocaleString('it') + ' persone');
await passo('persone', `
  create table gente as select n, gen_random_uuid() as id from generate_series(1, ${N}) n;
  create unique index on gente (n);
  insert into auth.users (id, email) select id, 'persona' || n || '@prova.it' from gente;
  insert into interno.profili (id, nome, anno, ruolo, descrizione, foto, completo, visibile, ultimo_accesso)
    select id, 'Persona ' || n, 1975 + (n % 30), case when n % 2 = 0 then 'b' else 'a' end, 'Descrizione della persona ' || n, array['gen:ritratto:' || n],
           true, n % 50 <> 0, now() - (n || ' minutes')::interval from gente;
  insert into interno.profili_filtri (profilo_id, valore_id) select id, 1 + (n % 3) from gente;`);
await passo(VOTI.toLocaleString('it') + ' valutazioni', `
  insert into interno.valutazioni (autore, destinatario, voto, commento, aggiornato_il)
  select ga.id, gb.id, 1 + (x.a + x.b) % 10, case when (x.a + x.b) % 3 = 0 then 'Commento ' || x.a || ' su ' || x.b else '' end,
         now() - ((x.a % 1000) || ' hours')::interval
  from (select 1 + floor(random() * ${N})::int as a, 1 + floor(random() * ${N})::int as b from generate_series(1, ${VOTI})) x
  join gente ga on ga.n = x.a join gente gb on gb.n = x.b where x.a <> x.b
  on conflict do nothing;
  insert into interno.valutazioni (autore, destinatario, voto, commento)
  select g.id, (select id from gente where n = 1), 1 + g.n % 10, 'Voto popolare ' || g.n from gente g where g.n between 2 and 5001
  on conflict do nothing;`);
await passo(SWIPE.toLocaleString('it') + ' swipe', `
  insert into interno.scelte (autore, destinatario, tipo)
  select ga.id, gb.id, case when x.a % 2 = 0 then 'preferito' else 'scartato' end
  from (select 1 + floor(random() * ${N})::int as a, 1 + floor(random() * ${N})::int as b from generate_series(1, ${SWIPE})) x
  join gente ga on ga.n = x.a join gente gb on gb.n = x.b where x.a <> x.b
  on conflict do nothing;`);
await passo(CHAT.toLocaleString('it') + ' chat e ' + MSG.toLocaleString('it') + ' messaggi', `
  insert into interno.chat (da, a, stato)
  select distinct on (least(ga.id, gb.id), greatest(ga.id, gb.id)) ga.id, gb.id, case when x.a % 3 = 0 then 'in_attesa' else 'attiva' end
  from (select 1 + floor(random() * ${N})::int as a, 1 + floor(random() * ${N})::int as b from generate_series(1, ${CHAT}) union all
        select 2, 3 + s from generate_series(1, 400) s) x
  join gente ga on ga.n = x.a join gente gb on gb.n = x.b where x.a <> x.b
  on conflict do nothing;
  insert into interno.messaggi (chat_id, autore, testo, creato_il)
  select c.id, case when s % 2 = 0 then c.da else c.a end, 'Messaggio ' || s, now() - ((60 - s) || ' minutes')::interval
  from interno.chat c, generate_series(1, 5) s;
  insert into interno.blocchi (autore, bloccato)
  select ga.id, gb.id from (select 1 + floor(random() * ${N})::int as a, 1 + floor(random() * ${N})::int as b from generate_series(1, ${Math.round(N / 5)})) x
  join gente ga on ga.n = x.a join gente gb on gb.n = x.b where x.a <> x.b on conflict do nothing;
  analyze;`);
const conta = (await q(`select (select count(*) from interno.profili)::int p, (select count(*) from interno.valutazioni)::int v,
  (select count(*) from interno.scelte)::int s, (select count(*) from interno.chat)::int c, (select count(*) from interno.messaggi)::int m,
  (select count(*) from interno.blocchi)::int b`)).rows[0];
console.log('    pronto in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s: ' + JSON.stringify(conta));

const id = async (n) => (await q('select id from gente where n = $1', [n])).rows[0].id;
const POPOLARE = await id(1), INDAFFARATO = await id(2), QUALUNQUE = await id(777);
const ADMIN = await id(3);
await q('insert into interno.amministratori (utente_id) values ($1)', [ADMIN]);
const unaChat = (await q('select id from interno.chat where da = $1 or a = $1 order by id limit 1', [INDAFFARATO])).rows[0].id;

const misura = async (cosa, u, nome, p, limite) => {
  const tempi = [];
  let r;
  for (let i = 0; i < 5; i++) { const t = performance.now(); r = await pg.chiama(u, nome, p); tempi.push(performance.now() - t); }
  tempi.sort((a, b) => a - b);
  const ms = tempi[2];
  const n = Array.isArray(r) ? r.length + ' risultati' : typeof r === 'number' ? r.toLocaleString('it') : '';
  console.log('    ' + (ms > limite ? '⚠ ' : '✓ ') + cosa.padEnd(52) + String(Math.round(ms)).padStart(6) + ' ms  ' + n);
  return ms;
};

console.log('— tempi (mediana di 5 prove)');
await misura('Scopri, senza filtri (20 schede)', QUALUNQUE, 'cerca_profili', {}, 300);
await misura('Scopri, solo «Femmina» (20 schede)', QUALUNQUE, 'cerca_profili', { p_valori: [2] }, 300);
await misura('Scopri, «Maschio» o «Altro» (50 schede)', QUALUNQUE, 'cerca_profili', { p_valori: [1, 3], p_limite: 50 }, 300);
await misura('Conta le persone trovate', QUALUNQUE, 'conta_profili', { p_valori: [2] }, 300);
await misura('Profilo di chi ha 5.000 voti', QUALUNQUE, 'vedi_profilo', { p_id: POPOLARE }, 150);
await misura('Commenti di chi ha 5.000 voti (pagina 3)', QUALUNQUE, 'commenti_profilo', { p_id: POPOLARE, p_offset: 40 }, 150);
await misura('Elenco chat di chi ne ha 400', INDAFFARATO, 'le_mie_chat', {}, 300);
await misura('Apri una chat', INDAFFARATO, 'apri_chat', { p_chat: unaChat }, 100);
await misura('Preferiti', QUALUNQUE, 'i_miei_preferiti', {}, 100);
await misura('Il mio profilo', QUALUNQUE, 'io_profilo', {}, 100);
await misura('Dai un voto', QUALUNQUE, 'valuta', { p_id: POPOLARE, p_voto: 8, p_commento: 'ok' }, 100);
await misura('Admin: riepilogo', ADMIN, 'admin_riepilogo', {}, 1000);
await misura('Admin: cerca persone «persona12»', ADMIN, 'admin_utenti', { p_cerca: 'persona12' }, 1000);
await misura('Admin: scheda di chi ha 5.000 voti', ADMIN, 'admin_utente', { p_id: POPOLARE }, 1000);
await misura('Admin: chat con un blocco', ADMIN, 'admin_elenco_chat', { p_stato: 'bloccata' }, 1000);
await misura('Admin: ultime valutazioni', ADMIN, 'admin_elenco_valutazioni', {}, 1000);
