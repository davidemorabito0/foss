# FOSS v105: task e subtask si spostano sopra o sotto le altre tenendole premute e trascinandole.
# - col mouse: premo, aspetto, trascino; l'ordine nuovo resta nei dati (anche nelle altre fasi nulla cambia)
# - subtask nella sua task; la checklist aperta segue la sua subtask
# - un clic resta un clic (apre/chiude la task), tenere premuto senza muovere apre il menu
# - sul telefono col dito
# - lavoro bloccato o completato: niente trascinamento
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova50.py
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, liste: () => listeAperte};")

async def apri(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
    return ctx, p

# un lavoro aperto con almeno 3 task nella fase corrente e una task con almeno 3 subtask
PREP = """(() => { const st = __p.st();
  const x = st.progetti.find(y => !y.completato && !(y.lock && y.lock.on) && y.subs.filter(s => s.fase === y.fase).length >= 3 && y.subs.some(s => s.fase === y.fase && s.items.length >= 3));
  x.subs.forEach(s => s.aperto = false);
  __p.vai('progetto', x.id); return x.id; })()"""
TASK = "(pid => { const x = __p.st().progetti.find(y => y.id === pid); return x.subs.filter(s => s.fase === x.fase).map(s => s.id); })"
TUTTE = "(pid => __p.st().progetti.find(y => y.id === pid).subs.map(s => s.id))"

async def centro(p, sel):
    r = await p.locator(sel).first.bounding_box()
    return r['x'] + min(60, r['width'] / 2), r['y'] + r['height'] / 2

async def trascina_mouse(p, sel_da, y_a, attesa=700):
    x, y = await centro(p, sel_da)
    await p.mouse.move(x, y); await p.mouse.down()
    await p.wait_for_timeout(attesa)
    passi = 12
    for k in range(1, passi + 1):
        await p.mouse.move(x, y + (y_a - y) * k / passi); await p.wait_for_timeout(30)
    await p.wait_for_timeout(150)
    await p.mouse.up(); await p.wait_for_timeout(500)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx, p = await apri(b, 1600, 1000)
        pid = await p.evaluate(PREP); await p.wait_for_timeout(600)
        t0 = await p.evaluate(TASK + "(%r)" % pid); tutte0 = await p.evaluate(TUTTE + "(%r)" % pid)
        ok(await p.locator('.sub.trasc').count() == len(t0), 'le task del lavoro si possono trascinare')
        # la prima task sotto la terza
        _, y3 = await centro(p, '#sub_%s .sub-h' % t0[2])
        await trascina_mouse(p, '#sub_%s .sub-h' % t0[0], y3 + 12)
        t1 = await p.evaluate(TASK + "(%r)" % pid)
        ok(t1 == [t0[1], t0[2], t0[0]] + t0[3:], 'col mouse: la prima task ora è sotto la terza (%s)' % ([t0.index(i) for i in t1],))
        tutte1 = await p.evaluate(TUTTE + "(%r)" % pid)
        altre = lambda l: [i for i in l if i not in t0]
        ok(altre(tutte1) == altre(tutte0) and len(tutte1) == len(tutte0), 'le task delle altre fasi restano dove sono')
        ok(await p.evaluate("[...document.querySelectorAll('.sub[data-sid]')].map(n => n.dataset.sid).join()") == ','.join(t1), 'la pagina mostra il nuovo ordine')
        ok(not await p.evaluate("!!document.querySelector('.ctx')"), 'dopo il trascinamento non esce il menu')
        # e di nuovo su, in cima
        _, ytop = await centro(p, '#sub_%s .sub-h' % t1[0])
        await trascina_mouse(p, '#sub_%s .sub-h' % t1[2], ytop - 14)
        t2 = await p.evaluate(TASK + "(%r)" % pid)
        ok(t2[0] == t0[0], 'riportata in cima: torna prima')
        # un clic resta un clic
        await p.click('#sub_%s .sub-h .tt-att' % t2[1]); await p.wait_for_timeout(400)
        ok(await p.evaluate("__p.st().progetti.find(y => y.id === %r).subs.find(s => s.id === %r).aperto" % (pid, t2[1])), 'un clic apre la task come prima')
        # subtask: nella task aperta, la prima sotto la terza; la sua checklist aperta la segue
        sid = await p.evaluate("(() => { const x = __p.st().progetti.find(y => y.id === %r); const s = x.subs.find(s => s.fase === x.fase && s.items.length >= 3); x.subs.forEach(z => z.aperto = z === s);"
                               " s.items[0].lista = [{t:'voce di prova', done:false}]; __p.liste().add(s.id + '|0'); __p.vai('progetto'); return s.id; })()" % pid)
        await p.wait_for_timeout(600)
        v0 = await p.evaluate("__p.st().progetti.find(y => y.id === %r).subs.find(s => s.id === %r).items.map(i => i.t)" % (pid, sid))
        ok(await p.locator('#sub_%s .chk.trasc' % sid).count() == len(v0), 'le subtask si possono trascinare')
        _, y3 = await centro(p, '#sub_%s .chk[data-i="2"]' % sid)
        await trascina_mouse(p, '#sub_%s .chk[data-i="0"] .tx' % sid, y3 + 8)
        v1 = await p.evaluate("__p.st().progetti.find(y => y.id === %r).subs.find(s => s.id === %r).items.map(i => i.t)" % (pid, sid))
        ok(v1 == [v0[1], v0[2], v0[0]] + v0[3:], 'col mouse: la prima subtask ora è sotto la terza')
        ok(await p.evaluate("__p.liste().has(%r + '|2') && !__p.liste().has(%r + '|0')" % (sid, sid)), 'la checklist aperta segue la sua subtask')
        await p.screenshot(path=OUT + '/p50-subtask.png', clip={'x': 0, 'y': 0, 'width': 1600, 'height': 1000})
        # tenere premuto senza muovere: il menu, come prima
        x, y = await centro(p, '#sub_%s .chk[data-i="1"] .tx' % sid)
        await p.mouse.move(x, y); await p.mouse.down(); await p.wait_for_timeout(700); await p.mouse.up(); await p.wait_for_timeout(400)
        ok(await p.evaluate("!!document.querySelector('.ctx')"), 'tenuto premuto senza muovere: esce il menu della subtask')
        v2 = await p.evaluate("__p.st().progetti.find(y => y.id === %r).subs.find(s => s.id === %r).items.map(i => i.t)" % (pid, sid))
        ok(v2 == v1, 'e l\'ordine non cambia')
        await p.keyboard.press('Escape'); await p.mouse.click(5, 500); await p.wait_for_timeout(300)
        # lavoro bloccato: niente
        await p.evaluate("(() => { const x = __p.st().progetti.find(y => y.id === %r); x.completato = true; __p.vai('progetto'); })()" % pid)
        await p.wait_for_timeout(500)
        ok(await p.locator('.sub.trasc, .chk.trasc').count() == 0, 'lavoro completato: niente si trascina')
        await p.evaluate("(() => { const x = __p.st().progetti.find(y => y.id === %r); x.completato = false; __p.vai('progetto'); })()" % pid)
        ok(not p.errs, 'computer: nessun errore (%s)' % p.errs[:2])
        await ctx.close()

        # --- telefono, col dito
        ctx, p = await apri(b, 390, 844, True)
        pid = await p.evaluate(PREP); await p.wait_for_timeout(700)
        t0 = await p.evaluate(TASK + "(%r)" % pid)
        cdp = await ctx.new_cdp_session(p)
        async def tocco(tipo, x, y):
            await cdp.send('Input.dispatchTouchEvent', {'type': tipo, 'touchPoints': [] if tipo == 'touchEnd' else [{'x': x, 'y': y}]})
        await p.locator('#sub_%s .sub-h' % t0[0]).scroll_into_view_if_needed(); await p.wait_for_timeout(300)
        x, y = await centro(p, '#sub_%s .sub-h' % t0[0])
        _, y2 = await centro(p, '#sub_%s .sub-h' % t0[1])
        await tocco('touchStart', x, y); await p.wait_for_timeout(700)
        for k in range(1, 11):
            await tocco('touchMove', x, y + (y2 + 10 - y) * k / 10); await p.wait_for_timeout(30)
        await p.wait_for_timeout(150); await tocco('touchEnd', x, y2 + 10); await p.wait_for_timeout(600)
        t1 = await p.evaluate(TASK + "(%r)" % pid)
        ok(t1[:2] == [t0[1], t0[0]], 'telefono: col dito la prima task passa sotto la seconda (%s)' % ([t0.index(i) for i in t1],))
        # scorrere col dito (senza tenere premuto) non sposta niente
        x, y = await centro(p, '#sub_%s .sub-h' % t1[0])
        await tocco('touchStart', x, y); await p.wait_for_timeout(60)
        for k in range(1, 8):
            await tocco('touchMove', x, y - 20 * k); await p.wait_for_timeout(20)
        await tocco('touchEnd', x, y - 140); await p.wait_for_timeout(500)
        ok(await p.evaluate(TASK + "(%r)" % pid) == t1, 'telefono: scorrere la pagina non sposta le task')
        ok(not p.errs, 'telefono: nessun errore (%s)' % p.errs[:2])
        await ctx.close(); await b.close()
    print('\n' + ('\n'.join(errori) if errori else 'NESSUN ERRORE'))
    if errori: raise SystemExit(1)
asyncio.run(main())
