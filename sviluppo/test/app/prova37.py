# FOSS v92: lo spazio sul telefono. Niente saluto, tag o «Tocca a te» dentro uno spazio; tre viste dei lavori
# (Colonne, Elenco, Agenda) senza «Dividi per»; le carte dello spazio stanno in «Dettagli», un pannello che entra
# da destra e si chiude con la freccia, con Esc o trascinandolo a destra; «A che punto siamo» non c'è più.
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }};")
async def aperta(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p
async def telefono(b, w):
    ctx, p = await aperta(b, w, 800, True)
    await p.evaluate("__p.vai('home')"); await p.wait_for_timeout(700)
    t = await p.locator('#stage').inner_text()
    ok('Buongiorno' not in t and 'Buonasera' not in t and 'Tocca a te' not in t and 'taggato' not in t, '%d: nello spazio niente saluto, tag o «Tocca a te»' % w)
    ok(await p.locator('[data-action="raggruppa"]').count() == 0, '%d: niente «Dividi per stato/priorità/scadenza»' % w)
    ok(await p.locator('.tc .tc-col').count() == 3, '%d: si parte dalle Colonne, tre colonne' % w)
    for v in ['colonne', 'elenco', 'agenda']:
        await p.click('[data-action="vista-tel"][data-v="%s"]' % v); await p.wait_for_timeout(350)
        r = await p.evaluate("[document.documentElement.scrollWidth, innerWidth, document.querySelector('.tsp-v.on') && document.querySelector('.tsp-v.on').dataset.v]")
        ok(r[0] <= r[1] and r[2] == v, '%d: vista %s, niente scorrimento di lato (%s)' % (w, v, r))
    ok(await p.locator('.ag-g.oggi').count() == 1, '%d: l\'agenda segna oggi' % w)
    await p.locator('.ag-r').first.click(); await p.wait_for_timeout(700)
    ok(await p.evaluate("__p.st().schermo") == 'progetto', '%d: dall\'agenda si apre il lavoro' % w)
    await p.evaluate("__p.vai('home')"); await p.wait_for_timeout(500)
    ok(await p.locator('.tsp-v.on').get_attribute('data-v') == 'agenda', '%d: la vista scelta resta' % w)
    hdr = await p.evaluate("[...document.querySelectorAll('.tc-h b')].map(x => x.scrollWidth <= x.clientWidth)")
    await p.click('[data-action="vista-tel"][data-v="colonne"]'); await p.wait_for_timeout(300)
    hdr = await p.evaluate("[...document.querySelectorAll('.tc-h b')].map(x => x.scrollWidth <= x.clientWidth + 1)")
    ok(all(hdr), '%d: i nomi delle colonne si leggono interi (%s)' % (w, hdr))
    await p.click('.tsp-note'); await p.wait_for_timeout(500)
    ok(await p.evaluate("__p.st().vista") == 'note' and await p.locator('.tsp-viste').count() == 1, '%d: le Note restano, e si torna indietro' % w)
    await p.click('[data-action="vista-tel"][data-v="colonne"]'); await p.wait_for_timeout(300)
    # dettagli
    ok(await p.locator('.tel-rp').count() == 0, '%d: sotto ai lavori non ci sono più le carte dello spazio' % w)
    await p.click('.tsp-det'); await p.wait_for_timeout(500)
    r = await p.evaluate("(() => { const d = document.querySelector('.tel-det'); if(!d) return null; const r = d.getBoundingClientRect(); return [r.left, r.width, innerWidth, d.innerText.includes('A che punto siamo'), d.innerText.includes('Obiettivi')]; })()")
    ok(r and r[0] == 0 and r[1] == r[2] and not r[3] and r[4], '%d: «Dettagli» copre lo schermo, con gli obiettivi e senza «A che punto siamo» (%s)' % (w, r))
    await p.screenshot(path=OUT + '/p37-dettagli-%d.png' % w)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(400)
    ok(await p.locator('.tel-det').count() == 0, '%d: Esc chiude i dettagli' % w)
    await p.click('.tsp-det'); await p.wait_for_timeout(500)
    # trascinato verso destra
    await p.evaluate("""(() => { const d = document.querySelector('.td-c'); const t = (x, y) => new Touch({identifier: 1, target: d, clientX: x, clientY: y});
      d.dispatchEvent(new TouchEvent('touchstart', {bubbles: true, touches: [t(40, 300)], changedTouches: [t(40, 300)]}));
      d.dispatchEvent(new TouchEvent('touchmove', {bubbles: true, touches: [t(120, 305)], changedTouches: [t(120, 305)]}));
      d.dispatchEvent(new TouchEvent('touchmove', {bubbles: true, touches: [t(220, 308)], changedTouches: [t(220, 308)]}));
      d.dispatchEvent(new TouchEvent('touchend', {bubbles: true, touches: [], changedTouches: [t(220, 308)]})); })()""")
    await p.wait_for_timeout(600)
    ok(await p.locator('.tel-det').count() == 0, '%d: trascinato a destra, il pannello si chiude' % w)
    await p.click('.tsp-det'); await p.wait_for_timeout(500)
    await p.click('[data-action="sps-ob-nuovo"]'); await p.wait_for_timeout(500)
    ok(await p.locator('#modalSlot .modal, #modalSlot > *').count() > 0, '%d: dai dettagli si aggiunge un obiettivo (la finestra si apre sopra)' % w)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(400)
    ok(await p.locator('.tel-det').count() == 1, '%d: Esc chiude prima la finestra, i dettagli restano' % w)
    await p.click('.td-chiudi'); await p.wait_for_timeout(500)
    ok(await p.locator('.tel-det').count() == 0, '%d: la freccia chiude i dettagli' % w)
    ok(not p.errs, '%d: nessun errore (%s)' % (w, p.errs[:2]))
    if w == 390:
        await p.screenshot(path=OUT + '/p37-colonne.png')
    await ctx.close()
async def tablet(b):
    ctx, p = await aperta(b, 1180, 820, True)
    await p.evaluate("__p.vai('home')"); await p.wait_for_timeout(700)
    ok(await p.locator('.tsp').count() == 0 and await p.locator('.sp2-viste').count() == 1, 'tablet: la pagina dello spazio resta quella di prima')
    await p.click('.sp2-ling'); await p.wait_for_timeout(500)
    t = await p.locator('.sp2-info').inner_text()
    ok('A che punto siamo' not in t and 'Obiettivi' in t, 'tablet: nella scheda non c\'è più «A che punto siamo»')
    ok(not p.errs, 'tablet: nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        for w in (390, 360): await telefono(b, w)
        await tablet(b)
        await b.close()
    print('\n' + ('NESSUN ERRORE' if not errori else '\n'.join(errori)))
    raise SystemExit(1 if errori else 0)
asyncio.run(main())
