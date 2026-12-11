// Strumenti comuni alle prove: il database vero in memoria (Postgres con sql/a2b.sql),
// il modo di chiamare le funzioni come una certa persona e il confronto delle risposte.
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';

export const leggi = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

export const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}(:?\d{2})?)$/;
export function normalizzatore(etichette) {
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
export function registrato(X) {
  const etichette = [];
  const norm = normalizzatore(etichette);
  const registro = [];
  return {
    registro,
    async nuovo(email) { const id = await X.nuovo(email); etichette.push([id, 'U' + (etichette.length + 1)]); return id; },
    rendiAdmin: (id) => X.rendiAdmin(id),
    conosci: (x, y) => X.conosci(x, y),
    passa: (secondi) => X.passa(secondi),
    async chiama(u, nome, p) {
      const voce = { chi: norm(u), nome, parametri: norm(p) };
      registro.push(voce);
      try { const r = await X.chiama(u, nome, p); voce.risposta = norm(r); return r; }
      catch (e) { voce.errore = e.message; throw e; }
    }
  };
}

export function serializza(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return '{' + v.map((x) => (x === null ? 'NULL' : '"' + String(x).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"')).join(',') + '}';
  return String(v);
}

export async function databaseVero() {
  const db = new PGlite();
  await db.exec(leggi('./supabase-finto.sql'));
  const sql = leggi('../sql/a2b.sql');
  await db.exec(sql);
  await db.exec(sql); // si deve poter rilanciare senza errori
  // nelle prove si creano tante persone di colpo: il limite di iscrizioni si prova a parte (nel copione)
  await db.exec("update interno.impostazioni set valore = null where chiave = 'limite_iscrizioni'");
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
    async conosci(x, y) { await db.query('insert into interno.contatti (a, b) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [x, y]); },
    // il tempo passa: messaggi e attese dei codici vanno indietro di tot secondi
    async passa(secondi) {
      await db.query("update interno.messaggi set creato_il = creato_il - make_interval(secs => $1), visto_il = visto_il - make_interval(secs => $1)", [secondi]);
      await db.query("update interno.codici_chat set attesa_fino = attesa_fino - make_interval(secs => $1) where attesa_fino is not null", [secondi]);
      await db.query("update auth.users set created_at = created_at - make_interval(secs => $1)", [secondi]);
    },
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

