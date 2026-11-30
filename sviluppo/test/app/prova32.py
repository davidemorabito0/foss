# FOSS v86: il box degli ultimi 12 mesi nella Home, accanto al saluto.
# Piccolo, solo la cifra con «ultimi 12 mesi» in piccolo. Titolare: gli incassi. Collaboratore: i compensi
# segnati per lui. Niente soldi: niente box.
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot')
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
G = "const appenaTolti = {};"
SRC = SRC.replace(G, G + """ window.__p = {st: () => state, vai: s => { state.schermo = s; state.progettoId = null; render(); },
  admin: v => { sonoAdmin = v; }, compensi: r => { compensi = r; compensiT = Date.now(); }};""")
GIORNO = """(n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); })"""
async def aperta(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p
async def giro(b, w, h, mob):
    nome = 'telefono' if mob else 'computer'
    box = '.ht-inc' if mob else '.hm-inc'
    ctx, p = await aperta(b, w, h, mob)
    # niente incassi: niente box
    await p.evaluate("(() => { const s = __p.st(); Object.values(s.conti || {}).forEach(c => { c.incassi = []; }); __p.vai('spazi'); })()"); await p.wait_for_timeout(400)
    ok(await p.locator(box).count() == 0, nome + ': senza incassi il box non c\'è')
    # titolare: incassi di quest'anno e dell'anno prima
    await p.evaluate("""(() => { const g = %s, s = __p.st(), pid = s.progetti[0].id; s.conti[pid] = s.conti[pid] || {preventivo: 5000, incassi: [], spese: []};
      s.conti[pid].incassi = [{id: 'i1', d: g(5), importo: 1500}, {id: 'i2', d: g(100), importo: 900}, {id: 'i3', d: g(500), importo: 2000}, {id: 'i4', d: g(-10), importo: 999}];
      __p.vai('spazi'); })()""" % GIORNO)
    await p.wait_for_timeout(500)
    t = await p.locator(box).inner_text() if await p.locator(box).count() else ''
    ok('2.400' in t and 'ultimi 12 mesi' in t and 'Incassato' not in t, nome + ': titolare, solo la cifra € 2.400 (%r)' % t.replace('\n', ' | '))
    ok(await p.locator(box + ' .mini').count() == 0, nome + ': niente grafico')
    if not mob:
        bw = (await p.locator('.hm-inc').bounding_box())['width']
        ok(bw < 150, nome + ': il box è piccolo (%d px)' % bw)
        hb = await p.locator('.hm-hero').bounding_box(); bb = await p.locator('.hm-inc').bounding_box(); ob = await p.locator('.hm-ora').bounding_box()
        ok(bb['x'] + bb['width'] <= ob['x'] + 1 and bb['y'] >= hb['y'], nome + ': il box sta in alto a destra, prima di giorno e ora')
        await p.locator('.hm-hero').screenshot(path=OUT + '/p32-box-tu-computer.png')
    else:
        await p.screenshot(path=OUT + '/p32-box-tu-telefono.png', clip={'x': 0, 'y': 0, 'width': w, 'height': 300})
        await p.click('.ht-inc'); await p.wait_for_timeout(700)
        ok(await p.evaluate("__p.st().schermo") == 'profilo', nome + ': toccando la striscia si apre il Profilo')
    # collaboratore: i suoi compensi
    await p.evaluate("""(() => { const g = %s; __p.admin(false); __p.compensi([{d: g(3), importo: 650, lavoro: 'A', da: 'Davide Morabito'}, {d: g(40), importo: 300, lavoro: 'B', da: 'Davide Morabito'}, {d: g(420), importo: 800, lavoro: 'C', da: 'Davide Morabito'}]); __p.vai('spazi'); })()""" % GIORNO)
    await p.wait_for_timeout(500)
    t = await p.locator(box).inner_text() if await p.locator(box).count() else ''
    ok('950' in t and 'Guadagnato' not in t and 'FOSS' not in t, nome + ': collaboratore, solo la cifra € 950 (%r)' % t.replace('\n', ' | '))
    if not mob:
        await p.locator('.hm-hero').screenshot(path=OUT + '/p32-box-collaboratore-computer.png')
    await p.evaluate("(() => { __p.compensi([]); __p.vai('spazi'); })()"); await p.wait_for_timeout(400)
    ok(await p.locator(box).count() == 0, nome + ': collaboratore mai pagato: niente box')
    ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), nome + ': la pagina non scorre di lato')
    ok(not p.errs, nome + ': nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1440, 900, False)
        await giro(b, 1100, 800, False)
        await giro(b, 390, 844, True)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
