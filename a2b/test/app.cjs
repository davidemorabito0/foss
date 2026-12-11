'use strict';
// Prova dell'app nel browser: ogni schermata e ogni azione, su telefono e computer, chiaro e scuro.
// Si lancia con:   cd a2b/test && node app.cjs            (serve Playwright con Chromium)
//                  node app.cjs --foto /una/cartella     (salva anche le foto delle schermate)
// Parte A: modalità prova, con le persone inventate.
// Parte B: la versione «vera» con un Supabase finto (test/finto-supabase.js): accesso, iscrizione,
//          password dimenticata, foto caricate, errori di rete.
// Parte C: tutte le schermate a 8 larghezze (anche iPhone Pro Max 430×932), chiaro e scuro: niente esce dallo schermo, nessun errore.
// Parte D: accessibilità (axe-core) su tutte le schermate, chiaro e scuro: testi leggibili, etichette, tastiera.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const RADICE = path.join(__dirname, '..');
const FOTO = process.argv.includes('--foto') ? process.argv[process.argv.indexOf('--foto') + 1] : null;
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let BASE = '';

let ok = 0, ko = 0;
function vero(cond, cosa) { if (cond) ok++; else { ko++; console.log('  ✗ ' + cosa); } }
const FILTRO = (process.argv.find((x) => /^--scena=/.test(x)) || '').slice(8);
async function scena(nome, fn) {
  if (FILTRO && !nome.toLowerCase().includes(FILTRO.toLowerCase())) return;
  console.log('— ' + nome);
  const prima = ko;
  try { await fn(); } catch (e) {
    ko++;
    const righe = String(e.message).split('\n');
    console.log('  ✗ la prova si è fermata: ' + righe[0] + ' ' + (righe.find((r) => /waiting for/.test(r)) || '').trim());
  }
  if (ko === prima) console.log('    ok');
}

function avviaServer() {
  return new Promise((pronto) => {
    const s = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(RADICE, u === '/' ? 'index.html' : u);
      if (!f.startsWith(RADICE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TIPI[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port + '/'; pronto(s); });
  });
}

/* ---------- aiuti ---------- */
const PNG = fs.readFileSync(path.join(RADICE, 'icone', 'icona-512.png'));
async function nuova(browser, opz) {
  opz = opz || {};
  const ctx = await browser.newContext({ viewport: opz.vista || { width: 390, height: 844 }, colorScheme: opz.scuro ? 'dark' : 'light',
    hasTouch: !!opz.tocco, deviceScaleFactor: 1, locale: 'it-IT', timezoneId: 'Europe/Rome', permissions: ['camera'] });
  // fuori dal computer si va solo verso i caratteri di Google; nella versione vera, Supabase è finto
  await ctx.route(/^https:\/\//, (r) => {
    const u = r.request().url();
    if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return r.continue();
    if (opz.vera && /cdn\.jsdelivr\.net/.test(u)) {
      if (opz.vera === 'senza-rete') return r.abort();
      return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'finto-supabase.js'), 'utf8') });
    }
    if (opz.vera && /finto\.supabase\.co/.test(u)) return r.fulfill({ contentType: 'image/png', body: PNG });
    // GIPHY finto: le ricerche e le immagini delle GIF
    if (opz.vera && /api\.giphy\.com/.test(u)) {
      (global.giphyChieste = global.giphyChieste || []).push(u);
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: [
        { id: 'abc123XYZ', title: 'Ciao GIF', images: { fixed_height_small: { url: 'https://media.giphy.com/media/abc123XYZ/100.gif' } } },
        { id: 'def456', title: 'Ok GIF', images: { fixed_height_small: { url: 'https://media.giphy.com/media/def456/100.gif' } } }] }) });
    }
    if (opz.vera && /media\.giphy\.com/.test(u)) return r.fulfill({ contentType: 'image/png', body: PNG });
    return r.abort();
  });
  if (opz.vera) {
    await ctx.route(/\/js\/config\.js$/, (r) => r.fulfill({ contentType: 'text/javascript',
      body: "window.A2B_CONFIG = { nome: 'A2B', versione: 'prova', supabaseUrl: 'https://finto.supabase.co', supabaseChiave: 'chiave-pubblica-finta', ordineFiltri: 'alfabetico', giphyChiave: 'chiave-giphy-finta' };" }));
  }
  if (!opz.porta) await ctx.addInitScript(() => { try { localStorage.setItem('a2b_maggiorenne', 'si'); } catch (e) { /* niente */ } });
  const p = await ctx.newPage();
  p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) p.errori.push(m.text()); });
  await p.goto(BASE + 'index.html' + (opz.hash || ''));
  await p.waitForFunction(() => !document.querySelector('#vista > .caricamento'));
  // il codice 0000 su tutte le chat si prova nella sua scena: altrove è spento
  if (!opz.codici) await p.evaluate(() => { try { if (A2B.Dati.prova) A2B.Dati.prova.codiceChat(null); if (window.__finto) window.__finto.motore.codiceChat(null); } catch (e) { /* niente */ } });
  await attendi(p, 200);
  return p;
}
// dopo l'accesso tutto è oscurato finché non si scrive 0000
async function sblocca(p) {
  try { await p.waitForSelector('.lucchetto-app', { timeout: 2000 }); } catch (e) { return false; }
  for (const n of '0000') await p.click('#codice-app [data-n="' + n + '"]');
  await p.waitForFunction(() => !document.querySelector('.lucchetto-app'), null, { timeout: 4000 }).catch(() => {});
  await attendi(p, 300);
  return true;
}
const attendi = (p, ms) => p.waitForTimeout(ms || 350);
const T = (p, sel) => p.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
const tutti = (p, sel) => p.$$eval(sel, (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const hash = (p) => p.evaluate(() => location.hash);
const api = (p, nome, par) => p.evaluate(([n, x]) => A2B.Dati.chiama(n, x || {}), [nome, par || {}]);
const c = (p, sel) => p.$$eval(sel, (x) => x.length);
async function vai(p, h) { await p.evaluate((x) => { location.hash = x; }, h); await attendi(p, 500); }
async function conferma(p) { await p.click('.finestra [data-f="si"]'); await attendi(p, 500); }
async function conToast(p, fn) {
  await p.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.textContent = ''; t.className = 'toast'; } });
  await fn();
  try { await p.waitForSelector('#toast.visibile', { timeout: 2500 }); } catch (e) { return ''; }
  await attendi(p, 100);
  return T(p, '#toast');
}
async function entra(p, nome) {
  await p.evaluate(() => A2B.Dati.esci());
  await p.waitForSelector('.persona-prova');
  await p.click('.persona-prova:has(b:text-is("' + nome + '"))');
  await sblocca(p);
  await p.waitForFunction(() => !document.body.classList.contains('fuori'));
  await attendi(p, 500);
}
async function idDi(p, nome) {
  return p.evaluate((n) => { const u = A2B.Dati.prova.persone().find((x) => (x.nome || 'Amministratore') === n); return u && u.id; }, nome);
}
async function foto(p, nome) { if (FOTO) await p.screenshot({ path: path.join(FOTO, nome + '.png') }); }
async function trascina(p, sel, dx) {
  const b = await p.locator(sel).boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(x + (dx * i) / 12, y + i);
  await p.mouse.up();
  await attendi(p, 600);
}
const senzaErrori = (p, dove) => vero(p.errori.length === 0, 'errori nella pagina (' + dove + '): ' + p.errori.slice(0, 3).join(' | '));

/* =====================================================================
 * PARTE A · modalità prova
 * ===================================================================== */
async function parteA(b) {
  await scena('Entrata: si sceglie chi essere', async () => {
    const p = await nuova(b);
    vero((await c(p, '.persona-prova')) === 23, 'ci sono 22 persone e l\'amministratore');
    vero(/Marco/.test(await T(p, '.persona-prova.consigliata-a')) && /Prova come A/.test(await T(p, '.persona-prova.consigliata-a')), 'Marco è il primo: «Prova come A»');
    vero(/Giulia/.test(await T(p, '.persona-prova.consigliata-b')) && /Prova come B/.test(await T(p, '.persona-prova.consigliata-b')), 'Giulia subito dopo: «Prova come B»');
    vero(!!(await p.$('.persona-prova:has(b:text-is("Amministratore"))')), 'c\'è l\'amministratore');
    vero(!!(await p.$('#modulo-accesso input[name=nome]')) && !!(await p.$('#modulo-accesso input[name=password]')) && !(await p.$('input[type=email], input[name=email]')),
      'si entra con nome d\'arte e password, senza email');
    vero(/Solo a Milano/.test(await T(p, '.accesso-marchio')) && /a Milano/.test(await T(p, '.slogan')), 'è detto chiaro che è tutto su Milano');
    vero(/Niente email, niente nome vero/.test(await T(p, '.annuncio-privacy')) && /Nessuna email/.test(await T(p, '.annuncio-privacy')) && /codice/.test(await T(p, '.annuncio-privacy')),
      'prima dell\'iscrizione si annuncia la privacy: niente email, niente nome vero, messaggi a tempo, chat con codice');
    vero(!!(await p.$('[data-a="prova-ricomincia"]')), 'c\'è «ricomincia»');
    await foto(p, 'a01-entrata');
    await p.click('.persona-prova.consigliata');
    await p.waitForSelector('.lucchetto-app', { timeout: 3000 }).catch(() => {});
    vero(!!(await p.$('.lucchetto-app')) && !(await p.$('#barra .scheda')) && /Hey U!/.test(await T(p, '.lucchetto-app')), 'dopo l\'accesso tutto è oscurato: serve il codice');
    for (const n of '1234') await p.click('#codice-app [data-n="' + n + '"]');
    await attendi(p, 300);
    vero(/sbagliato/.test(await T(p, '#codice-app-esito')) && !!(await p.$('.lucchetto-app')), 'con un codice sbagliato resta tutto chiuso');
    for (const n of '0000') await p.click('#codice-app [data-n="' + n + '"]');
    await attendi(p, 600);
    vero((await hash(p)) === '#scopri', 'Marco (una A) entra in Scopri');
    senzaErrori(p, 'entrata');
    await p.context().close();
  });

  await scena('Porta d\'ingresso: solo maggiorenni', async () => {
    const p = await nuova(b, { porta: true });
    vero(/almeno 18 anni/.test(await T(p, '.porta h1')) && !(await p.$('#modulo-accesso')), 'aprendo il sito si chiede subito se sei maggiorenne');
    vero(/Solo a Milano/.test(await T(p, '.porta')), 'e si dice che è solo a Milano');
    await p.click('[data-a="porta-no"]'); await attendi(p);
    vero(/solo per maggiorenni/.test(await T(p, '.porta h1')) && !(await p.$('#modulo-accesso')), 'chi dice no non entra');
    await p.click('.porta a[href="#privacy"]'); await attendi(p, 400);
    vero(/Informativa privacy/.test(await T(p, 'h1')), 'la privacy si legge comunque');
    await vai(p, '#scopri'); await attendi(p);
    vero(!!(await p.$('.porta')), 'senza conferma non si passa');
    await p.click('[data-a="porta-si"]'); await attendi(p, 500);
    vero(!(await p.$('.porta')) && !!(await p.$('#modulo-accesso')), 'con «Sì» si arriva all\'accesso');
    await p.reload(); await p.waitForSelector('#modulo-accesso'); await attendi(p, 300);
    vero(!(await p.$('.porta')), 'la conferma resta: la volta dopo non si richiede');
    senzaErrori(p, 'porta');
    await p.context().close();
  });

  await scena('Lingue (italiano, inglese, russo, spagnolo) e limite di iscrizioni', async () => {
    const p = await nuova(b, { porta: true });
    vero((await tutti(p, '.porta .scegli-lingua button')).join() === 'Italiano,English,Русский,Español', 'all\'inizio si sceglie la lingua');
    vero((await p.getAttribute('.porta .scegli-lingua button.attiva', 'data-l')) === 'it', 'di base è l\'italiano');
    await p.click('.porta [data-l="en"]'); await p.waitForSelector('.porta'); await attendi(p, 500);
    vero((await p.evaluate(() => document.documentElement.lang)) === 'en' && /Are you at least 18\?/.test(await T(p, '.porta h1')), 'in inglese: «Are you at least 18?»');
    await p.click('[data-a="porta-si"]'); await attendi(p, 500);
    vero(/No email, no real name/.test(await T(p, '.annuncio-privacy')) && /No email/.test(await T(p, '.annuncio-privacy')) && /Log in/.test(await T(p, '.interruttore-due')),
      'anche l\'entrata e l\'annuncio della privacy sono in inglese');
    await p.click('.persona-prova:has(b:text-is("Giulia"))'); await sblocca(p);
    vero(/Showcase/.test(await T(p, '#barra')) && /Get found/.test(await T(p, '.pagina')), 'dentro l\'app: «Showcase», «Get found»');
    await vai(p, '#chat'); await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero((await tutti(p, '.bolla.sua p')).some((x) => x.includes('Magari! Sono di Milano')), 'i messaggi delle persone restano come sono stati scritti');
    await vai(p, '#profilo');
    await p.click('.lingua-profilo [data-l="ru"]'); await p.waitForFunction(() => document.documentElement.lang === 'ru', null, { timeout: 8000 }).catch(() => {}); await attendi(p, 800);
    vero((await p.evaluate(() => document.documentElement.lang)) === 'ru' && /Витрина/.test(await T(p, '#barra')), 'dal profilo si passa al russo');
    vero((await api(p, 'io_profilo')).lingua === 'ru', 'e la lingua resta salvata nel profilo');
    await p.click('.lingua-profilo [data-l="es"]'); await p.waitForFunction(() => document.documentElement.lang === 'es', null, { timeout: 8000 }).catch(() => {}); await attendi(p, 800);
    vero(/Escaparate/.test(await T(p, '#barra')), 'e allo spagnolo');
    await p.click('.lingua-profilo [data-l="it"]'); await p.waitForFunction(() => document.documentElement.lang === 'it', null, { timeout: 8000 }).catch(() => {}); await attendi(p, 800);
    vero(/Vetrina/.test(await T(p, '#barra')), 'e si torna all\'italiano');
    // al massimo 5 iscrizioni ogni 2 minuti
    const esiti = await p.evaluate(async () => {
      const out = [];
      for (let i = 0; i < 6; i++) { try { await A2B.Dati.registrati('Ondata ' + i, 'segreta123', 'b'); out.push('ok'); } catch (e) { out.push(e.message); } }
      return out;
    });
    vero(esiti.slice(0, 5).every((x) => x === 'ok') && /Troppe iscrizioni/.test(esiti[5]), 'cinque iscrizioni passano, la sesta in 2 minuti no: «' + esiti[5] + '»');
    senzaErrori(p, 'lingue');
    await p.context().close();
  });

  await scena('Scopri: filtri, schede, swipe, annulla, foto, tastiera', async () => {
    const p = await nuova(b);
    await entra(p, 'Marco');
    const n0 = await api(p, 'conta_profili', { p_valori: [] });
    vero((await T(p, '#conteggio')).includes(String(n0)), 'conteggio senza filtri: ' + n0);
    await foto(p, 'a02-filtri');
    await p.click('[data-a="scopri-voce"]:has-text("Femmina")'); await attendi(p);
    const n2 = await api(p, 'conta_profili', { p_valori: [2] });
    vero((await T(p, '#conteggio')).includes(String(n2)) && n2 < n0, 'con «Femmina»: ' + n2);
    await p.click('[data-a="scopri-voce"]:has-text("Altro")'); await attendi(p);
    const n23 = await api(p, 'conta_profili', { p_valori: [2, 3] });
    vero((await T(p, '#conteggio')).includes(String(n23)) && n23 > n2, 'con «Femmina» o «Altro»: ' + n23);
    await p.click('[data-a="scopri-cerca"]'); await attendi(p, 700);
    await foto(p, 'a03-mazzo');
    const attesi = (await api(p, 'cerca_profili', { p_valori: [2, 3], p_limite: 50 })).map((x) => x.nome);
    let sopra = await T(p, '#mazzo .carta.sopra h2');
    vero(sopra === attesi[0], 'la prima scheda è quella giusta: ' + sopra + ' / ' + attesi[0]);
    vero((await c(p, '#mazzo .carta')) >= 2, 'si vedono le schede sotto');
    vero(/\d/.test(await T(p, '#mazzo .carta.sopra .carta-meta')), 'sulla scheda c\'è la valutazione');

    let t = await conToast(p, () => p.click('[data-a="scopri-si"]'));
    vero(t.includes(sopra) && /preferiti/.test(t), 'cuore: «' + t + '»');
    vero((await api(p, 'i_miei_preferiti')).some((x) => x.nome === sopra), sopra + ' è nei preferiti');
    await p.click('[data-a="scopri-annulla"]'); await attendi(p, 600);
    vero((await T(p, '#mazzo .carta.sopra h2')) === sopra, 'annulla: torna la stessa scheda');
    vero(!(await api(p, 'i_miei_preferiti')).some((x) => x.nome === sopra), 'annulla: tolta dai preferiti');

    await trascina(p, '#mazzo .carta.sopra', -40);
    vero((await T(p, '#mazzo .carta.sopra h2')) === sopra, 'una spinta troppo corta non decide niente');
    await trascina(p, '#mazzo .carta.sopra', -260);
    vero((await api(p, 'i_miei_scartati')).some((x) => x.nome === sopra), 'trascinata a sinistra: ' + sopra + ' non si vedrà più');
    sopra = await T(p, '#mazzo .carta.sopra h2');
    await trascina(p, '#mazzo .carta.sopra', 260);
    vero((await api(p, 'i_miei_preferiti')).some((x) => x.nome === sopra), 'trascinata a destra: ' + sopra + ' nei preferiti');

    // le foto della scheda: tocco a destra = foto dopo
    for (let i = 0; i < 4 && (await c(p, '#mazzo .carta.sopra .carta-barre i')) < 2; i++) { await p.click('[data-a="scopri-no"]'); await attendi(p, 500); }
    if ((await c(p, '#mazzo .carta.sopra .carta-barre i')) >= 2) {
      const r = await p.locator('#mazzo .carta.sopra').boundingBox();
      await p.mouse.click(r.x + r.width * 0.85, r.y + r.height * 0.3); await attendi(p, 300);
      const k = await p.$$eval('#mazzo .carta.sopra .carta-barre i', (x) => x.findIndex((e) => e.classList.contains('su')));
      vero(k === 1, 'tocco a destra sulla foto: si passa alla seconda (' + k + ')');
      await p.mouse.click(r.x + r.width * 0.15, r.y + r.height * 0.3); await attendi(p, 300);
      const k2 = await p.$$eval('#mazzo .carta.sopra .carta-barre i', (x) => x.findIndex((e) => e.classList.contains('su')));
      vero(k2 === 0, 'tocco a sinistra: si torna alla prima (' + k2 + ')');
    }
    sopra = await T(p, '#mazzo .carta.sopra h2');
    await p.keyboard.press('ArrowRight'); await attendi(p, 600);
    vero((await api(p, 'i_miei_preferiti')).some((x) => x.nome === sopra), 'freccia destra = preferito');
    sopra = await T(p, '#mazzo .carta.sopra h2');
    await p.keyboard.press('ArrowLeft'); await attendi(p, 600);
    vero((await api(p, 'i_miei_scartati')).some((x) => x.nome === sopra), 'freccia sinistra = non lo vedo più');
    await p.keyboard.press('Backspace'); await attendi(p, 600);
    vero((await T(p, '#mazzo .carta.sopra h2')) === sopra, 'Backspace = annulla');
    await p.keyboard.press('ArrowUp'); await attendi(p, 700);
    vero((await hash(p)).startsWith('#persona-'), 'freccia su = apre il profilo');
    await p.goBack(); await attendi(p, 600);
    vero((await hash(p)) === '#scopri' && !!(await p.$('#mazzo .carta.sopra')), 'tornando indietro le schede sono ancora lì');
    // tocco sulla parte bassa della scheda = profilo completo
    const r = await p.locator('#mazzo .carta.sopra').boundingBox();
    await p.mouse.click(r.x + r.width / 2, r.y + r.height * 0.9); await attendi(p, 700);
    vero((await hash(p)).startsWith('#persona-'), 'tocco sulla scheda = profilo completo');
    // fino in fondo al mazzo
    await vai(p, '#scopri');
    for (let i = 0; i < 30 && (await p.$('#mazzo .carta.sopra')); i++) { await p.click('[data-a="scopri-no"]'); await attendi(p, 330); }
    vero(/visto tutti/i.test(await T(p, '#mazzo')), 'finite le schede: «Per ora hai visto tutti»');
    await foto(p, 'a04-mazzo-finito');
    senzaErrori(p, 'scopri');
    await p.context().close();
  });

  await scena('Profilo di un\'altra persona: foto, voti, il mio voto, preferito, blocco, richiesta', async () => {
    const p = await nuova(b);
    await entra(p, 'Marco');
    // una B che Marco ha già conosciuto in chat (contatto), senza chat aperta adesso, con almeno 3 foto e dei commenti
    const id = await p.evaluate(async () => {
      for (const u of A2B.Dati.prova.persone()) {
        if (u.ruolo !== 'b' || !u.completo || u.foto.length < 3) continue;
        const v = await A2B.Dati.chiama('vedi_profilo', { p_id: u.id }).catch(() => null);
        if (v && v.posso_votare && !v.chat && !v.scelta && !v.bloccato_da_me && v.valutazioni.commenti > 0) return u.id;
      }
      return null;
    });
    await api(p, 'togli_valutazione', { p_id: id });
    await vai(p, '#persona-' + id);
    await foto(p, 'a05-persona');
    const v = await api(p, 'vedi_profilo', { p_id: id });
    vero((await T(p, '.voti-numero')).replace(',', '.').startsWith(String(v.valutazioni.media)), 'la media giusta: ' + v.valutazioni.media);
    vero((await T(p, '.pagina')).includes(v.valutazioni.numero + ' valutazioni'), 'quante valutazioni: ' + v.valutazioni.numero);
    vero((await c(p, '.galleria-punti i')) === v.foto.length, 'un pallino per foto (' + v.foto.length + ')');
    await p.hover('.galleria'); await p.click('.galleria-freccia.dx'); await attendi(p, 700);
    vero((await p.$$eval('.galleria-punti i', (x) => x.findIndex((e) => e.classList.contains('su')))) === 1, 'freccia: seconda foto');
    await p.$eval('#binario', (e) => e.scrollTo({ left: e.clientWidth * 2 })); await attendi(p, 700);
    vero((await p.$$eval('.galleria-punti i', (x) => x.findIndex((e) => e.classList.contains('su')))) === 2, 'scorrendo col dito: terza foto');
    const prima = await c(p, '.commento');
    vero(prima === Math.min(5, v.valutazioni.commenti), 'i commenti più recenti: ' + prima);
    if (await p.$('[data-a="persona-commenti"]')) {
      await p.click('[data-a="persona-commenti"]'); await attendi(p, 500);
      vero((await c(p, '.commento')) > prima, 'mostra altri commenti: ' + (await c(p, '.commento')));
    }
    // si vota solo dopo un contatto: con chi non si è mai scritto il voto è chiuso
    const tuttiId = await p.evaluate(() => A2B.Dati.prova.persone().filter((x) => x.completo && x.ruolo === 'b').map((x) => x.id));
    let estraneo = null;
    for (const x of tuttiId) { const vx = await api(p, 'vedi_profilo', { p_id: x }); if (!vx.posso_votare && !vx.mia_valutazione) { estraneo = x; break; } }
    vero(!!estraneo, 'c\'è almeno una B che Marco non ha mai conosciuto');
    if (estraneo) {
      await vai(p, '#persona-' + estraneo);
      vero(!(await p.$('#modulo-voto')) && /solo dopo un contatto/.test(await T(p, '.mio-voto')), 'con chi non conosci non c\'è il voto, ma la spiegazione');
      await vai(p, '#persona-' + id);
    }
    vero(v.posso_votare === true, 'Marco e ' + v.nome + ' si sono già scritti: può votarla');
    vero(/dal vivo/.test(await T(p, '.voti-contatti')), 'si vede quanti voti vengono da chi l\'ha vista dal vivo');
    // il mio voto
    await p.locator('.voto-input').scrollIntoViewIfNeeded();
    const s = await p.locator('.voto-input .stelle').boundingBox();
    await p.mouse.click(s.x + s.width * 0.68, s.y + s.height / 2);
    vero((await p.getAttribute('.voto-input', 'data-voto')) === '7', 'clic al 68% delle stelle = 7');
    await p.keyboard.press('ArrowRight');
    vero((await p.getAttribute('.voto-input', 'data-voto')) === '8', 'freccia = 8');
    await p.fill('#modulo-voto textarea', 'Gentilezza e ironia: prova automatica');
    let t = await conToast(p, () => p.click('#modulo-voto [type=submit]'));
    vero(/solo scritti o anche visti/.test(t), 'prima bisogna dire come vi siete conosciuti: «' + t + '»');
    await p.click('.pillola-scelta:has-text("Anche visti dal vivo")');
    t = await conToast(p, () => p.click('#modulo-voto [type=submit]'));
    vero(/salvat|voto/i.test(t), 'voto salvato: «' + t + '»');
    const dopo = await api(p, 'vedi_profilo', { p_id: id });
    vero(dopo.mia_valutazione && dopo.mia_valutazione.voto === 8 && dopo.mia_valutazione.contatto === 'dal_vivo', 'il voto è nel database, «dal vivo»');
    vero(/dal vivo/.test(await T(p, '.commento.mio')), 'il mio commento dice «dal vivo»');
    vero((await T(p, '.mio-voto')).includes('8/10'), 'si vede «Il tuo voto 8/10»');
    vero(/il tuo/i.test(await T(p, '.commento.mio')), 'il mio commento è segnato come mio');
    await p.click('[data-a="voto-modifica"]'); await attendi(p, 400);
    vero(!!(await p.$('#modulo-voto')), 'modifica il voto');
    await p.click('[data-a="voto-annulla"]'); await attendi(p, 400);
    await p.click('[data-a="voto-togli"]'); await conferma(p);
    vero((await api(p, 'vedi_profilo', { p_id: id })).mia_valutazione === null, 'voto tolto');
    // preferito dal profilo
    await p.click('[data-a="persona-preferito"]'); await attendi(p, 500);
    vero((await api(p, 'vedi_profilo', { p_id: id })).scelta === 'preferito', 'aggiunta ai preferiti dal profilo');
    await p.click('[data-a="persona-preferito"]'); await attendi(p, 500);
    vero((await api(p, 'vedi_profilo', { p_id: id })).scelta === null, 'tolta dai preferiti');
    // blocco e sblocco
    t = await conToast(p, async () => { await p.click('[data-a="persona-blocca"]'); await conferma(p); });
    vero(/non lo saprà|non la saprà|blocc/i.test(t), 'blocco: «' + t + '»');
    vero((await api(p, 'vedi_profilo', { p_id: id })).bloccato_da_me === true, 'bloccata nel database');
    await p.click('[data-a="persona-sblocca"]'); await attendi(p, 600);
    vero((await api(p, 'vedi_profilo', { p_id: id })).bloccato_da_me === false, 'sbloccata');
    // richiesta di chat, poi ritirata
    await p.locator('#modulo-richiesta textarea').scrollIntoViewIfNeeded();
    vero(/vedrà la tua valutazione/i.test(await T(p, '#modulo-richiesta')), 'avvisa che la B vedrà la mia valutazione');
    vero(/solo messaggio/.test(await T(p, '#avviso-primo')) && /non potrai mandarne altri/.test(await T(p, '#avviso-primo')), 'avvisa che il primo messaggio è l\'unico finché non accetta');
    vero(/ancora \d+ richieste/.test(await T(p, '#richieste-rimaste')), 'e quante richieste restano oggi: «' + (await T(p, '#richieste-rimaste')) + '»');
    await p.fill('#modulo-richiesta textarea', 'Ciao! Prova automatica.');
    await p.click('#modulo-richiesta [type=submit]'); await attendi(p, 800);
    const h = await hash(p);
    vero(/^#chat-\d+$/.test(h), 'dopo la richiesta si apre la chat: ' + h);
    vero(/Richiesta inviata/.test(await T(p, '.piede-chat')), 'in fondo: «Richiesta inviata»');
    vero(!(await p.$('#modulo-chat')), 'non si può scrivere altro finché non risponde');
    await p.click('[data-a="chat-annulla"]'); await conferma(p);
    vero(!(await api(p, 'le_mie_chat')).some((x) => x.altro && x.altro.id === id), 'richiesta ritirata');
    senzaErrori(p, 'profilo di un\'altra persona');
    await p.context().close();
  });

  await scena('Chiedi di chattare: subito sotto le foto, in fondo al profilo e da Scopri', async () => {
    const p = await nuova(b);
    await entra(p, 'Marco');
    const libero = await p.evaluate(async () => {
      for (const u of A2B.Dati.prova.persone()) {
        if (!u.completo || u.ruolo !== 'b') continue;
        const v = await A2B.Dati.chiama('vedi_profilo', { p_id: u.id }).catch(() => null);
        if (v && !v.chat && !v.bloccato_da_me && !v.e_me) return u.id;
      }
      return null;
    });
    await vai(p, '#persona-' + libero); await attendi(p, 500);
    const sotto = await p.evaluate(() => {
      const g = document.querySelector('.galleria-blocco').getBoundingClientRect(), b = document.querySelector('.barra-chat [data-a="persona-chiedi"]').getBoundingClientRect();
      return b.top - g.bottom;
    });
    vero(sotto >= 0 && sotto < 24, 'il tasto «Chiedi di chattare» è subito sotto le foto (' + Math.round(sotto) + 'px)');
    vero(await p.evaluate(() => { const x = document.querySelectorAll('.persona-dx > section'); return x[x.length - 1].id === 'blocco-chat' && !!x[x.length - 1].querySelector('#modulo-richiesta button[type=submit]'); }),
      'e la richiesta di chat c\'è anche in fondo a tutto');
    await p.click('[data-a="persona-chiedi"]'); await attendi(p, 600);
    vero(await p.evaluate(() => document.activeElement && document.activeElement.closest('#modulo-richiesta') !== null), 'toccandolo si va al messaggio, pronto da scrivere');
    // dai preferiti: lo stesso
    await p.evaluate((id) => A2B.Dati.chiama('scegli', { p_id: id, p_tipo: 'preferito' }), libero);
    await vai(p, '#preferiti'); await p.click('.mini-scheda[href="#persona-' + libero + '"]'); await attendi(p, 600);
    vero(!!(await p.$('.persona-sx .barra-chat [data-a="persona-chiedi"]')) && !!(await p.$('#blocco-chat #modulo-richiesta')), 'aprendo un profilo dai preferiti: tasto sotto le foto e richiesta in fondo');
    // da Scopri, direttamente dalla scheda
    await vai(p, '#scopri');
    if (await p.$('[data-a="scopri-cerca"]')) await p.click('[data-a="scopri-cerca"]');
    await p.waitForSelector('[data-a="scopri-chat"]', { timeout: 4000 }).catch(() => {}); await attendi(p, 300);
    if (await p.$('[data-a="scopri-chat"]')) {
      await p.click('[data-a="scopri-chat"]'); await attendi(p, 800);
      vero((await hash(p)).startsWith('#persona-') && await p.evaluate(() => document.activeElement && document.activeElement.closest('#modulo-richiesta') !== null), 'da Scopri il tasto chat apre il profilo pronto per scrivere');
    } else vero(false, 'in Scopri c\'è il tasto per chattare');
    // una B non scrive mai per prima
    await entra(p, 'Giulia');
    const unaA = await p.evaluate(async () => {
      for (const u of A2B.Dati.prova.persone()) {
        if (!u.completo || u.ruolo !== 'a') continue;
        const v = await A2B.Dati.chiama('vedi_profilo', { p_id: u.id }).catch(() => null);
        if (v && !v.chat && !v.bloccato_da_me) return u.id;
      }
      return null;
    });
    await vai(p, '#persona-' + unaA); await attendi(p, 500);
    vero(!(await p.$('[data-a="persona-chiedi"]')) && !(await p.$('#modulo-richiesta')) && /non scrivi tu per primo/.test(await T(p, '#blocco-chat')),
      'Giulia (una B) apre il profilo di una A: nessun tasto per scrivere, solo la spiegazione');
    vero(!(await p.$('[data-a="persona-preferito"]')), 'e niente preferiti: le B non scelgono');
    senzaErrori(p, 'chiedi di chattare');
    await p.context().close();
  });

  await scena('Chat: richieste con il voto di chi scrive, rispondi, aspetta, blocca, scrivi', async () => {
    const p = await nuova(b);
    await entra(p, 'Giulia');
    await vai(p, '#chat');
    await foto(p, 'a06-chat');
    const sez = await tutti(p, '.gruppo-chat h2');
    vero(sez.length === 2 && /Richieste per te/.test(sez[0]) && /^Chat/.test(sez[1]), 'sezioni (Giulia è una B: non manda richieste, le riceve): ' + sez.join(' | '));
    vero(/\d/.test(await T(p, '.riga-chat.richiesta:has-text("Federico")')), 'nella richiesta di Federico si vede il suo voto');
    await p.click('.riga-chat.richiesta:has-text("Federico")'); await attendi(p, 700);
    await foto(p, 'a07-richiesta');
    const idF = await idDi(p, 'Federico');
    const vf = await api(p, 'vedi_profilo', { p_id: idF });
    vero((await T(p, '.richiesta-voto')).replace(',', '.').includes(String(vf.valutazioni.media)), 'la richiesta mostra il voto di Federico: ' + vf.valutazioni.media);
    vero(/non saprà|Del blocco/i.test(await T(p, '#conversazione')), 'spiega che del blocco non saprà nulla');
    await p.click('a.bottone:has-text("Lascia in attesa")'); await attendi(p, 500);
    vero((await hash(p)) === '#chat' && !!(await p.$('.riga-chat.richiesta:has-text("Federico")')), 'lasciata in attesa: resta tra le richieste');
    await p.click('.riga-chat.richiesta:has-text("Federico")'); await attendi(p, 600);
    const t = await conToast(p, async () => { await p.click('[data-a="chat-blocca"]'); await conferma(p); });
    vero(/non lo saprà/.test(t), 'blocco: «' + t + '»');
    vero(!(await p.$('.riga-chat:has-text("Federico")')), 'Federico sparisce dalle chat di Giulia');
    // rispondere a Marco
    await p.click('.riga-chat.richiesta:has-text("Marco")'); await attendi(p, 600);
    await p.click('[data-a="chat-accetta"]'); await attendi(p, 700);
    vero(!!(await p.$('#modulo-chat')), 'dopo «Rispondi» si può scrivere');
    await p.fill('#modulo-chat textarea', 'Ciao Marco, volentieri!');
    await p.click('#modulo-chat [type=submit]'); await attendi(p, 600);
    const bolle = await tutti(p, '.bolla.mia p');
    vero(bolle[bolle.length - 1] === 'Ciao Marco, volentieri!', 'il messaggio compare');
    vero(!(await p.isVisible('#barra')), 'sul telefono, dentro una chat, la barra in basso sparisce');
    await p.click('[data-a="chat-menu"]'); await attendi(p, 400);
    vero(/Vedi il profilo/.test(await T(p, '.finestra')) && /Blocca/.test(await T(p, '.finestra')), 'menu della chat: vedi il profilo, blocca');
    await p.keyboard.press('Escape'); await attendi(p, 300);
    vero(!(await p.$('.finestra')), 'Esc chiude il menu');
    // la chat attiva con Luca: messaggi e spunte
    await vai(p, '#chat');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 700);
    vero((await c(p, '.bolla')) >= 7, 'la chat con Luca ha i suoi messaggi');
    vero((await c(p, '.bolla.mia .spunte')) > 0, 'le spunte sui miei messaggi');
    await foto(p, 'a08-conversazione');
    vero((await api(p, 'le_mie_chat')).every((x) => !x.non_lette || x.altro.nome !== 'Luca'), 'aperta la chat, i messaggi di Luca sono letti');
    senzaErrori(p, 'chat');
    await p.context().close();
  });

  await scena('Chat come WhatsApp: contatti, emoji, GIF (2 ogni 5 minuti), messaggi a tempo, codice', async () => {
    const p = await nuova(b);
    await entra(p, 'Giulia');
    await vai(p, '#chat');
    vero((await c(p, '.riga-chat .avatar')) === (await c(p, '.riga-chat')) && (await c(p, '.riga-chat')) >= 3, 'ogni contatto ha la sua foto');
    await p.fill('#cerca-chat', 'luc'); await attendi(p, 200);
    vero((await tutti(p, '.riga-chat .riga-alto > b')).join() === 'Luca', 'la ricerca trova il contatto: Luca');
    await p.fill('#cerca-chat', ''); await attendi(p, 200);
    vero(/Messaggio a tempo/.test(await T(p, '.riga-chat:has-text("Luca")')), 'nell\'elenco, l\'ultimo messaggio di Luca è «a tempo»: niente testo');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 700);
    vero((await c(p, '.bolla.gif img.gif')) >= 1, 'le GIF si vedono nella chat');
    // messaggio a tempo ricevuto: si apre con un tocco e sparisce
    vero(!(await T(p, '#messaggi')).includes('tiramisù') && !!(await p.$('[data-a="chat-effimero"]')), 'il messaggio a tempo resta chiuso finché non lo apri');
    await p.click('[data-a="chat-effimero"]'); await attendi(p, 600);
    vero((await T(p, '#messaggi')).includes('tiramisù') && /Sparisce tra \d+ s/.test(await T(p, '.bolla.effimero')), 'aperto: si legge, con il conto alla rovescia');
    await p.evaluate(() => A2B.Dati.prova.passa && A2B.Dati.prova.passa(11));
    await p.waitForFunction(() => !document.querySelector('#messaggi').textContent.includes('tiramisù'), null, { timeout: 15000 }).catch(() => {});
    vero(!(await T(p, '#messaggi')).includes('tiramisù') && /Messaggio sparito/.test(await T(p, '#messaggi')), 'finito il tempo, sparisce');
    // emoji
    await p.click('[data-a="chat-pannello"][data-p="emoji"]'); await attendi(p, 300);
    vero((await c(p, '.emoji-griglia button')) >= 10 && (await c(p, '.emoji-categorie button')) >= 9, 'le emoji: recenti e categorie');
    await p.click('.emoji-griglia button[data-e="😂"]');
    vero((await p.inputValue('#modulo-chat textarea')).includes('😂'), 'un\'emoji entra nel messaggio');
    await p.fill('#modulo-chat textarea', 'Che ridere 😂'); await p.click('#modulo-chat [type=submit]'); await attendi(p, 500);
    vero((await tutti(p, '.bolla.mia p')).pop() === 'Che ridere 😂', 'e parte');
    // GIF di prova: al massimo 2 ogni 5 minuti
    await p.click('[data-a="chat-pannello"][data-p="gif"]'); await attendi(p, 300);
    vero((await c(p, '.gif-griglia button')) >= 6 && /2 GIF ogni 5 minuti/.test(await T(p, '.pannello-chat')), 'le GIF di prova, con il limite scritto');
    const gifPrima = await c(p, '.bolla.mia.gif');
    await p.click('.gif-griglia button[data-rif="gen:gif:festa"]'); await attendi(p, 500);
    await p.click('[data-a="chat-pannello"][data-p="gif"]'); await attendi(p, 300);
    await p.click('.gif-griglia button[data-rif="gen:gif:ok"]'); await attendi(p, 500);
    vero((await c(p, '.bolla.mia.gif')) === gifPrima + 2, 'due GIF mandate');
    await p.click('[data-a="chat-pannello"][data-p="gif"]'); await attendi(p, 300);
    let t = await conToast(p, () => p.click('.gif-griglia button[data-rif="gen:gif:wow"]'));
    vero(/2 GIF ogni 5 minuti/.test(t), 'la terza no: «' + t + '»');
    await p.click('[data-a="chat-pannello"][data-p="gif"]');
    // messaggio a tempo mandato
    await p.click('[data-a="chat-tempo"]'); await p.click('[data-a="chat-tempo"]'); await attendi(p, 200);
    vero(/10 s/.test(await p.getAttribute('#modulo-chat textarea', 'placeholder')), 'il tasto ⏱️ accende i messaggi a tempo (10 secondi)');
    await p.fill('#modulo-chat textarea', 'Questo sparirà'); await p.click('#modulo-chat [type=submit]'); await attendi(p, 500);
    const ultimo = (await api(p, 'apri_chat', { p_chat: 1 })).messaggi.pop();
    vero(ultimo.tipo === 'effimero' && ultimo.secondi === 10 && /sparisce 10 secondi dopo/i.test(await T(p, '.bolla.mia.effimero:last-of-type')), 'parte a tempo, e lo dice');
    // codice di 4 numeri
    const cifre = async (k) => { for (const n of k) await p.click('.finestra-fondo:not(.via) .tastiera-codice [data-n="' + n + '"]'); await attendi(p, 400); };
    await p.click('[data-a="chat-menu"]'); await attendi(p, 300);
    await p.click('.finestra [data-f="codice"]'); await attendi(p, 400);
    await cifre('2580'); await cifre('2580');
    vero((await api(p, 'le_mie_chat')).find((x) => x.id === 1).protetta === true, 'chat protetta con il codice');
    await vai(p, '#chat');
    vero(/Chat protetta/.test(await T(p, '.riga-chat:has-text("Luca")')) && !/Questo sparirà/.test(await T(p, '#elenco-chat')), 'nell\'elenco non si legge niente');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero(!!(await p.$('.blocco-codice')) && !(await p.$('.bolla')), 'per entrare serve il codice');
    for (const n of '1111') await p.click('#codice-chat [data-n="' + n + '"]'); await attendi(p, 500);
    vero(/Codice sbagliato/.test(await T(p, '#codice-esito')) && !(await p.$('.bolla')), 'codice sbagliato: si resta fuori');
    for (const n of '2580') await p.click('#codice-chat [data-n="' + n + '"]'); await attendi(p, 700);
    vero((await c(p, '.bolla')) > 0, 'codice giusto: si entra');
    await vai(p, '#chat'); await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero(!!(await p.$('.blocco-codice')), 'uscendo e rientrando, il codice si richiede');
    for (const n of '2580') await p.click('#codice-chat [data-n="' + n + '"]'); await attendi(p, 700);
    await p.click('[data-a="chat-menu"]'); await attendi(p, 300);
    await p.click('.finestra [data-f="togli-codice"]'); await attendi(p, 600);
    vero((await api(p, 'le_mie_chat')).find((x) => x.id === 1).protetta === false, 'codice tolto');
    senzaErrori(p, 'chat come WhatsApp');
    await p.context().close();
  });

  await scena('Codice 0000: tutto il sito dopo l\'accesso e tutte le chat', async () => {
    const p = await nuova(b, { codici: true });
    await p.click('.persona-prova:has(b:text-is("Giulia"))');
    await p.waitForSelector('.lucchetto-app');
    vero(!(await T(p, '#vista')).includes('Vetrina') && !(await p.$('#barra .scheda')), 'appena entrata Giulia non vede niente');
    await vai(p, '#chat');
    vero(!!(await p.$('.lucchetto-app')), 'neanche andando direttamente alle chat');
    await sblocca(p);
    vero(!(await p.$('.lucchetto-app')) && !!(await p.$('#elenco-chat')), 'con 0000 si vede tutto');
    await p.reload(); await p.waitForFunction(() => !document.querySelector('#vista > .caricamento')); await attendi(p, 500);
    vero(!(await p.$('.lucchetto-app')), 'ricaricando la pagina resta aperto (si richiude chiudendo la scheda o cambiando persona)');
    await vai(p, '#chat');
    const righe = await tutti(p, '.riga-chat');
    vero(righe.length >= 3 && righe.every((x) => /Chat protetta/.test(x)), 'tutte le chat sono protette, senza anteprima dei messaggi');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero(!!(await p.$('.blocco-codice')) && !(await p.$('.bolla')), 'per aprire una chat serve il codice');
    for (const n of '0000') await p.click('#codice-chat [data-n="' + n + '"]');
    await attendi(p, 700);
    vero((await c(p, '.bolla')) > 0, 'con 0000 la chat si apre');
    await entra(p, 'Amministratore');
    vero((await p.getAttribute('[data-a="admin-codice-chat"]', 'aria-checked')) === 'true', 'l\'amministratore vede il codice 0000 su tutte le chat acceso');
    await p.click('[data-a="admin-codice-chat"]'); await attendi(p, 600);
    vero((await p.getAttribute('[data-a="admin-codice-chat"]', 'aria-checked')) === 'false', 'e lo può spegnere');
    await entra(p, 'Giulia');
    await vai(p, '#chat'); await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero(!(await p.$('.blocco-codice')) && (await c(p, '.bolla')) > 0, 'spento, le chat si aprono senza codice');
    senzaErrori(p, 'codici 0000');
    await p.context().close();
  });

  await scena('Segnalazioni: profilo, commento, chat e coda dell\'amministratore', async () => {
    const p = await nuova(b);
    await entra(p, 'Marco');
    const idC = await idDi(p, 'Chiara');
    await vai(p, '#persona-' + idC);
    await p.click('[data-a="persona-segnala"]'); await attendi(p, 300);
    vero((await c(p, '.finestra input[name=motivo]')) === 6, 'si sceglie il motivo tra sei');
    let t = await conToast(p, () => p.click('.finestra [data-f="si"]'));
    vero(/motivo/.test(t), 'senza motivo non parte: «' + t + '»');
    await p.click('[data-a="persona-segnala"]'); await attendi(p, 300);
    await p.check('.finestra input[value=falso]'); await p.fill('#segnala-testo', 'Le foto sembrano di un\'altra persona');
    t = await conToast(p, () => p.click('.finestra [data-f="si"]'));
    vero(/Segnalazione inviata/.test(t), 'segnalazione del profilo inviata');
    if (await p.$('[data-a="persona-segnala-commento"]')) {
      await p.click('[data-a="persona-segnala-commento"]'); await attendi(p, 300);
      await p.check('.finestra input[value=offensivo]');
      t = await conToast(p, () => p.click('.finestra [data-f="si"]'));
      vero(/Segnalazione inviata/.test(t), 'si segnala anche un singolo commento');
    }
    await entra(p, 'Giulia');
    await vai(p, '#chat'); await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    await p.click('[data-a="chat-menu"]'); await attendi(p, 300);
    await p.click('.finestra [data-f="segnala"]'); await attendi(p, 400);
    await p.check('.finestra input[value=spam]');
    t = await conToast(p, () => p.click('.finestra [data-f="si"]'));
    vero(/Segnalazione inviata/.test(t), 'dalla chat: segnalazione con la chat allegata');
    await entra(p, 'Amministratore');
    await vai(p, '#admin-segnalazioni'); await attendi(p, 500);
    const r = await api(p, 'admin_segnalazioni');
    vero(r.aperte >= 2 && (await c(p, '.segnalazione')) === r.elenco.length, 'l\'amministratore vede le segnalazioni da controllare: ' + r.aperte);
    vero(/Profilo falso/.test(await T(p, '#segnalazioni')) && /Giulia/.test(await T(p, '#segnalazioni')) && !!(await p.$('.segnalazione a[href^="#admin-conversazione-"]')),
      'con il motivo, chi ha segnalato chi e il collegamento alla chat');
    await p.click('.segnalazione [data-a="admin-chiudi-segnalazione"]'); await attendi(p, 300);
    await p.fill('#nota-segnalazione', 'Controllato'); await p.click('.finestra [data-f="si"]'); await attendi(p, 600);
    vero((await api(p, 'admin_segnalazioni')).aperte === r.aperte - 1, 'una segnalazione chiusa');
    // decisione motivata: sospensione con il motivo, che la persona legge e può contestare
    const idL = await idDi(p, 'Luca');
    await vai(p, '#admin-utente-' + idL); await attendi(p, 500);
    await p.click('[data-a="admin-sospendi"]'); await attendi(p, 300);
    vero(!!(await p.$('#motivo-decisione')) && !!(await p.$('#base-decisione')), 'per sospendere si scrive il motivo e su quale base');
    await p.fill('#motivo-decisione', 'Spam nelle chat (Regole della comunità)'); await p.click('.finestra [data-f="si"]'); await attendi(p, 600);
    await p.evaluate(() => A2B.Dati.esci()); await p.waitForSelector('.persona-prova');
    await p.click('.persona-prova:has(b:text-is("Luca"))'); await sblocca(p); await attendi(p, 600);
    vero(/Account sospeso/.test(await T(p, '#vista')), 'Luca, sospeso, non entra');
    await p.waitForSelector('#comunicazioni .comunicazione', { timeout: 4000 }).catch(() => {});
    vero(/Spam nelle chat/.test(await T(p, '#comunicazioni')) && /termini d’uso/.test(await T(p, '#comunicazioni')), 'ma legge perché e su quale base');
    await p.click('[data-a="contesta"]'); await attendi(p, 300);
    await p.fill('#testo-contesta', 'Ho mandato solo un messaggio, non era spam'); await p.click('.finestra [data-f="si"]'); await attendi(p, 700);
    vero(/Hai contestato/.test(await T(p, '#comunicazioni')), 'e contesta la decisione');
    await entra(p, 'Amministratore');
    vero((await api(p, 'admin_segnalazioni')).contestazioni.some((k) => /non era spam/.test(k.contestazione)), 'l\'amministratore vede la contestazione');
    senzaErrori(p, 'segnalazioni');
    await p.context().close();
  });

  await scena('Regole europee: segnalazione pubblica senza account e contatti', async () => {
    const p = await nuova(b);
    vero(/Segnala un contenuto illegale/.test(await T(p, '.link-legali')) && /Contatti/.test(await T(p, '.link-legali')), 'dall\'entrata: contatti e segnalazione di contenuti illegali');
    await p.click('.link-legali a[href="#segnala"]'); await attendi(p, 400);
    vero(!!(await p.$('#modulo-segnala')) && !(await p.$('.lucchetto-app')), 'il modulo si apre senza account e senza codice');
    let t = await conToast(p, () => p.click('#modulo-segnala [type=submit]'));
    vero(/dove si trova/i.test(t), 'senza dati: «' + t + '»');
    await p.fill('#modulo-segnala input[name=contenuto]', 'Nicola'); await p.fill('#modulo-segnala textarea', 'Chiede soldi in cambio di incontri');
    t = await conToast(p, () => p.click('#modulo-segnala [type=submit]'));
    vero(/buona fede/.test(t), 'serve la dichiarazione di buona fede: «' + t + '»');
    await p.check('#modulo-segnala input[name=buona_fede]');
    t = await conToast(p, () => p.click('#modulo-segnala [type=submit]'));
    vero(/nome ed email/.test(t), 'e nome ed email per rispondere: «' + t + '»');
    await p.fill('#modulo-segnala input[name=nome]', 'Mario'); await p.fill('#modulo-segnala input[name=email]', 'mario@esempio.it');
    await p.click('#modulo-segnala [type=submit]'); await attendi(p, 600);
    vero(/Segnalazione ricevuta/.test(await T(p, '#esito-segnala')), 'segnalazione ricevuta, con il numero');
    await vai(p, '#contatti');
    vero(/Chi gestisce Hey U!/.test(await T(p, '.pagina')) && /03606720831/.test(await T(p, '.pagina')) && /Autorità/.test(await T(p, '.pagina')), 'la pagina contatti: chi gestisce, come scrivere, autorità');
    await vai(p, '#termini');
    vero(/incontri a pagamento/.test(await T(p, '.legale')) && /contestarla/.test(await T(p, '.legale')), 'nei termini: niente incontri a pagamento, moderazione con decisioni motivate e contestazione');
    await vai(p, ''); await attendi(p, 300);
    await entra(p, 'Amministratore');
    const sx = (await api(p, 'admin_segnalazioni')).elenco.find((x) => x.esterna);
    vero(sx && sx.segnalante_email === 'mario@esempio.it' && sx.segnalato && sx.segnalato.nome === 'Nicola', 'l\'amministratore la trova, collegata a Nicola');
    senzaErrori(p, 'regole europee');
    await p.context().close();
  });

  await scena('Blocco invisibile in una chat già aperta (Giulia blocca Luca)', async () => {
    const p = await nuova(b);
    await entra(p, 'Luca');
    await vai(p, '#chat');
    await p.click('.riga-chat:has-text("Giulia")'); await attendi(p, 600);
    const elencoPrima = await T(p, '#elenco-chat');
    await entra(p, 'Giulia');
    await vai(p, '#chat');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    await p.click('[data-a="chat-menu"]'); await attendi(p, 300);
    await p.click('.finestra button:has-text("Blocca")'); await attendi(p, 300);
    await conferma(p);
    await entra(p, 'Luca');
    await vai(p, '#chat');
    vero((await T(p, '#elenco-chat')) === elencoPrima, 'Luca vede le sue chat identiche a prima');
    await p.click('.riga-chat:has-text("Giulia")'); await attendi(p, 600);
    vero(!!(await p.$('#modulo-chat')), 'Luca può ancora scrivere');
    await p.fill('#modulo-chat textarea', 'Ci sei? (scritto dopo il blocco)');
    await p.click('#modulo-chat [type=submit]'); await attendi(p, 600);
    const mie = await tutti(p, '.bolla.mia p');
    vero(mie[mie.length - 1] === 'Ci sei? (scritto dopo il blocco)', 'per Luca il messaggio è partito');
    await entra(p, 'Giulia');
    await vai(p, '#profilo');
    vero(/Luca/.test(await T(p, '#lista-bloccati')), 'Luca è tra i bloccati di Giulia');
    await p.click('#lista-bloccati [data-a="profilo-sblocca"]'); await attendi(p, 300);
    if (await p.$('.finestra')) await conferma(p); else await attendi(p, 400);
    await vai(p, '#chat');
    await p.click('.riga-chat:has-text("Luca")'); await attendi(p, 600);
    vero(!(await T(p, '#conversazione')).includes('Ci sei?'), 'sbloccato Luca, Giulia non vedrà mai il messaggio scritto durante il blocco');
    await entra(p, 'Amministratore');
    const conv = (await api(p, 'admin_elenco_chat', {})).find((x) => [x.da.nome, x.a.nome].sort().join() === 'Giulia,Luca');
    await vai(p, '#admin-conversazione-' + conv.id);
    await foto(p, 'a09-admin-nascosto');
    vero((await T(p, '.pagina')).includes('Ci sei?'), 'l\'amministratore vede anche il messaggio fermato dal blocco');
    vero((await c(p, '.bolla.nascosta')) >= 1, 'ed è segnato come non consegnato');
    senzaErrori(p, 'blocco invisibile');
    await p.context().close();
  });

  await scena('Il mio profilo: valutazione mistero, modifica, pausa, bloccati, scartati, preferiti', async () => {
    const p = await nuova(b);
    await entra(p, 'Giulia');
    await vai(p, '#profilo');
    await foto(p, 'a10-profilo');
    const testo = await T(p, '.pagina.profilo');
    vero(/La tua valutazione è un mistero/.test(testo), 'il riquadro «mistero»');
    vero(!/\/10|valutazioni ricevute|\d,\d/.test(testo), 'nessun numero dei miei voti');
    const me = await p.evaluate(() => A2B.Dati.utente());
    await vai(p, '#persona-' + me);
    await foto(p, 'a11-io-visto-dagli-altri');
    vero(!!(await p.$('.mistero')) && !(await p.$('.voti-numero')) && !(await p.$('.commento')), 'il mio profilo «visto dagli altri»: niente voti né commenti');
    vero(!(await p.$('#modulo-voto')) && !(await p.$('#modulo-richiesta')), 'e non posso votarmi o scrivermi');
    // modifica
    await vai(p, '#modifica');
    await foto(p, 'a12-modifica');
    await p.fill('textarea[name=descrizione]', 'Descrizione cambiata dalla prova automatica.');
    await p.click('#modulo-profilo [type=submit]'); await attendi(p, 700);
    vero((await hash(p)) === '#profilo' && /cambiata dalla prova/.test(await T(p, '.pagina.profilo')), 'modifica salvata');
    // in pausa
    await p.click('[data-a="profilo-visibile"]'); await attendi(p, 600);
    vero((await api(p, 'io_profilo')).visibile === false && /In pausa/.test(await T(p, '.io-scheda')), 'in pausa: non compare nelle ricerche');
    await p.click('[data-a="profilo-visibile"]'); await attendi(p, 600);
    vero((await api(p, 'io_profilo')).visibile === true, 'di nuovo visibile');
    vero(/Fatti trovare: più il profilo è completo, più richieste riceverai/.test(await T(p, '.io-ruolo')) && !/\b[AB]\b/.test(await T(p, '.io-ruolo')) && !(await p.$('#lista-scartati')), 'in alto nel profilo: «Fatti trovare…», senza A o B; niente «persone a cui hai detto no»');
    // la vetrina della B
    await vai(p, '#scopri'); await attendi(p, 500);
    vero((await hash(p)) === '#vetrina', 'una B che va in Scopri arriva alla sua vetrina');
    const schede = (await tutti(p, '#barra .scheda span')).join();
    vero(/Vetrina/.test(schede) && !/Scopri|Preferiti/.test(schede), 'le schede di una B: ' + schede);
    const vt = await api(p, 'la_mia_vetrina');
    vero((await c(p, '.piu-cercate li')) === vt.piu_cercate.length && vt.piu_cercate.length > 0 && (await c(p, '.piu-cercate li.mio')) === vt.piu_cercate.filter((x) => x.mio).length,
      'la vetrina mostra cosa cercano di più le A, segnando quello che Giulia ha già');
    vero(new RegExp('^' + vt.preferiti + '\\s*persone ti hanno tra i preferiti').test(await T(p, '.tessere-numeri .tessera-numero')), 'e quante A l\'hanno tra i preferiti: ' + vt.preferiti);
    vero(/Il tuo profilo · \d+%/.test(await T(p, '.vetrina-completo h2')) && !!(await p.$('.vetrina-completo a[href="#modifica"]')), 'quanto è completo il profilo, con il tasto per completarlo');
    await foto(p, 'a12b-vetrina');
    // scartati e preferiti: sono cose delle A (Marco)
    await entra(p, 'Marco');
    await vai(p, '#profilo');
    vero(/Elena/.test(await T(p, '#lista-scartati')), 'Elena tra le persone a cui Marco ha detto no');
    await p.click('#lista-scartati li:has-text("Elena") [data-a="profilo-riprendi"]'); await attendi(p, 600);
    vero(!/Elena/.test(await T(p, '#lista-scartati')), 'Elena rimessa in Scopri');
    vero((await api(p, 'cerca_profili', { p_valori: [], p_limite: 50 })).some((x) => x.nome === 'Elena'), 'e ora Scopri la trova');
    // preferiti
    await vai(p, '#preferiti');
    await foto(p, 'a13-preferiti');
    const pref = await tutti(p, '.mini-scheda');
    vero(pref.length === (await api(p, 'i_miei_preferiti')).length && pref.length >= 2, 'preferiti: ' + pref.length);
    await p.click('.mini-scheda'); await attendi(p, 600);
    vero((await hash(p)).startsWith('#persona-'), 'dai preferiti si apre il profilo');
    // cambia persona
    await vai(p, '#profilo');
    await p.click('.prova-box [data-a="esci"]'); await attendi(p, 500);
    vero(!!(await p.$('.persona-prova')), 'cambia persona: si torna alla scelta');
    senzaErrori(p, 'profilo');
    await p.context().close();
  });

  await scena('Nuovo profilo: controlli, foto, genere obbligatorio, poi gli altri lo trovano', async () => {
    const p = await nuova(b);
    await p.click('[data-a="accesso-modo"][data-modo="registrati"]'); await attendi(p);
    vero(/nome d.arte/i.test(await T(p, '.avviso-anonimo')), 'all\'iscrizione si dice chiaro: nessuno usa il proprio nome');
    await p.fill('#modulo-accesso input[name=nome]', 'Giulia'); await p.fill('#modulo-accesso input[name=password]', 'segreta123');
    const carte = await tutti(p, '.carta-ruolo');
    vero(carte.length === 2 && /Sono una A/.test(carte[0]) && /Sono una B/.test(carte[1]) && carte.every((x) => (x.match(/\./g) || []).length >= 3),
      'all\'iscrizione si sceglie: A (cerca e scrive) o B (si fa trovare), ognuna spiegata in tre frasi');
    vero(/scrivere per prima/.test(carte[0]) && /Non scrivi per prima/.test(carte[1]) && /caratteristiche/.test(carte[1]), 'la A scrive per prima; la B si fa trovare con le caratteristiche');
    let t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/una A .*o una B/.test(t), 'senza scegliere A o B: «' + t + '»');
    await p.check('input[name=ruolo][value=b]');
    vero(/Password persa = account perso/.test(await T(p, '.avviso-password')) && /non viene registrata in nessun sistema/.test(await T(p, '.avviso-password')) && /almeno 6 caratteri/.test(await T(p, '.avviso-password')),
      'all\'iscrizione si avvisa: la password non è registrata da nessuna parte, persa = account perso; consigliati almeno 6 caratteri');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/nome d.arte/.test(t), 'senza promettere il nome d\'arte: «' + t + '»');
    await p.check('input[name=anonimo]');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/accettare i termini/.test(t), 'senza accettare termini e privacy: «' + t + '»');
    await p.check('input[name=termini]');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/già preso/.test(t), 'un nome d\'arte già usato non si può prendere: «' + t + '»');
    await p.fill('#modulo-accesso input[name=nome]', 'Prova');
    await p.fill('#modulo-accesso input[name=password]', 'corta');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/almeno 6 caratteri/.test(t), 'password corta: «' + t + '»');
    await p.fill('#modulo-accesso input[name=password]', 'segreta123');
    await p.click('#modulo-accesso [type=submit]'); await attendi(p, 700);
    await sblocca(p);
    vero((await hash(p)) === '#benvenuto', 'iscritta con nome d\'arte e password: si apre «benvenuto»');
    await foto(p, 'a14-benvenuto');
    vero((await p.inputValue('input[name=nome]')) === 'Prova' && (await p.getAttribute('input[name=nome]', 'readonly')) !== null, 'il nome d\'arte è già scritto e non si cambia');
    vero((await p.$('input[name=ruolo][value=b]:checked')) !== null && /Fatti trovare/.test(await T(p, '.consiglio-b')), 'nel profilo c\'è già «B», con il consiglio di compilare tutte le caratteristiche');
    t = await conToast(p, () => p.click('#modulo-profilo [type=submit]'));
    vero(/anno di nascita/i.test(t), 'senza anno: «' + t + '»');
    vero(Number(await p.getAttribute('input[name=anno]', 'max')) === new Date().getFullYear() - 18, 'si chiede solo l\'anno, al massimo di 18 anni fa');
    await p.fill('input[name=anno]', String(new Date().getFullYear() - 17));
    t = await conToast(p, () => p.click('#modulo-profilo [type=submit]'));
    vero(/18 anni/.test(t), 'minorenne: «' + t + '»');
    await p.fill('input[name=anno]', '1994');
    t = await conToast(p, () => p.click('#modulo-profilo [type=submit]'));
    vero(/Genere/.test(t), 'senza genere: «' + t + '»');
    vero(/nome d.arte/i.test(await T(p, '.avviso-anonimo')) && /Nome d.arte/.test(await T(p, 'label.campo:has(input[name=nome]) > span')), 'si chiede solo un nome d\'arte, con l\'avviso «nessun nome vero»');
    vero(!(await p.$('input[type=file][multiple]')) && (await p.getAttribute('#scegli-arte', 'accept')) === 'image/jpeg,image/png,image/webp', 'si allega una sola foto, e solo immagini (niente video)');
    await p.setInputFiles('#scegli-arte', path.join(RADICE, 'icone', 'icona-512.png')); await attendi(p, 900);
    vero((await c(p, '.foto-casella.piena')) === 1 && (await c(p, '.foto-tipo.arte')) === 1, 'la foto d\'arte è caricata');
    vero(!(await p.$('#scegli-arte')) && /già messa/.test(await T(p, '#foto-comandi')), 'una sola foto d\'arte: il tasto per allegarne un\'altra sparisce');
    await p.click('[data-a="foto-scatta"]');
    await p.waitForSelector('.fotocamera .scatto:not([disabled])', { timeout: 8000 });
    vero(!!(await p.$('.fotocamera[role=dialog] video')), 'le altre foto si scattano con la fotocamera dentro l\'app');
    await p.click('.fotocamera .scatto'); await attendi(p, 900);
    vero(!(await p.$('.fotocamera')) && (await c(p, '.foto-casella.piena')) === 2, 'foto scattata e aggiunta');
    await p.click('[data-a="foto-scatta"]'); await p.waitForSelector('.fotocamera'); await p.keyboard.press('Escape'); await attendi(p, 300);
    vero(!(await p.$('.fotocamera')) && (await c(p, '.foto-casella.piena')) === 2, 'chiudendo la fotocamera non si aggiunge niente');
    await p.click('[data-a="foto-prova"]'); await attendi(p, 400);
    vero((await c(p, '.foto-casella.piena')) === 3, 'tre foto (arte, scatto, scatto di prova)');
    const prima = await p.getAttribute('.foto-casella.piena img', 'src');
    await p.click('.foto-casella.piena:nth-child(2) [data-a="foto-prima"]'); await attendi(p, 300);
    vero((await p.getAttribute('.foto-casella.piena img', 'src')) !== prima, 'la seconda foto diventa la principale');
    await p.click('.foto-casella.piena:nth-child(3) [data-a="foto-togli"]'); await attendi(p, 300);
    vero((await c(p, '.foto-casella.piena')) === 2, 'una foto tolta');
    const mie = await p.$$eval('.foto-casella.piena .foto-tipo', (x) => x.map((e) => e.classList.contains('arte')));
    vero(mie.filter(Boolean).length === 1, 'resta una sola foto d\'arte');
    await p.click('[data-a="profilo-voce"]:has-text("Altro")');
    await p.fill('textarea[name=descrizione]', 'Profilo creato dalla prova automatica.');
    await p.click('#modulo-profilo [type=submit]'); await attendi(p, 800);
    vero((await hash(p)) === '#vetrina', 'salvato: una B va nella sua vetrina');
    vero((await api(p, 'io_profilo')).ruolo === 'b', 'ed è una B nel database');
    vero((await api(p, 'io_profilo')).eta === new Date().getFullYear() - 1994, 'età dall\'anno di nascita');
    // si esce e si rientra con nome d'arte e password
    await p.evaluate(() => A2B.Dati.esci()); await p.waitForSelector('#modulo-accesso');
    await p.fill('#modulo-accesso input[name=nome]', 'prova'); await p.fill('#modulo-accesso input[name=password]', 'sbagliata99');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/sbagliati/.test(t), 'password sbagliata: «' + t + '»');
    await p.fill('#modulo-accesso input[name=password]', 'segreta123');
    await p.click('#modulo-accesso [type=submit]'); await attendi(p, 700);
    await sblocca(p);
    vero((await hash(p)) === '#vetrina' && (await api(p, 'io_profilo')).nome === 'Prova', 'rientra con nome d\'arte (maiuscole o minuscole) e password');
    await vai(p, '#modifica');
    vero(!(await p.$('input[name=ruolo]')) && /Fatti trovare/.test(await T(p, '.ruolo-fisso')), 'una volta scelto non si cambia più (e si legge solo «Fatti trovare…»)');
    await entra(p, 'Marco');
    vero((await api(p, 'cerca_profili', { p_valori: [3], p_limite: 50 })).some((x) => x.nome === 'Prova'), 'Marco (una A), cercando «Altro», trova la nuova B');
    senzaErrori(p, 'nuovo profilo');
    await p.context().close();
  });

  await scena('Amministratore (computer): persone, dettagli, anteprima, sospensione, ruoli, voti, chat, filtri', async () => {
    const p = await nuova(b, { vista: { width: 1280, height: 800 } });
    await entra(p, 'Amministratore');
    vero((await hash(p)) === '#admin', 'l\'amministratore senza profilo va nel pannello');
    // controllo: tutto il sistema in una pagina
    await vai(p, '#admin-controllo'); await attendi(p, 500);
    const k = await api(p, 'admin_controllo');
    const tc = await T(p, '#controllo');
    vero(/Iscrizioni/.test(tc) && /Ultime iscrizioni/.test(tc) && /Lingue/.test(tc) && /Privacy/.test(tc) && /Filtri più usati/.test(tc), 'pannello Controllo: iscrizioni, lingue, privacy, filtri più usati');
    vero((await c(p, '#controllo .elenco-semplice li')) >= Math.min(20, k.ultime.length) && /Al massimo 5 iscrizioni ogni 2 minuti/.test(tc), 'con le ultime iscrizioni e il limite attuale');
    await p.fill('#limite-iscrizioni input[name=quante]', '7'); await p.click('#limite-iscrizioni [type=submit]'); await attendi(p, 600);
    vero((await api(p, 'admin_controllo')).iscrizioni.limite === 7, 'il limite si cambia da qui');
    await p.click('[data-a="admin-limite-via"]'); await attendi(p, 600);
    vero((await api(p, 'admin_controllo')).iscrizioni.limite === null, 'e si può togliere');
    await api(p, 'admin_limite_iscrizioni', { p_quante: 5 });
    await vai(p, '#admin');
    await foto(p, 'a20-admin');
    const r = await api(p, 'admin_riepilogo');
    vero((await T(p, '#riepilogo')).includes(String(r.profili)), 'riepilogo: ' + r.profili + ' profili');
    await p.fill('#cerca-persone input', 'fede'); await p.click('#cerca-persone button'); await attendi(p, 500);
    vero((await c(p, '.riga-admin')) === 1, 'ricerca «fede»: una persona');
    await p.click('.riga-admin:has-text("Federico")'); await attendi(p, 700);
    await foto(p, 'a21-admin-utente');
    vero(/federico@a2b\.prova/.test(await T(p, '.admin-utente')), 'si vede l\'email');
    const mediaF = (await api(p, 'admin_utente', { p_id: await idDi(p, 'Federico') })).valutazione.media;
    vero((await T(p, '.admin-utente')).includes(String(mediaF).replace('.', ',')), 'l\'admin vede la media di Federico: ' + mediaF);
    await p.click('[data-a="admin-scheda"][data-s="ricevute"]'); await attendi(p, 300);
    vero((await c(p, '.admin-dettaglio .riga-voto, .admin-dettaglio li')) > 0, 'voti ricevuti con chi li ha dati');
    await p.click('[data-a="admin-scheda"][data-s="blocchi"]'); await attendi(p, 300);
    vero(/Chiara/.test(await T(p, '.admin-dettaglio')) && /Sara/.test(await T(p, '.admin-dettaglio')), 'blocchi ricevuti da Chiara e Sara');
    // anteprima con gli occhi di Federico
    await p.click('[data-a="admin-anteprima"]'); await attendi(p, 800);
    await foto(p, 'a22-anteprima');
    vero(/come Federico/.test(await T(p, '.banda-anteprima')), 'banda: «Stai guardando l\'app come Federico»');
    vero(!!(await p.$('.mistero')) && !(await p.$('.voti-numero')), 'in anteprima il suo profilo ha la valutazione nascosta, come la vede lui');
    await p.click('#barra .scheda[data-scheda="chat"]'); await attendi(p, 700);
    vero(/Giulia/.test(await T(p, '#elenco-chat')) && /In attesa/.test(await T(p, '#elenco-chat')), 'le sue chat: la richiesta a Giulia «in attesa»');
    await p.click('#barra .scheda[data-scheda="scopri"]'); await attendi(p, 600);
    await p.click('[data-a="scopri-cerca"]'); await attendi(p, 700);
    let t = await conToast(p, () => p.click('[data-a="scopri-si"]'));
    vero(/Anteprima/.test(t), 'swipe in anteprima non salvato: «' + t + '»');
    await p.click('[data-a="esci-anteprima"]'); await attendi(p, 700);
    vero((await hash(p)).startsWith('#admin-utente-') && !(await p.$('.banda-anteprima')), 'uscita dall\'anteprima');
    // sospendi e riattiva
    const idF = await idDi(p, 'Federico');
    await p.click('[data-a="admin-sospendi"]'); await conferma(p);
    vero(/Riattiva/.test(await T(p, '[data-a="admin-sospendi"]')), 'Federico sospeso');
    vero(!(await api(p, 'admin_utenti', { p_cerca: 'fede' }))[0] || (await api(p, 'admin_utenti', { p_cerca: 'fede' }))[0].sospeso === true, 'sospeso nel database');
    await p.click('[data-a="admin-sospendi"]'); await attendi(p, 300);
    if (await p.$('.finestra')) await conferma(p); else await attendi(p, 400);
    vero(/Sospendi/.test(await T(p, '[data-a="admin-sospendi"]')), 'Federico riattivato');
    // dare e togliere l'amministrazione
    await p.click('[data-a="admin-ruolo"]'); await conferma(p);
    vero(/Togli amministrazione/.test(await T(p, '[data-a="admin-ruolo"]')), 'Federico diventa amministratore');
    await p.click('[data-a="admin-ruolo"]'); await conferma(p);
    vero(/Dai amministrazione/.test(await T(p, '[data-a="admin-ruolo"]')), 'e torna normale');
    vero((await api(p, 'admin_utente', { p_id: idF })).admin === false, 'nel database non è più admin');
    // valutazioni
    await vai(p, '#admin-valutazioni');
    await foto(p, 'a23-admin-valutazioni');
    const v0 = (await api(p, 'admin_riepilogo')).valutazioni;
    await p.click('[data-a="admin-elimina-voto"]'); await conferma(p);
    vero((await api(p, 'admin_riepilogo')).valutazioni === v0 - 1, 'una valutazione eliminata');
    // chat
    await vai(p, '#admin-chat');
    await p.click('[data-a="admin-stato-chat"][data-s="bloccata"]'); await attendi(p, 500);
    const bl = await api(p, 'admin_elenco_chat', { p_stato: 'bloccata' });
    vero((await c(p, '#elenco-chat-admin .riga-admin')) === bl.length, 'chat con un blocco: ' + bl.length);
    await p.click('#elenco-chat-admin .riga-admin'); await attendi(p, 600);
    vero((await hash(p)).startsWith('#admin-conversazione-') && (await c(p, '.bolla')) > 0, 'si apre la conversazione');
    // filtri: rinomina, nuovo filtro con voci, poi eliminato
    await vai(p, '#admin-filtri');
    await foto(p, 'a24-admin-filtri');
    await p.click('.voci-admin li:has-text("Maschio") [data-a="voce-modifica"]'); await attendi(p, 300);
    await p.fill('#v-nome', 'Toni'); await conferma(p);
    vero(/Toni/.test(await T(p, '.voci-admin')), 'voce rinominata');
    await p.click('[data-a="filtro-nuovo"]'); await attendi(p, 300);
    await p.fill('#f-nome', 'Animali'); await p.fill('#f-domanda', 'Hai animali?'); await p.selectOption('#f-tipo', 'multiplo');
    await conferma(p);
    vero((await c(p, '.filtro-admin')) === 11, 'nuovo filtro «Animali», dopo i 10 di partenza');
    for (const voce of ['Cane', 'Gatto']) {
      await p.click('.filtro-admin:has-text("Animali") [data-a="voce-nuova"]'); await attendi(p, 300);
      await p.fill('#v-nome', voce); await conferma(p);
    }
    vero(/Cane/.test(await T(p, '.filtro-admin:has-text("Animali")')) && /Gatto/.test(await T(p, '.filtro-admin:has-text("Animali")')), 'voci «Cane» e «Gatto»');
    await p.click('.filtro-admin:has-text("Animali") [data-a="filtro-su"]'); await attendi(p, 500);
    vero(/Animali/.test((await tutti(p, '.filtro-admin h2'))[9] || ''), 'filtro spostato su di un posto');
    await entra(p, 'Marco');
    vero(/Animali/.test(await T(p, '.pagina')) && /Toni/.test(await T(p, '.pagina')), 'Marco in Scopri vede il nuovo filtro e il nome nuovo');
    await vai(p, '#modifica');
    vero(/Hai animali\?/.test(await T(p, '#modulo-profilo')), 'e nel suo profilo la nuova domanda');
    await entra(p, 'Amministratore');
    await vai(p, '#admin-filtri');
    await p.click('.filtro-admin:has-text("Animali") [data-a="filtro-elimina"]'); await conferma(p);
    await p.click('.voci-admin li:has-text("Toni") [data-a="voce-modifica"]'); await attendi(p, 300);
    await p.fill('#v-nome', 'Maschio'); await conferma(p);
    vero((await c(p, '.filtro-admin')) === 10 && /Maschio/.test(await T(p, '.voci-admin')), 'tutto rimesso com\'era');
    senzaErrori(p, 'amministratore');
    await p.context().close();
  });

  await scena('Due schede insieme: i messaggi arrivano senza ricaricare', async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('a2b_maggiorenne', 'si'); } catch (e) { /* niente */ } });
    const apri = async () => { const p = await ctx.newPage(); p.errori = []; p.on('pageerror', (e) => p.errori.push(e.message)); await p.goto(BASE + 'index.html'); await p.waitForSelector('.persona-prova'); return p; };
    const A = await apri();
    await A.evaluate(() => A2B.Dati.prova.codiceChat(null)); // qui si prova il tempo reale, non il codice delle chat
    await A.click('.persona-prova:has(b:text-is("Giulia"))'); await attendi(A, 500); await sblocca(A);
    const B = await apri();
    await B.click('.persona-prova:has(b:text-is("Marco"))'); await attendi(B, 500); await sblocca(B);
    await vai(B, '#chat'); await B.click('.riga-chat:has-text("Giulia")'); await attendi(B, 500);
    await A.bringToFront();
    await vai(A, '#chat'); await A.click('.riga-chat.richiesta:has-text("Marco")'); await attendi(A, 500);
    await A.click('[data-a="chat-accetta"]'); await attendi(A, 500);
    await A.fill('#modulo-chat textarea', 'Ciao Marco, dalla scheda accanto!');
    await A.click('#modulo-chat [type=submit]'); await attendi(A, 400);
    await B.bringToFront(); await attendi(B, 1000);
    vero((await tutti(B, '.bolla p')).includes('Ciao Marco, dalla scheda accanto!'), 'Marco riceve il messaggio senza ricaricare');
    vero(!!(await B.$('#modulo-chat')), 'e ora può rispondere');
    await B.fill('#modulo-chat textarea', 'Ricevuto!'); await B.click('#modulo-chat [type=submit]'); await attendi(B, 400);
    await A.bringToFront(); await attendi(A, 1000);
    vero((await tutti(A, '.bolla p')).includes('Ricevuto!'), 'Giulia riceve la risposta');
    vero((await tutti(A, '.bolla.mia .spunte')).pop() === '✓✓', 'e vede le due spunte: letto');
    vero(A.errori.length + B.errori.length === 0, 'nessun errore: ' + A.errori.concat(B.errori).join(' | '));
    await ctx.close();
  });
}

/* =====================================================================
 * PARTE B · versione vera, con un Supabase finto
 * ===================================================================== */
async function parteB(b) {
  await scena('Versione vera: accesso, errori, uscita', async () => {
    const p = await nuova(b, { vera: true });
    vero(!!(await p.$('#modulo-accesso')), 'si apre la pagina di accesso');
    await foto(p, 'b01-accesso');
    vero(!(await p.$('input[name=email]')) && !(await p.$('[data-modo="recupera"]')), 'niente email, nemmeno nella versione vera');
    await p.fill('input[name=nome]', 'Marco'); await p.fill('input[name=password]', 'sbagliata99');
    let t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/Nome d.arte o password sbagliati/.test(t), 'password sbagliata: «' + t + '»');
    await p.fill('input[name=password]', 'corta');
    t = await conToast(p, () => p.click('#modulo-accesso [type=submit]'));
    vero(/almeno 6 caratteri/.test(t), 'password corta: «' + t + '»');
    await p.fill('input[name=password]', 'password123');
    await p.click('#modulo-accesso [type=submit]');
    await sblocca(p);
    await p.waitForFunction(() => location.hash === '#scopri', null, { timeout: 5000 }).catch(() => {});
    vero((await hash(p)) === '#scopri', 'Marco (una A) entra in Scopri');
    await p.click('[data-a="scopri-cerca"]'); await attendi(p, 700);
    await p.click('[data-a="scopri-si"]'); await attendi(p, 500);
    vero(await p.evaluate(() => window.__finto.rpc.includes('scegli')), 'lo swipe arriva al database');
    await p.evaluate(() => { window.__finto.rompi = 'JWT expired'; });
    t = await conToast(p, () => p.click('[data-a="scopri-si"]'));
    vero(/Sessione scaduta/.test(t), 'sessione scaduta: «' + t + '»');
    await p.evaluate(() => { window.__finto.rompi = 'Failed to fetch'; });
    t = await conToast(p, () => p.click('[data-a="scopri-si"]'));
    vero(/Connessione assente/.test(t), 'senza rete: «' + t + '»');
    await p.evaluate(() => { window.__finto.rompi = null; });
    await p.reload(); await p.waitForFunction(() => !document.querySelector('#vista > .caricamento')); await attendi(p, 600);
    vero((await hash(p)) === '#scopri', 'ricaricando la pagina si resta dentro');
    await vai(p, '#profilo');
    await foto(p, 'b02-profilo-vero');
    vero(!!(await p.$('[data-a="elimina-account"]')), 'nel profilo c\'è «elimina account»');
    await p.click('.pagina.profilo [data-a="esci"]'); await attendi(p, 700);
    vero(!!(await p.$('#modulo-accesso')), 'uscita: di nuovo l\'accesso');
    senzaErrori(p, 'versione vera');
    await p.context().close();
  });

  await scena('Versione vera: iscrizione con nome d\'arte, profilo con foto caricata', async () => {
    const p = await nuova(b, { vera: true });
    await p.click('[data-a="accesso-modo"][data-modo="registrati"]'); await attendi(p);
    await foto(p, 'b03-registrati');
    await p.click('#modulo-accesso a[href="#termini"]'); await attendi(p, 400);
    vero(/Termini d.uso/.test(await T(p, 'h1')) && /10 richieste di chat al giorno/.test(await T(p, '.legale')), 'i termini d\'uso si leggono anche senza account');
    await p.click('.legale p.centro a[href="#privacy"]'); await attendi(p, 400);
    vero(/Informativa privacy/.test(await T(p, 'h1')) && /03606720831/.test(await T(p, '.legale')), 'e l\'informativa privacy, con il titolare');
    await p.evaluate(() => { location.hash = ''; }); await attendi(p, 400);
    await p.click('[data-a="accesso-modo"][data-modo="registrati"]'); await attendi(p);
    await p.fill('input[name=nome]', 'Nuova'); await p.fill('input[name=password]', 'segreta123');
    await p.check('input[name=ruolo][value=b]'); await p.check('input[name=anonimo]'); await p.check('input[name=termini]');
    await p.click('#modulo-accesso [type=submit]');
    await sblocca(p);
    await p.waitForFunction(() => location.hash === '#benvenuto', null, { timeout: 5000 }).catch(() => {});
    vero((await hash(p)) === '#benvenuto', 'iscritta senza email: si completa il profilo');
    vero(await p.evaluate(() => Object.keys(window.__finto.password).includes('nuova@nomi.a2b.invalid')), 'sul server l\'account è legato al nome d\'arte, non a un\'email');
    vero((await p.inputValue('input[name=nome]')) === 'Nuova', 'il nome d\'arte è già scritto');
    await p.fill('input[name=anno]', '1990');
    await p.setInputFiles('#scegli-arte', path.join(RADICE, 'icone', 'icona-512.png')); await attendi(p, 1200);
    await p.click('[data-a="foto-scatta"]'); await p.waitForSelector('.fotocamera .scatto:not([disabled])', { timeout: 8000 });
    await p.click('.fotocamera .scatto'); await attendi(p, 1200);
    const caricate = await p.evaluate(() => window.__finto.caricate.slice());
    vero(caricate.length === 2 && /^[0-9a-f-]{36}\/arte-[0-9a-f-]+\.jpg$/.test(caricate[0]) && /^[0-9a-f-]{36}\/scatto-[0-9a-f-]+\.jpg$/.test(caricate[1]),
      'le foto vanno nella cartella della persona, segnate arte/scatto: ' + caricate.join(' '));
    vero(/finto\.supabase\.co\/storage\/v1\/object\/public\/foto\//.test(await p.getAttribute('.foto-casella.piena img', 'src')), 'e si vede dal cloud');
    await p.click('[data-a="profilo-voce"]:has-text("Femmina")');
    await p.click('#modulo-profilo [type=submit]'); await attendi(p, 800);
    vero((await hash(p)) === '#vetrina', 'profilo salvato: la nuova B è nella sua vetrina');
    senzaErrori(p, 'iscrizione');
    await p.context().close();
  });

  await scena('Versione vera: GIF cercate su GIPHY', async () => {
    const p = await nuova(b, { vera: true });
    await p.fill('input[name=nome]', 'Luca'); await p.fill('input[name=password]', 'password123');
    await p.click('#modulo-accesso [type=submit]');
    await sblocca(p);
    await p.waitForFunction(() => location.hash === '#scopri', null, { timeout: 5000 }).catch(() => {});
    await vai(p, '#chat'); await p.click('.riga-chat:has-text("Giulia")'); await attendi(p, 700);
    global.giphyChieste = [];
    await p.click('[data-a="chat-pannello"][data-p="gif"]'); await attendi(p, 700);
    vero(global.giphyChieste.some((u) => /\/v1\/gifs\/trending\?api_key=chiave-giphy-finta/.test(u)), 'aprendo le GIF si chiedono quelle di tendenza a GIPHY, con la chiave');
    vero((await c(p, '.gif-griglia button')) === 2 && /Powered by GIPHY/.test(await T(p, '.pannello-chat')), 'si vedono, con «Powered by GIPHY»');
    await p.fill('#gif-q', 'ciao'); await attendi(p, 900);
    vero(global.giphyChieste.some((u) => /\/v1\/gifs\/search\?.*&q=ciao/.test(u)), 'la ricerca va a GIPHY');
    await p.click('.gif-griglia button'); await attendi(p, 700);
    vero((await p.getAttribute('.bolla.mia.gif:last-of-type img', 'src')) === 'https://media.giphy.com/media/abc123XYZ/200.gif', 'la GIF parte con l\'indirizzo pulito di GIPHY');
    senzaErrori(p, 'giphy');
    await p.context().close();
  });

  await scena('Versione vera: amministratore e libreria che non si carica', async () => {
    const p = await nuova(b, { vera: true });
    await p.fill('input[name=nome]', 'admin'); await p.fill('input[name=password]', 'password123');
    await p.click('#modulo-accesso [type=submit]');
    await sblocca(p);
    await p.waitForFunction(() => location.hash === '#admin', null, { timeout: 5000 }).catch(() => {});
    vero((await hash(p)) === '#admin', 'l\'amministratore entra nel pannello');
    senzaErrori(p, 'admin vero');
    await p.context().close();
    const q = await nuova(b, { vera: 'senza-rete' });
    vero(/Non riesco a collegarmi/.test(await T(q, '#vista')) && !!(await q.$('[data-a="ricarica-pagina"]')), 'senza rete: messaggio chiaro e «Riprova»');
    vero(!/<svg[^>]*><\/svg>/.test(await q.$eval('#vista', (e) => e.innerHTML)), 'con la sua icona');
    await foto(q, 'b04-senza-rete');
    await q.context().close();
  });
}

/* =====================================================================
 * PARTE C · tutte le schermate a tutte le larghezze, chiaro e scuro
 * ===================================================================== */
async function parteC(b) {
  const LARGHEZZE = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
  const fuori = () => {
    const W = document.documentElement.clientWidth;
    const r = [];
    if (document.documentElement.scrollWidth > W + 1) r.push('pagina larga ' + document.documentElement.scrollWidth + 'px');
    for (const el of document.querySelectorAll('body *')) {
      const q = el.getBoundingClientRect();
      if (!q.width || !q.height || el.closest('.carta.vola, .finestra-fondo[hidden]')) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none' || st.position === 'fixed' && q.right < 0) continue;
      if (q.right > W + 1 || q.left < -1) {
        let a = el.parentElement, dentro = false;
        while (a && a !== document.body) {
          const s = getComputedStyle(a);
          if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { const qa = a.getBoundingClientRect(); if (qa.right <= W + 1 && qa.left >= -1) { dentro = true; break; } }
          a = a.parentElement;
        }
        if (!dentro) r.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].join('.') : '')) + ' ' + Math.round(q.left) + '→' + Math.round(q.right));
      }
      if (/^(BUTTON|A|H1|H2|B|LABEL)$/.test(el.tagName) && !el.querySelector('img') && el.scrollWidth > el.clientWidth + 2 && st.overflow === 'hidden' && st.textOverflow !== 'ellipsis') {
        r.push('testo tagliato: ' + el.textContent.trim().slice(0, 30));
      }
    }
    return r.slice(0, 6);
  };
  let schermate = 0;
  for (const scuro of [false, true]) {
    for (const [w, h] of LARGHEZZE) {
      const p = await nuova(b, { vista: { width: w, height: h }, scuro: scuro });
      const giro = async (nome) => {
        await attendi(p, 450);
        const f = await p.evaluate(fuori);
        vero(f.length === 0, w + '×' + h + (scuro ? ' scuro' : '') + ' · ' + nome + ': ' + f.join(' | '));
        if (FOTO && (w === 320 || w === 1280 || (w === 390 && scuro))) await foto(p, 'c-' + w + (scuro ? '-scuro' : '') + '-' + nome);
        schermate++;
      };
      await giro('entrata');
      await p.click('[data-a="accesso-modo"][data-modo="registrati"]'); await giro('registrati');
      await entra(p, 'Marco');
      await giro('filtri');
      await p.click('[data-a="scopri-cerca"]'); await giro('mazzo');
      const idS = await idDi(p, 'Chiara');
      await vai(p, '#persona-' + idS); await giro('persona');
      await vai(p, '#preferiti'); await giro('preferiti');
      await entra(p, 'Giulia');
      await vai(p, '#vetrina'); await giro('vetrina');
      await vai(p, '#persona-' + (await idDi(p, 'Lorenzo'))); await giro('persona-vista-da-b');
      await vai(p, '#chat'); await giro('chat');
      await vai(p, '#chat-1'); await giro('conversazione');
      await vai(p, '#profilo'); await giro('profilo');
      await vai(p, '#modifica'); await giro('modifica');
      const idF = await idDi(p, 'Federico');
      await entra(p, 'Amministratore');
      await giro('admin');
      await vai(p, '#admin-utente-' + idF); await giro('admin-utente');
      await vai(p, '#admin-valutazioni'); await giro('admin-valutazioni');
      await vai(p, '#admin-chat'); await giro('admin-chat');
      await vai(p, '#admin-conversazione-1'); await giro('admin-conversazione');
      await vai(p, '#admin-filtri'); await giro('admin-filtri');
      await vai(p, '#admin-utente-' + idF); await p.click('[data-a="admin-anteprima"]'); await giro('anteprima');
      await p.click('[data-a="esci-anteprima"]'); await attendi(p, 400);
      await p.click('[data-a="admin-sospendi"]'); await giro('finestra');
      senzaErrori(p, w + '×' + h + (scuro ? ' scuro' : ''));
      await p.context().close();
    }
  }
  console.log('    ' + schermate + ' schermate controllate');
}

/* =====================================================================
 * PARTE D · accessibilità: contrasto dei testi, etichette, titoli, tastiera
 * ===================================================================== */
async function parteD(b) {
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  for (const scuro of [false, true]) {
    const p = await nuova(b, { scuro: scuro });
    const esamina = async (nome) => {
      await attendi(p, 450);
      await p.evaluate(AXE);
      const v = await p.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations
        .map((x) => x.id + ' (' + x.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ') + ')'));
      vero(v.length === 0, (scuro ? 'scuro · ' : '') + nome + ': ' + v.join(' | '));
    };
    await esamina('entrata');
    await p.click('[data-a="accesso-modo"][data-modo="registrati"]'); await esamina('registrati');
    await entra(p, 'Marco');
    await esamina('filtri');
    await p.click('[data-a="scopri-cerca"]'); await esamina('mazzo');
    const idS = await idDi(p, 'Chiara');
    await vai(p, '#persona-' + idS); await esamina('persona');
    await vai(p, '#preferiti'); await esamina('preferiti');
    await entra(p, 'Giulia');
    await vai(p, '#vetrina'); await esamina('vetrina');
    await vai(p, '#persona-' + (await idDi(p, 'Lorenzo'))); await esamina('persona-vista-da-b');
    await vai(p, '#chat'); await esamina('chat');
    await vai(p, '#chat-1'); await esamina('conversazione');
    await vai(p, '#profilo'); await esamina('profilo');
    await vai(p, '#modifica'); await esamina('modifica');
    const idF = await idDi(p, 'Federico');
    await entra(p, 'Amministratore');
    await esamina('admin');
    await vai(p, '#admin-utente-' + idF); await esamina('admin-utente');
    await vai(p, '#admin-valutazioni'); await esamina('admin-valutazioni');
    await vai(p, '#admin-chat'); await esamina('admin-chat');
    await vai(p, '#admin-conversazione-1'); await esamina('admin-conversazione');
    await vai(p, '#admin-filtri'); await esamina('admin-filtri');
    await vai(p, '#admin-utente-' + idF); await p.click('[data-a="admin-anteprima"]'); await esamina('anteprima');
    await p.click('[data-a="esci-anteprima"]'); await attendi(p, 400);
    await p.click('[data-a="admin-sospendi"]'); await esamina('finestra');
    senzaErrori(p, 'accessibilità' + (scuro ? ' scuro' : ''));
    await p.context().close();
  }
  console.log('    34 schermate controllate');
}

(async () => {
  const server = await avviaServer();
  if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const solo = process.argv.find((x) => /^--parte=/.test(x));
  const parti = solo ? solo.slice(8).split('') : ['A', 'B', 'C', 'D'];
  if (parti.includes('A')) await parteA(b);
  if (parti.includes('B')) await parteB(b);
  if (parti.includes('C')) { console.log('— Tutte le schermate, 8 larghezze, chiaro e scuro'); await parteC(b); }
  if (parti.includes('D')) { console.log('— Accessibilità: contrasto, etichette, tastiera (chiaro e scuro)'); await parteD(b); }
  await b.close();
  server.close();
  console.log('\n' + (ko ? '✗ ' + ko + ' controlli falliti, ' : '✓ ') + ok + ' controlli passati');
  process.exit(ko ? 1 : 0);
})();
