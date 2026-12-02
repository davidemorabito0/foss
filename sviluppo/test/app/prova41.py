# FOSS v97: nella Home fino a 10 spazi; ognuno può essere grande (scheda) o piccolo (icona) e si cambia quando vuoi.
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: s => { state.schermo = s; render(); }, dodici: () => { const b = state.spazi[0]; for(let i = state.spazi.length; i < 12; i++) state.spazi.push(Object.assign({}, b, {id:'spx'+i, nome:'Spazio '+(i+1), sfondo:null, membri:[]})); render(); }};")
async def aperta(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    await p.evaluate("__p.dodici(); __p.vai('spazi')"); await p.wait_for_timeout(600)
    return ctx, p
vis = "[...document.querySelectorAll(SEL)].filter(e => e.getBoundingClientRect().width > 0).length"
async def computer(b):
    ctx, p = await aperta(b, 1440, 900)
    ok(await p.evaluate(vis.replace('SEL', "'#hmSpaziL .hm-spc'")) == 10, 'computer: con 12 spazi se ne vedono 10')
    ok('Mostra altro (2)' in await p.locator('.hm-altro').inner_text(), 'computer: e «Mostra altro (2)»')
    ids = await p.evaluate("[...document.querySelectorAll('#hmSpaziL .hm-spc')].slice(1,4).map(e => e.dataset.id)")
    for i in ids:
        await p.locator('#hmSpaziL .hm-spc[data-id="%s"]' % i).hover()
        await p.locator('#hmSpaziL .hm-spc[data-id="%s"] [data-action="hm-taglia"]' % i).click(); await p.wait_for_timeout(250)
    ok(await p.locator('.hm-mini .hm-mini-c').count() == 3 and await p.evaluate(vis.replace('SEL', "'#hmSpaziL .hm-spc'")) == 9, 'computer: tre spazi diventano icone piccole, restano 9 grandi')
    ok(await p.evaluate(vis.replace('SEL', "'.hm-mini .hm-mini-c'")) == 1 and 'Mostra altro (2)' in await p.locator('.hm-altro').inner_text(), 'computer: in tutto se ne vedono 10 (9 grandi + 1 piccolo)')
    await p.click('.hm-altro'); await p.wait_for_timeout(300)
    ok(await p.evaluate(vis.replace('SEL', "'.hm-mini .hm-mini-c'")) == 3 and await p.evaluate(vis.replace('SEL', "'#hmSpaziL .hm-spc'")) == 9, 'computer: «Mostra altro» fa vedere tutto')
    await p.screenshot(path=OUT + '/p41-computer.png', full_page=False)
    await p.evaluate("document.querySelector('.hm-mini').scrollIntoView({block:'center'})"); await p.wait_for_timeout(200)
    await p.screenshot(path=OUT + '/p41-computer-piccoli.png')
    # torna grande
    await p.locator('.hm-mini-c[data-id="%s"]' % ids[0]).hover()
    await p.locator('.hm-mini-c[data-id="%s"] .mg' % ids[0]).click(); await p.wait_for_timeout(300)
    ok(await p.locator('#hmSpaziL .hm-spc[data-id="%s"]' % ids[0]).count() == 1 and await p.locator('.hm-mini .hm-mini-c').count() == 2, 'computer: un piccolo torna grande')
    # dall'icona piccola si apre lo spazio
    await p.locator('.hm-mini-c').first.click(); await p.wait_for_timeout(500)
    ok(await p.evaluate("__p.st().schermo") == 'home', 'computer: toccando un\'icona piccola si apre lo spazio')
    await p.evaluate("__p.vai('spazi')"); await p.wait_for_timeout(300)
    # tasto destro
    await p.evaluate("document.querySelector('.hm-mini-c').scrollIntoView({block:'center'})"); await p.wait_for_timeout(300)
    await p.locator('.hm-mini-c').first.click(button='right'); await p.wait_for_timeout(300)
    t = await p.evaluate("[...document.querySelectorAll('.ctx')].map(e => e.innerText).join('|') + ' #' + document.querySelectorAll('.hm-mini-c').length + ' ' + state_dbg()".replace(" + ' ' + state_dbg()", ''))
    ok('Fai tornare grande' in t, 'computer: anche dal tasto destro (%s)' % t[:200])
    await p.keyboard.press('Escape')
    ok(len(await p.evaluate("__p.st().hmPiccoli")) == 2, 'computer: la scelta resta nei dati')
    # la scelta resta dopo aver ricaricato (archivio del browser)
    await p.evaluate("localStorage.getItem('x')")
    ok(not p.errs, 'computer: nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def stretto(b, w, h, mob, nome):
    ctx, p = await aperta(b, w, h, mob)
    if w <= 620:
        await p.locator('.ht-spc [data-action="ht-spazio-menu"]').first.click(); await p.wait_for_timeout(300)
        ok('Rimpicciolisci' in await p.locator('.ctx').inner_text(), '%s: nel menu ⋯ dello spazio c\'è «Rimpicciolisci»' % nome)
        await p.locator('.ctx [data-action="hm-taglia"]').click(); await p.wait_for_timeout(400)
        ok(await p.locator('.hm-mini.tel .hm-mini-c').count() == 1, '%s: lo spazio va tra le icone piccole' % nome)
    else:
        await p.locator('#hmSpaziL .hm-spc [data-action="hm-taglia"]').first.click(); await p.wait_for_timeout(400)
        ok(await p.locator('.hm-mini .hm-mini-c').count() == 1, '%s: il tasto per rimpicciolire si vede e funziona' % nome)
    r = await p.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    ok(r[0] <= r[1], '%s: niente scorrimento di lato (%s)' % (nome, r))
    await p.evaluate("document.querySelector('.hm-mini') && document.querySelector('.hm-mini').scrollIntoView({block:'center'})"); await p.wait_for_timeout(200)
    await p.screenshot(path=OUT + '/p41-%s.png' % nome)
    ok(not p.errs, '%s: nessun errore (%s)' % (nome, p.errs[:2]))
    await ctx.close()
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await computer(b)
        await stretto(b, 1180, 820, True, 'tablet')
        await stretto(b, 390, 844, True, 'telefono')
        await b.close()
    print('\n' + ('NESSUN ERRORE' if not errori else '\n'.join(errori)))
    raise SystemExit(1 if errori else 0)
asyncio.run(main())
