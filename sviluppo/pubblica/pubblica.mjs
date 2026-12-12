// FOSS v104 — prepara la cartella «pubblico/»: e' l'unica cosa che va online su foss.team.
// Dentro ci sono solo i file dell'app. Il codice (HTML, script e stili) esce compattato: niente commenti,
// niente spazi, nomi interni accorciati. La documentazione, il database, il NAS, le app, le prove e gli
// strumenti restano solo nel repository (privato) e nel pacchetto che Davide tiene per se'.
//
// Uso (dalla radice del repository):  npm ci --prefix sviluppo/pubblica && node sviluppo/pubblica/pubblica.mjs
// Su Cloudflare Pages: comando di build qui sopra, cartella di uscita «pubblico».
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'terser';
import { minify as cssMin } from 'csso';

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FUORI = path.join(RADICE, 'pubblico');

// i file della radice che vanno online (gli altri, per esempio i .md, restano privati)
const FILE_OK = /\.(html|js|json|png|svg|ico|txt|webmanifest)$/i;
const NON_PUBBLICARE = new Set(['package.json', 'package-lock.json']);
const EXTRA = ['_headers'];
// le cartelle che servono all'app
const CARTELLE = ['icone', 'mail', 'lib', '.well-known'];

const TERSER = {
  compress: { passes: 2, drop_debugger: true },
  mangle: true,                                   // nomi interni accorciati (quelli condivisi fra gli script restano)
  format: { comments: false, inline_script: true, ascii_only: false },
};

async function compattaJs(codice, dove) {
  const r = await minify(codice, TERSER);
  if (!r || typeof r.code !== 'string') throw new Error('compattazione non riuscita: ' + dove);
  return r.code;
}
function compattaCss(codice) {
  return cssMin(codice, { restructure: false, comments: false }).css;
}
async function compattaHtml(html, dove) {
  let n = 0;
  // script in pagina (non quelli con src, non i dati JSON)
  const pezzi = [];
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m, ultimo = 0, out = '';
  while ((m = re.exec(html))) {
    const attr = m[1] || '';
    out += html.slice(ultimo, m.index);
    ultimo = re.lastIndex;
    if (/\bsrc=/.test(attr) || /type=["']?(application\/(ld\+)?json|text\/template)/i.test(attr) || !m[2].trim()) { out += m[0]; continue; }
    const modulo = /type=["']?module/i.test(attr);
    const r = await minify(m[2], { ...TERSER, module: modulo });
    if (!r || typeof r.code !== 'string') throw new Error('script non compattato in ' + dove);
    out += '<script' + attr + '>' + r.code + '</script>';
    n++;
  }
  out += html.slice(ultimo);
  // stili in pagina
  out = out.replace(/<style(\s[^>]*)?>([\s\S]*?)<\/style>/gi, (t, a, c) => '<style' + (a || '') + '>' + compattaCss(c) + '</style>');
  // commenti HTML (non quelli condizionali)
  out = out.replace(/<!--(?!\[)[\s\S]*?-->/g, '');
  return { html: out, script: n };
}

function copia(da, a) {
  const st = fs.statSync(da);
  if (st.isDirectory()) {
    fs.mkdirSync(a, { recursive: true });
    for (const x of fs.readdirSync(da)) copia(path.join(da, x), path.join(a, x));
  } else fs.copyFileSync(da, a);
}

fs.rmSync(FUORI, { recursive: true, force: true });
fs.mkdirSync(FUORI, { recursive: true });
let html = 0, js = 0, altri = 0;
for (const f of fs.readdirSync(RADICE)) {
  const p = path.join(RADICE, f);
  if (!fs.statSync(p).isFile()) continue;
  if (!(FILE_OK.test(f) || EXTRA.includes(f)) || NON_PUBBLICARE.has(f)) continue;
  const testo = /\.(html|js)$/i.test(f) ? fs.readFileSync(p, 'utf8') : null;
  if (/\.html$/i.test(f)) {
    const r = await compattaHtml(testo, f);
    fs.writeFileSync(path.join(FUORI, f), r.html);
    html++;
  } else if (/\.js$/i.test(f)) {
    fs.writeFileSync(path.join(FUORI, f), await compattaJs(testo, f));
    js++;
  } else { fs.copyFileSync(p, path.join(FUORI, f)); altri++; }
}
for (const c of CARTELLE) if (fs.existsSync(path.join(RADICE, c))) copia(path.join(RADICE, c), path.join(FUORI, c));

// il NAS a ogni avvio scarica da foss.team il suo avvio e il server (compattato): solo questi due file
fs.mkdirSync(path.join(FUORI, 'nas'), { recursive: true });
fs.copyFileSync(path.join(RADICE, 'nas', 'avvio.sh'), path.join(FUORI, 'nas', 'avvio.sh'));
{
  const r = await minify(fs.readFileSync(path.join(RADICE, 'nas', 'server.mjs'), 'utf8'), { ...TERSER, module: true });
  if (!r || typeof r.code !== 'string') throw new Error('server del NAS non compattato');
  fs.writeFileSync(path.join(FUORI, 'nas', 'server.mjs'), r.code);
}

// controllo: nella cartella pubblica non deve finire niente di privato
const vietati = [/\.md$/i, /^sviluppo\b/, /^nas\/(?!avvio\.sh$|server\.mjs$)/, /^desktop\b/, /^android\b/, /^\.github\b/, /\.sql$/i, /\.mjs\.map$|\.js\.map$/i];
const tutti = [];
(function giro(d, rel) { for (const x of fs.readdirSync(d)) { const p = path.join(d, x), r = rel ? rel + '/' + x : x; fs.statSync(p).isDirectory() ? giro(p, r) : tutti.push(r); } })(FUORI, '');
const male = tutti.filter((r) => vietati.some((v) => v.test(r)) && !r.startsWith('lib/'));
if (male.length) { console.error('ERRORE: file privati nella cartella pubblica:', male); process.exit(1); }
console.log(`pubblico/: ${html} pagine compattate, ${js} script compattati, ${altri} altri file, ${tutti.length} file in tutto`);
