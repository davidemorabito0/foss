// Prove di A2B. Si lanciano con:   cd a2b/test && npm install && node prova.mjs
//  1. il copione gira sul database vero (Postgres in memoria, con sql/a2b.sql)
//  2. lo stesso copione gira sul motore della modalità prova (js/motore-prova.js)
//  3. si confrontano tutte le risposte: devono essere identiche
//  4. controlli di sicurezza che si possono fare solo sul database
import { createRequire } from 'module';
import { copione } from './copione.mjs';
import { registrato, databaseVero } from './strumenti.mjs';

const require = createRequire(import.meta.url);
const Motore = require('../js/motore-prova.js');

let ok = 0, ko = 0;
const vero = (nome) => (cond, cosa) => {
  if (cond) ok++;
  else { ko++; console.log('  ✗ [' + nome + '] ' + cosa); }
};

function motoreProva() {
  const m = Motore.crea({});
  m.limiteIscrizioni(null); // come nel database delle prove: il limite si prova a parte
  return {
    nuovo: async (email) => m.nuovoUtente(email),
    rendiAdmin: async (id) => m.rendiAdmin(id),
    conosci: async (x, y) => m.conosci(x, y),
    passa: async (secondi) => m.passa(secondi),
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
await nega(G, 'select * from interno.contatti', 'leggere i contatti direttamente');
await nega(G, 'insert into interno.contatti (a, b) select id, id from interno.profili limit 1', 'inventarsi un contatto per poter votare');
await nega(G, 'delete from interno.richieste', 'azzerare il conteggio delle richieste');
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
s(pubbliche.join() === 'segnala_esterno', 'a chi non ha fatto l\'accesso è aperto solo il modulo per segnalare contenuti illegali: ' + pubbliche.join(', '));
s(interne.length === 0, 'nessuna funzione interna chiamabile: ' + interne.join(', '));
const delMotore = mp.motore.funzioni.slice().sort();
s(aperte.join() === delMotore.join(), 'le funzioni chiamabili sono esattamente quelle dell\'app (' + aperte.length + ')' +
  (aperte.join() === delMotore.join() ? '' : '\n      database: ' + aperte.join(', ') + '\n      prova:    ' + delMotore.join(', ')));

console.log('\n' + (ko ? '✗ ' + ko + ' controlli falliti, ' : '✓ ') + ok + ' controlli passati');
process.exit(ko ? 1 : 0);
