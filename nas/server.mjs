// FOSS.chat — il server dei media sul NAS.
// Riceve foto, vocali, video e documenti della chat e li consegna. Nessuna libreria.
//
//   POST /carica/<conv>/<nome>     con il token di FOSS: solo chi e' nella chat puo' caricare
//   GET  /f/<scad>.<firma>/<conv>/<nome>  l'indirizzo del file: senza la firma giusta non si apre, e dura 7 giorni
//   POST /firma                    con il token di FOSS: indirizzi nuovi (7 giorni) per i file che chi chiede puo' vedere
//   GET  /salute                   per vedere se e' acceso
// v2 (FOSS v104): i link scadono dopo 7 giorni. L'app ne chiede di nuovi da sola, solo per chi e' ancora nella chat
// (o ha ricevuto il file inoltrato): chi esce da una chat, o chi ha solo un link vecchio, non apre piu' niente.
//
// I file stanno in DATI/<conv>/<nome>; accanto, <nome>.tipo col tipo del file.
// La chiave delle firme la crea da solo al primo avvio (DATI/.segreto) e non esce mai dal NAS.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const DATI = process.env.DATI || '/data';
const PORTA = Number(process.env.PORTA || 8080);
const SUPA = (process.env.SUPABASE_URL || 'https://suqpteanvnvvmfujlevi.supabase.co').replace(/\/$/, '');
const CHIAVE = process.env.SUPABASE_KEY || 'sb_publishable_f5Kjp6NHT9yTxr1bhWJjhg_4y72V-Kj';
const PUBBLICO = (process.env.PUBBLICO || 'https://media.foss.team').replace(/\/$/, '');
const ORIGINI = (process.env.ORIGINI || 'https://foss.team').split(',').map((s) => s.trim()).filter(Boolean);
const MASSIMO = Number(process.env.MASSIMO_MB || 2048) * 1024 * 1024;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NOME = /^[A-Za-z0-9._-]{1,120}$/;
const TIPO = /^[a-z0-9.+-]{1,40}\/[a-z0-9.+-]{1,80}$/i;

fs.mkdirSync(DATI, { recursive: true });
const fileSegreto = path.join(DATI, '.segreto');
if (!fs.existsSync(fileSegreto)) fs.writeFileSync(fileSegreto, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const SEGRETO = fs.readFileSync(fileSegreto, 'utf8').trim();

const GIORNI = Number(process.env.GIORNI_LINK || 7);
const firma = (conv, nome, scad) => crypto.createHmac('sha256', SEGRETO).update(conv + '/' + nome + '/' + scad).digest('hex').slice(0, 40);
/* la scadenza e' arrotondata alla mezzanotte (UTC): nello stesso giorno il link e' sempre lo stesso, cosi' il browser lo tiene in memoria */
function linkFirmato(conv, nome) {
  const giorno = 86400;
  const scad = (Math.floor(Date.now() / 1000 / giorno) + 1 + GIORNI) * giorno;
  return PUBBLICO + '/f/' + scad.toString(36) + '.' + firma(conv, nome, scad) + '/' + conv + '/' + nome;
}
/* torna i secondi che restano, o 0 se la firma e' sbagliata o scaduta (i link vecchi senza scadenza non valgono piu') */
const firmaOk = (f, conv, nome) => {
  const m = /^([0-9a-z]{1,10})\.([0-9a-f]{40})$/.exec(String(f));
  if (!m) return 0;
  const scad = parseInt(m[1], 36), resto = scad - Math.floor(Date.now() / 1000);
  if (!(resto > 0) || resto > (GIORNI + 2) * 86400) return 0;
  const a = Buffer.from(m[2]), b = Buffer.from(firma(conv, nome, scad));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? resto : 0;
};
const nomeOk = (n) => NOME.test(n) && !n.startsWith('.') && !n.endsWith('.tipo');

function intestazioni(req, extra = {}) {
  const o = req.headers.origin;
  // Vary sempre: la stessa risposta cambia a seconda di chi la chiede (con o senza Origin). Senza, il browser
  // riusava la copia presa da <img>/<audio> (senza permessi CORS) per i download, che fallivano.
  const h = { 'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin', ...extra };
  if (o && ORIGINI.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Vary'] = 'Origin';
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, Cache-Control';
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Expose-Headers'] = 'Content-Length, Content-Range, Accept-Ranges';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
function json(req, res, stato, o) {
  res.writeHead(stato, intestazioni(req, { 'Content-Type': 'application/json' }));
  res.end(JSON.stringify(o));
}

// chi sei e se sei nella chat: lo chiedo a Supabase col tuo stesso token (valgono le sue regole)
const cacheMembri = new Map();
async function puoCaricare(token, conv) {
  const k = crypto.createHash('sha256').update(token + '|' + conv).digest('hex');
  const c = cacheMembri.get(k);
  if (c && c.scade > Date.now()) return c.ok;
  const h = { apikey: CHIAVE, Authorization: 'Bearer ' + token };
  let ok = false;
  try {
    const io = await chiE(token);
    if (io) {
      const r = await fetch(SUPA + '/rest/v1/chat_membri?select=conv_id&conv_id=eq.' + conv + '&utente_id=eq.' + io, { headers: h });
      ok = r.ok && (await r.json()).length === 1;
    }
  } catch { ok = false; }
  cacheMembri.set(k, { ok, scade: Date.now() + (ok ? 5 * 60000 : 15000) });
  if (cacheMembri.size > 2000) cacheMembri.clear();
  return ok;
}

// chi e' il titolare del token (in memoria per 5 minuti)
const cacheUtenti = new Map();
async function chiE(token) {
  const k = crypto.createHash('sha256').update(token).digest('hex');
  const c = cacheUtenti.get(k);
  if (c && c.scade > Date.now()) return c.id;
  let id = null;
  try {
    const u = await fetch(SUPA + '/auth/v1/user', { headers: { apikey: CHIAVE, Authorization: 'Bearer ' + token } });
    if (u.ok) { const x = (await u.json())?.id; if (x && UUID.test(x)) id = x; }
  } catch { id = null; }
  cacheUtenti.set(k, { id, scade: Date.now() + (id ? 5 * 60000 : 15000) });
  if (cacheUtenti.size > 2000) cacheUtenti.clear();
  return id;
}
// puo' vedere il file? se e' nella chat dove e' stato caricato, oppure se fra i messaggi che vede
// (le regole di Supabase decidono, col suo stesso token) ce n'e' uno con questo file: per esempio un inoltro
const cacheVede = new Map();
async function puoVedere(token, conv, nome) {
  if (await puoCaricare(token, conv)) return true;
  const k = crypto.createHash('sha256').update(token + '|' + conv + '/' + nome).digest('hex');
  const c = cacheVede.get(k);
  if (c && c.scade > Date.now()) return c.ok;
  let ok = false;
  try {
    const q = encodeURIComponent('*/' + conv + '/' + nome);
    const r = await fetch(SUPA + '/rest/v1/chat_messaggi?select=id&limit=1&media->>url=like.' + q,
      { headers: { apikey: CHIAVE, Authorization: 'Bearer ' + token } });
    ok = r.ok && (await r.json()).length === 1;
  } catch { ok = false; }
  cacheVede.set(k, { ok, scade: Date.now() + (ok ? 5 * 60000 : 15000) });
  if (cacheVede.size > 5000) cacheVede.clear();
  return ok;
}
async function leggiJson(req, max) {
  let n = 0; const pezzi = [];
  for await (const b of req) { n += b.length; if (n > max) throw new Error('troppo'); pezzi.push(b); }
  return JSON.parse(Buffer.concat(pezzi).toString('utf8') || '{}');
}
// indirizzi nuovi per una lista di file (al massimo 200 per volta)
async function rifirma(req, res) {
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !(await chiE(token))) return json(req, res, 401, { error: 'serve l\'accesso a FOSS' });
  let corpo;
  try { corpo = await leggiJson(req, 200000); } catch { return json(req, res, 400, { error: 'richiesta non valida' }); }
  const lista = Array.isArray(corpo.u) ? corpo.u.slice(0, 200) : [];
  const fuori = {};
  await Promise.all(lista.map(async (u) => {
    try {
      const x = new URL(String(u));
      if (x.origin !== new URL(PUBBLICO).origin) return;
      const p = x.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (p.length !== 4 || p[0] !== 'f' || !UUID.test(p[2]) || !nomeOk(p[3])) return;
      if (!fs.existsSync(path.join(DATI, p[2], p[3]))) return;
      if (await puoVedere(token, p[2], p[3])) fuori[u] = linkFirmato(p[2], p[3]);
    } catch { /* indirizzo rotto: lo salto */ }
  }));
  json(req, res, 200, { u: fuori, giorni: GIORNI });
}

async function carica(req, res, conv, nome) {
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return json(req, res, 401, { error: 'serve l\'accesso a FOSS' });
  const lung = Number(req.headers['content-length'] || 0);
  if (lung > MASSIMO) return json(req, res, 413, { error: 'il file è troppo grande' });
  if (!(await puoCaricare(token, conv))) return json(req, res, 403, { error: 'non fai parte di questa chat' });
  const cartella = path.join(DATI, conv);
  const dest = path.join(cartella, nome);
  await fsp.mkdir(cartella, { recursive: true });
  if (fs.existsSync(dest)) return json(req, res, 409, { error: 'esiste già un file con questo nome' });
  const tmp = path.join(cartella, '.' + nome + '.' + crypto.randomBytes(4).toString('hex') + '.parte');
  let scritti = 0, troppo = false;
  await new Promise((fatto, errore) => {
    const out = fs.createWriteStream(tmp, { flags: 'wx' });
    req.on('data', (b) => {
      scritti += b.length;
      if (scritti > MASSIMO && !troppo) { troppo = true; req.unpipe(out); out.destroy(); req.resume(); fatto(); }
    });
    req.pipe(out);
    out.on('finish', fatto);
    out.on('error', errore);
    req.on('aborted', () => { out.destroy(); errore(new Error('interrotto')); });
  }).catch(() => { troppo = troppo || 'rotto'; });
  if (troppo || (lung && scritti !== lung)) {
    await fsp.rm(tmp, { force: true });
    return json(req, res, troppo === true ? 413 : 400, { error: troppo === true ? 'il file è troppo grande' : 'caricamento interrotto' });
  }
  const tipo = String(req.headers['content-type'] || '').split(';')[0].trim();
  await fsp.writeFile(dest + '.tipo', TIPO.test(tipo) ? tipo : 'application/octet-stream');
  await fsp.rename(tmp, dest);
  json(req, res, 200, { url: linkFirmato(conv, nome), byte: scritti });
}

async function consegna(req, res, conv, nome, resto) {
  const dest = path.join(DATI, conv, nome);
  let st;
  try { st = await fsp.stat(dest); } catch { return json(req, res, 404, { error: 'file non trovato' }); }
  if (!st.isFile()) return json(req, res, 404, { error: 'file non trovato' });
  let tipo = 'application/octet-stream';
  try { const t = (await fsp.readFile(dest + '.tipo', 'utf8')).trim(); if (TIPO.test(t)) tipo = t; } catch { /* senza tipo */ }
  // le immagini, i video e l'audio si vedono nella pagina; tutto il resto si scarica
  const inPagina = /^(image\/(jpeg|png|webp|gif|avif|heic)|video\/|audio\/)/i.test(tipo);
  const base = {
    'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=' + Math.max(0, Math.min(resto || 0, 31536000)),
    'Content-Disposition': (inPagina ? 'inline' : 'attachment') + '; filename="' + nome + '"',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Last-Modified': st.mtime.toUTCString(),
  };
  const r = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
  if (r && (r[1] || r[2])) {
    let da = r[1] ? Number(r[1]) : st.size - Number(r[2]);
    let a = r[1] ? (r[2] ? Number(r[2]) : st.size - 1) : st.size - 1;
    da = Math.max(0, da); a = Math.min(a, st.size - 1);
    if (da > a || da >= st.size) {
      res.writeHead(416, intestazioni(req, { 'Content-Range': 'bytes */' + st.size }));
      return res.end();
    }
    res.writeHead(206, intestazioni(req, { ...base, 'Content-Range': 'bytes ' + da + '-' + a + '/' + st.size, 'Content-Length': a - da + 1 }));
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(dest, { start: da, end: a }).pipe(res);
  }
  res.writeHead(200, intestazioni(req, { ...base, 'Content-Length': st.size }));
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(dest).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://nas');
    const p = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (req.method === 'OPTIONS') { res.writeHead(204, intestazioni(req)); return res.end(); }
    if (req.method === 'GET' && u.pathname === '/salute') return json(req, res, 200, { ok: true, servizio: 'FOSS.chat media' });
    if (req.method === 'POST' && p.length === 3 && p[0] === 'carica' && UUID.test(p[1]) && nomeOk(p[2])) return await carica(req, res, p[1], p[2]);
    if (req.method === 'POST' && p.length === 1 && p[0] === 'firma') return await rifirma(req, res);
    if ((req.method === 'GET' || req.method === 'HEAD') && p.length === 4 && p[0] === 'f' && UUID.test(p[2]) && nomeOk(p[3])) {
      const resto = firmaOk(p[1], p[2], p[3]);
      if (!resto) return json(req, res, 404, { error: 'link scaduto o non valido' });
      return await consegna(req, res, p[2], p[3], resto);
    }
    json(req, res, 404, { error: 'non trovato' });
  } catch (e) {
    console.error('errore', e);
    if (!res.headersSent) json(req, res, 500, { error: 'errore del server dei media' });
    else res.destroy();
  }
});
server.requestTimeout = 0;           // i file grandi possono metterci molto
server.headersTimeout = 60000;
server.listen(PORTA, () => console.log('FOSS.chat media pronto sulla porta ' + PORTA + ', file in ' + DATI));
