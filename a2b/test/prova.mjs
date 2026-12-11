// Prove di A2B. Si lanciano con:   cd a2b/test && npm install && node prova.mjs
//  1. il copione gira sul database vero (Postgres in memoria, con sql/a2b.sql)
//  2. lo stesso copione gira sul motore della modalità prova (js/motore-prova.js)
//  3. si confrontano tutte le risposte: devono essere identiche
//  4. controlli di sicurezza che si possono fare solo sul database
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import { createRequire } from 'module';
import { copione } from './copione.mjs';

const require = createRequire(import.meta.url);
const Motore = require('../js/motore-prova.js');
const leggi = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

let ok = 0, ko = 0;
const vero = (nome) => (cond, cosa) => {
  if (cond) ok++;
  else { ko++; console.log('  ✗ [' + nome + '] ' + cosa); }
};

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}(:?\d{2})?)$/;
function normalizzatore(etichette) {
  const norm = (v) => {
    if (v === null || v === undefined) return null;
    if (typeof v === 'bigint') return Number(v);
    if (typeof v === 'string') {
      if (ISO.test(v)) return 'T';
      let s = v;
      for (const [id, et] of etichette) s = s.split(id).join(et);
      return s;
    }
    if (Array.isArray(v)) return v.map(norm);
    if (typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v).sort()) o[k] = norm(v[k]);
      return o;
    }
    return v;
  };
  return norm;
}

// Avvolge un adattatore: registra ogni chiamata con la sua risposta (o il suo errore), già normalizzata.
function registrato(X) {
  const etichette = [];
  const norm = normalizzatore(etichette);
  const registro = [];
  return {
    registro,
    async nuovo(email) { const id = await X.nuovo(email); etichette.push([id, 'U' + (etichette.length + 1)]); return id; },
    rendiAdmin: (id) => X.rendiAdmin(id),
    async chiama(u, nome, p) {
      const voce = { chi: norm(u), nome, parametri: norm(p) };
      registro.push(voce);
      try { const r = await X.chiama(u, nome, p); voce.risposta = norm(r); return r; }
      catch (e) { voce.errore = e.message; throw e; }
    }
  };
}

function serializza(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return '{' + v.map((x) => (x === null ? 'NULL' : '"' + String(x).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"')).join(',') + '}';
  return String(v);
}

async function databaseVero() {
  const db = new PGlite();
  await db.exec(leggi('./supabase-finto.sql'));
  const sql = leggi('../sql/a2b.sql');
  await db.exec(sql);
  await db.exec(sql); // si deve poter rilanciare senza errori
  const firme = {};
  const righe = (await db.query(`select p.proname as nome, p.proargnames as nomi, format_type(p.prorettype, null) as ritorno,
      (select array_agg(format_type(t, null) order by i) from unnest(p.proargtypes) with ordinality as x(t, i)) as tipi
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows;
  for (const r of righe) firme[r.nome] = r;
  async function come(utente, fai) {
    await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify({ sub: utente, role: 'authenticated' })}', false); set role ${utente ? 'authenticated' : 'anon'};`);
    try { return await fai(); } finally { await db.exec('reset role'); }
  }
  return {
    db, come, firme,
    async nuovo(email) {
      const id = (await db.query('select gen_random_uuid() as id')).rows[0].id;
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email]);
      return id;
    },
    async rendiAdmin(id) { await db.query('insert into interno.amministratori (utente_id) values ($1)', [id]); },
    async chiama(utente, nome, p) {
      const f = firme[nome];
      if (!f) throw new Error('funzione sconosciuta: ' + nome);
      const args = [], valori = [];
      for (const [k, v] of Object.entries(p || {})) {
        const i = (f.nomi || []).indexOf(k);
        if (i < 0) throw new Error(nome + ': parametro sconosciuto ' + k);
        valori.push(serializza(v));
        args.push(`${k} => $${valori.length}::${f.tipi[i]}`);
      }
      const r = await come(utente, () => db.query(`select public.${nome}(${args.join(', ')}) as r`, valori));
      if (f.ritorno === 'void') return null;
      const x = r.rows[0].r;
      return typeof x === 'bigint' ? Number(x) : x;
    }
  };
}

function motoreProva() {
  const m = Motore.crea({});
  return {
    nuovo: async (email) => m.nuovoUtente(email),
    rendiAdmin: async (id) => m.rendiAdmin(id),
    chiama: async (u, nome, p) => m.chiama(nome, p, u),
    motore: m
  };
}

/* ---------- 1. database ---------- */
console.log('— database (Postgres con sql/a2b.sql)');
const pg = await databaseVero();
const regPg = registrato(pg);
const idPg = await copione(regPg, vero('database'));

/* ---------- 2. motore della prova ---------- */
console.log('— motore della modalità prova');
const mp = motoreProva();
const regMp = registrato(mp);
await copione(regMp, vero('prova'));

/* ---------- 3. confronto ---------- */
console.log('— confronto: le due versioni devono rispondere allo stesso modo');
const diff = [];
const n = Math.max(regPg.registro.length, regMp.registro.length);
for (let i = 0; i < n; i++) {
  const a = JSON.stringify(regPg.registro[i]), b = JSON.stringify(regMp.registro[i]);
  if (a !== b) diff.push([i, a, b]);
}
vero('confronto')(regPg.registro.length === regMp.registro.length, 'stesso numero di chiamate (' + regPg.registro.length + ' / ' + regMp.registro.length + ')');
vero('confronto')(diff.length === 0, diff.length + ' risposte diverse');
for (const [i, a, b] of diff.slice(0, 6)) {
  console.log('    #' + i + '\n      database: ' + (a || '').slice(0, 700) + '\n      prova:    ' + (b || '').slice(0, 700));
}
console.log('    ' + regPg.registro.length + ' chiamate confrontate');

/* ---------- 4. sicurezza del database ---------- */
console.log('— sicurezza: le tabelle non si leggono, le funzioni interne non si chiamano');
const s = vero('sicurezza');
const nega = async (utente, sql, cosa, p) => {
  try { await pg.come(utente, () => pg.db.query(sql, p || [])); s(false, cosa + ' (doveva essere vietato)'); }
  catch (e) { s(/permission denied/.test(e.message), cosa + ' → ' + e.message); }
};
const G = idPg.giulia;
await nega(G, 'select * from interno.valutazioni', 'leggere le valutazioni direttamente');
await nega(G, 'select * from interno.profili', 'leggere i profili direttamente');
await nega(G, 'select * from interno.blocchi', 'leggere i blocchi direttamente');
await nega(G, 'select * from interno.messaggi', 'leggere i messaggi direttamente');
await nega(G, 'select interno.valutazione($1::uuid)', 'chiamare la funzione interna della media sul proprio profilo', [G]);
await nega(G, 'select interno.riepilogo($1::uuid, $1::uuid)', 'chiamare il riepilogo interno', [G]);
await nega(G, "update interno.profili set sospeso = false", 'modificare i profili direttamente');
await nega(G, "insert into interno.amministratori (utente_id) values (auth.uid())", 'farsi amministratore da sé');
await nega(G, "insert into public.avvisi (utente, tipo) values (auth.uid(), 'x')", 'scrivere avvisi');
await nega(null, 'select public.cerca_profili()', 'chi non ha fatto l\'accesso non chiama niente');
await nega(null, 'select public.io_profilo()', 'nemmeno il proprio profilo');
const propri = (await pg.db.query('select count(*)::int as n from public.avvisi where utente = $1', [G])).rows[0].n;
const visti = (await pg.come(G, () => pg.db.query('select count(*)::int as n, count(*) filter (where utente <> auth.uid())::int as altri from public.avvisi'))).rows[0];
s(visti.n === propri && visti.altri === 0, 'ognuno vede solo i propri avvisi (' + visti.n + ')');
const aperte = (await pg.db.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
  and has_function_privilege('authenticated', p.oid, 'execute') order by 1`)).rows.map((r) => r.proname);
const pubbliche = (await pg.db.query(`select p.proname from pg_proc p where p.pronamespace in ('public'::regnamespace, 'interno'::regnamespace)
  and has_function_privilege('anon', p.oid, 'execute')`)).rows.map((r) => r.proname);
const interne = (await pg.db.query(`select p.proname from pg_proc p where p.pronamespace = 'interno'::regnamespace
  and has_function_privilege('authenticated', p.oid, 'execute')`)).rows.map((r) => r.proname);
s(pubbliche.length === 0, 'nessuna funzione aperta a chi non ha fatto l\'accesso: ' + pubbliche.join(', '));
s(interne.length === 0, 'nessuna funzione interna chiamabile: ' + interne.join(', '));
const delMotore = mp.motore.funzioni.slice().sort();
s(aperte.join() === delMotore.join(), 'le funzioni chiamabili sono esattamente quelle dell\'app (' + aperte.length + ')' +
  (aperte.join() === delMotore.join() ? '' : '\n      database: ' + aperte.join(', ') + '\n      prova:    ' + delMotore.join(', ')));

console.log('\n' + (ko ? '✗ ' + ko + ' controlli falliti, ' : '✓ ') + ok + ' controlli passati');
process.exit(ko ? 1 : 0);
