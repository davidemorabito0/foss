# FOSS v88: il saluto della Home (etichetta, saluto dinamico, sottotitolo) e la card «Incassi totali» con 3, 6, 12 mesi.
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
    nome = ('telefono' if mob else 'computer') + ' %d' % w
    box = '.ht-inc' if mob else '.hm-incassi'
    ctx, p = await aperta(b, w, h, mob)
    if not mob:
        ok(await p.locator('.hm-ora').count() == 0 and await p.locator('#hmOraT').count() == 0, nome + ': niente orologio né data')
        sal = await p.locator('.hm-saluto').inner_text()
        ok('Bentornato' in sal and 'Davide' in sal and 'Ecco cosa sta succedendo nei tuoi spazi di lavoro.' in sal and any(x in sal for x in ['Buongiorno', 'Buon pomeriggio', 'Buonasera', 'Buonanotte']),
           nome + ': etichetta, saluto dinamico col nome, sottotitolo (%r)' % sal.replace('\n', ' | '))
    # titolare: incassi negli ultimi 3, 6, 12 mesi
    await p.evaluate("""(() => { const g = %s, s = __p.st(), pid = s.progetti[0].id; Object.values(s.conti || {}).forEach(c => { c.incassi = []; });
      s.conti[pid] = s.conti[pid] || {preventivo: 5000, incassi: [], spese: []};
      s.conti[pid].incassi = [{id: 'i1', d: g(5), importo: 1500.5}, {id: 'i2', d: g(120), importo: 900}, {id: 'i3', d: g(300), importo: 2200}, {id: 'i4', d: g(500), importo: 2000}, {id: 'i5', d: g(-10), importo: 999}];
      __p.vai('spazi'); })()""" % GIORNO)
    await p.wait_for_timeout(500)
    if not mob:
        t = await p.locator(box).inner_text()
        ok('INCASSI TOTALI' in t.upper() and '4.600,50' in t, nome + ': card «Incassi totali», ultimi 12 mesi € 4.600,50 (%r)' % t.replace('\n', ' | '))
        opz = await p.evaluate("[...document.querySelectorAll('select[data-periodo-home] option')].map(o => o.textContent)")
        ok(opz == ['Ultimi 3 mesi', 'Ultimi 6 mesi', 'Ultimi 12 mesi'], nome + ': il menu ha 3, 6 e 12 mesi')
        for v, atteso in [('3m', '1.500,50'), ('6m', '2.400,50'), ('12m', '4.600,50')]:
            await p.select_option('select[data-periodo-home]', v); await p.wait_for_timeout(200)
            c = await p.locator('#hmIncassi').inner_text()
            ok(c.endswith(atteso), nome + ': %s → %s' % (v, c))
        ok(await p.locator(box + ' svg, ' + box + ' i').count() <= 1 and 'rispetto' not in t and '%' not in t, nome + ': niente grafici, percentuali o confronti')
        await p.select_option('select[data-periodo-home]', '6m'); await p.evaluate("__p.vai('spazi')"); await p.wait_for_timeout(300)
        ok((await p.locator('#hmIncassi').inner_text()).endswith('2.400,50'), nome + ': il periodo scelto resta dopo un ridisegno')
        await p.select_option('select[data-periodo-home]', '12m')
        hb = await p.locator('.hm-hero').bounding_box(); bb = await p.locator('.hm-incassi').bounding_box()
        if w > 760: ok(bb['x'] + bb['width'] <= hb['x'] + hb['width'] and bb['x'] > hb['x'] + hb['width'] / 2, nome + ': la card sta a destra')
        await p.locator('.hm-hero').screenshot(path=OUT + '/p32-header-tu-%d.png' % w)
    else:
        t = await p.locator(box).inner_text()
        ok('4.600,50' in t, nome + ': sul telefono la cifra piccola (%r)' % t)
        await p.screenshot(path=OUT + '/p32-header-tu-telefono.png', clip={'x': 0, 'y': 0, 'width': w, 'height': 300})
    # collaboratore: i suoi compensi
    await p.evaluate("""(() => { const g = %s; __p.admin(false); __p.compensi([{d: g(3), importo: 650, lavoro: 'A', da: 'Davide Morabito'}, {d: g(40), importo: 300, lavoro: 'B', da: 'Davide Morabito'}, {d: g(420), importo: 800, lavoro: 'C', da: 'Davide Morabito'}]); __p.vai('spazi'); })()""" % GIORNO)
    await p.wait_for_timeout(500)
    t = await p.locator(box).inner_text() if await p.locator(box).count() else ''
    ok('950,00' in t and 'FOSS' not in t, nome + ': collaboratore, i suoi incassi € 950,00 (%r)' % t.replace('\n', ' | '))
    if not mob: await p.locator('.hm-hero').screenshot(path=OUT + '/p32-header-collaboratore-%d.png' % w)
    await p.evaluate("(() => { __p.compensi([]); __p.vai('spazi'); })()"); await p.wait_for_timeout(400)
    ok(await p.locator(box).count() == 0, nome + ': collaboratore mai pagato: niente card')
    ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), nome + ': la pagina non scorre di lato')
    ok(not p.errs, nome + ': nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1440, 900, False)
        await giro(b, 1100, 800, False)
        await giro(b, 820, 1000, False)
        await giro(b, 390, 844, True)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
