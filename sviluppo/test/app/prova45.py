# FOSS v101: priorità anche sulle subtask (vuota, compare solo passando sopra la sua cella; c'è anche nel menu)
# e «+» accanto a «I tuoi spazi di lavoro» in Home (computer e telefono) per creare uno spazio.
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova45.py
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot')
os.makedirs(OUT, exist_ok=True)
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
G = "const appenaTolti = {};"
assert SRC.count(G) == 1
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }};")

async def apri(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
    return ctx, p

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx, p = await apri(b, 1600, 950)
        # --- Home: il «+» accanto agli spazi
        await p.evaluate("__p.vai('spazi')"); await p.wait_for_timeout(500)
        r = await p.evaluate("""(() => { const b = document.querySelector('#hmSpazi .hm-piu'), h = document.querySelector('#hmSpazi h2');
          if(!b) return null; const x = b.getBoundingClientRect(), y = h.getBoundingClientRect(); return [Math.round(x.left - y.right), x.width > 0]; })()""")
        ok(r and r[1] and 0 <= r[0] < 30, 'computer: il «+» sta subito accanto a «I tuoi spazi di lavoro» (%s)' % (r,))
        await p.screenshot(path=OUT + '/p45-home.png', clip={'x': 0, 'y': 0, 'width': 1600, 'height': 500})
        await p.click('#hmSpazi .hm-piu'); await p.wait_for_timeout(500)
        ok(await p.evaluate("!!document.querySelector('#modal') || !!document.querySelector('.wz, .wizard, [id^=wz]')"), 'il «+» apre la creazione di un nuovo spazio')
        await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
        # --- priorità della subtask
        pid = await p.evaluate("__p.st().progetti.find(x => !x.completato && !(x.lock && x.lock.on) && x.subs.some(s => s.fase === x.fase && s.items.length)).id")
        await p.evaluate("(() => { const x = __p.st().progetti.find(y => y.id === %r); x.subs.filter(s => s.fase === x.fase).forEach(s => s.aperto = true); __p.vai('progetto', %r); })()" % (pid, pid))
        await p.wait_for_timeout(700)
        sel = '.chk.tt-sub .tt-pr .prio-b.vuota'
        ok(await p.locator(sel).count() > 0, 'ogni subtask ha il posto per la priorità')
        op0 = await p.evaluate("getComputedStyle(document.querySelector('%s')).opacity" % sel)
        ok(op0 == '0', 'senza passarci sopra non si vede (opacità %s)' % op0)
        # passo sulla riga ma non sulla cella: ancora nascosta
        rr = await p.evaluate("(() => { const c = document.querySelector('.chk.tt-sub'), r = c.querySelector('.tx').getBoundingClientRect(); return [r.left + 5, r.top + r.height / 2]; })()")
        await p.mouse.move(rr[0], rr[1]); await p.wait_for_timeout(300)
        op1 = await p.evaluate("getComputedStyle(document.querySelector('%s')).opacity" % sel)
        ok(op1 == '0', 'passando sul nome della subtask resta nascosta (%s)' % op1)
        bx = await p.locator(sel).first.bounding_box()
        await p.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); await p.wait_for_timeout(300)
        op2 = await p.evaluate("getComputedStyle(document.querySelector('%s')).opacity" % sel)
        ok(float(op2) > 0.5, 'passando sul punto della priorità compare (%s)' % op2)
        await p.screenshot(path=OUT + '/p45-hover.png')
        info = await p.evaluate("(() => { const b = document.querySelector('%s'); return [b.dataset.id, +b.dataset.i]; })()" % sel)
        await p.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); await p.wait_for_timeout(300)
        await p.click('.ctx [data-action="prio-task-set"][data-k="alta"]'); await p.wait_for_timeout(400)
        v = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r); return [s.items[%d].prio, s.prio || null]; })()" % (pid, info[0], info[1]))
        ok(v[0] == 'alta', 'la priorità della subtask si salva (%s)' % v)
        t = await p.evaluate("document.querySelector('.chk.tt-sub[data-id=\"%s\"][data-i=\"%d\"] .tt-pr .prio-b').innerText" % (info[0], info[1]))
        op3 = await p.evaluate("getComputedStyle(document.querySelector('.chk.tt-sub[data-id=\"%s\"][data-i=\"%d\"] .tt-pr .prio-b')).opacity" % (info[0], info[1]))
        ok(t == 'Alta' and op3 == '1', 'data la priorità, si vede sempre («%s»)' % t)
        # dal menu del tasto destro
        await p.evaluate("""(() => { const c = document.querySelector('.chk.tt-sub[data-id="%s"][data-i="%d"]'); c.scrollIntoView({block: 'center'}); })()""" % (info[0], info[1]))
        await p.wait_for_timeout(300)
        await p.evaluate("""(() => { const c = document.querySelector('.chk.tt-sub[data-id="%s"][data-i="%d"]'), r = c.getBoundingClientRect();
          c.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.left + 60, clientY: r.top + 10})); })()""" % (info[0], info[1]))
        await p.wait_for_timeout(300)
        ok(await p.locator('.ctx [data-action="prio-task"]').count() == 1, 'nel menu della subtask c\'è «Cambia la priorità…»')
        await p.click('.ctx [data-action="prio-task"]'); await p.wait_for_timeout(300)
        await p.click('.ctx [data-action="prio-task-set"][data-k=""]'); await p.wait_for_timeout(400)
        v = await p.evaluate("__p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r).items[%d].prio || null" % (pid, info[0], info[1]))
        ok(v is None, '«Nessuna» la toglie')
        ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        # --- telefono: il «+» degli spazi
        ctx, p = await apri(b, 390, 844, True)
        await p.evaluate("__p.vai('spazi')"); await p.wait_for_timeout(500)
        r = await p.evaluate("""(() => { const b = [...document.querySelectorAll('.ht-sez .hm-piu')][0]; if(!b) return null;
          const h = b.previousElementSibling.getBoundingClientRect(), x = b.getBoundingClientRect(); return [Math.round(x.left - h.right), Math.round(x.width)]; })()""")
        ok(r and 0 <= r[0] < 20 and r[1] >= 28, 'telefono: il «+» sta accanto a «I tuoi spazi» (%s)' % (r,))
        ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), 'telefono: niente scorrimento di lato')
        ok(not p.errs, 'telefono: nessun errore (%s)' % p.errs[:2])
        await ctx.close(); await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
