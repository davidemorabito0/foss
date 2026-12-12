// Prova del server delle foto e dei vocali (nas/server.mjs, v104): link che scadono dopo 7 giorni,
// link vecchi e manomessi rifiutati, link nuovi solo a chi e' nella chat. Supabase e' finto.
// Uso (dalla radice): node sviluppo/test/nas/prova-nas.mjs   (SERVER=pubblico/nas/server.mjs per provare quello compattato)
import http from 'node:http';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const QUI = path.dirname(fileURLToPath(import.meta.url));
const DATI = fs.mkdtempSync(path.join(os.tmpdir(), 'nas-prova-'));
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', U = '33333333-3333-4333-8333-333333333333';
// finto Supabase: «io» e' nella chat A; nella chat B (dove non e') vede un messaggio inoltrato col file di A
const finto = http.createServer((q, r) => {
  const tok = (q.headers.authorization || '').slice(7);
  if (q.url.startsWith('/auth/v1/user')) { if (tok === 'io' || tok === 'fuori' || tok === 'inoltro') { r.writeHead(200); return r.end(JSON.stringify({ id: tok === 'io' ? U : '44444444-4444-4444-8444-444444444444' })); } r.writeHead(401); return r.end('{}'); }
  if (q.url.startsWith('/rest/v1/chat_membri')) { r.writeHead(200); return r.end(JSON.stringify(tok === 'io' && q.url.includes(A) ? [{ conv_id: A }] : [])); }
  if (q.url.startsWith('/rest/v1/chat_messaggi')) { r.writeHead(200); return r.end(JSON.stringify(tok === 'inoltro' ? [{ id: 1 }] : [])); }
  r.writeHead(404); r.end();
}).listen(5591);
const nas = spawn('node', [process.env.SERVER || path.join(QUI, '..', '..', '..', 'nas', 'server.mjs')], { env: { ...process.env, DATI, PORTA: '5592', SUPABASE_URL: 'http://127.0.0.1:5591', PUBBLICO: 'http://127.0.0.1:5592', ORIGINI: 'http://x' }, stdio: 'inherit' });
await new Promise(f => setTimeout(f, 600));
const N = 'http://127.0.0.1:5592';
const esito = []; const ok = (c, t) => { esito.push((c ? 'ok  ' : 'XX  ') + t); };
let r = await fetch(N + '/carica/' + A + '/foto.jpg', { method: 'POST', headers: { Authorization: 'Bearer io', 'Content-Type': 'image/jpeg' }, body: 'ciao' });
const url = (await r.json()).url;
ok(r.ok && /\/f\/[0-9a-z]+\.[0-9a-f]{40}\//.test(url), 'carico: link con scadenza ' + url.split('/f/')[1].slice(0, 20));
r = await fetch(url); ok(r.ok && (await r.text()) === 'ciao', 'il link nuovo si apre');
ok(/max-age=\d+/.test(r.headers.get('cache-control')) && +r.headers.get('cache-control').split('=')[1] <= 9 * 86400, 'cache al massimo fino alla scadenza (' + r.headers.get('cache-control') + ')');
// link vecchio senza scadenza
const segreto = fs.readFileSync(path.join(DATI, '.segreto'), 'utf8').trim();
const vecchia = crypto.createHmac('sha256', segreto).update(A + '/foto.jpg').digest('hex').slice(0, 40);
r = await fetch(N + '/f/' + vecchia + '/' + A + '/foto.jpg'); ok(r.status === 404, 'il link vecchio senza scadenza non si apre più');
// link scaduto (firma giusta ma data passata)
const ieri = Math.floor(Date.now() / 1000) - 10;
const sc = crypto.createHmac('sha256', segreto).update(A + '/foto.jpg/' + ieri).digest('hex').slice(0, 40);
r = await fetch(N + '/f/' + ieri.toString(36) + '.' + sc + '/' + A + '/foto.jpg'); ok(r.status === 404, 'il link scaduto non si apre');
// firma manomessa
r = await fetch(url.replace(/(\/f\/[0-9a-z]+\.)([0-9a-f])/, (m, a, c) => a + (c === 'a' ? 'b' : 'a'))); ok(r.status === 404, 'firma cambiata: non si apre');
// rinnovo
const vecchio = N + '/f/' + vecchia + '/' + A + '/foto.jpg';
r = await fetch(N + '/firma', { method: 'POST', headers: { Authorization: 'Bearer io', 'Content-Type': 'application/json' }, body: JSON.stringify({ u: [vecchio] }) });
let j = await r.json(); ok(r.ok && j.u[vecchio] && (await fetch(j.u[vecchio])).ok, 'chi è nella chat riceve un link nuovo che funziona');
r = await fetch(N + '/firma', { method: 'POST', headers: { Authorization: 'Bearer fuori', 'Content-Type': 'application/json' }, body: JSON.stringify({ u: [vecchio] }) });
j = await r.json(); ok(r.ok && !j.u[vecchio], 'chi non è nella chat non riceve niente');
r = await fetch(N + '/firma', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u: [vecchio] }) });
ok(r.status === 401, 'senza accesso: 401');
r = await fetch(N + '/firma', { method: 'POST', headers: { Authorization: 'Bearer inoltro', 'Content-Type': 'application/json' }, body: JSON.stringify({ u: [vecchio] }) });
j = await r.json(); ok(r.ok && j.u[vecchio], 'chi ha ricevuto il file inoltrato in un\'altra chat riceve il link');
console.log(esito.join('\n'));
nas.kill(); process.exit(0);
