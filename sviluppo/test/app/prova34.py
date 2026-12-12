# FOSS v91: su tablet e telefono le date si cambiano toccandole.
# Scadenza di una subtask: il campo data copre la «Data» e si tocca direttamente (niente calendario aperto da codice,
# che sull'iPad non parte). Consegna del lavoro: sul tocco si apre la finestra con il campo data.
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
async def giro(b, w, h, mob, nome):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=True, service_workers='block')
    p = await ctx.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    tocco = await p.evaluate("matchMedia('(hover:none),(pointer:coarse)').matches")
    ok(tocco, nome + ': il dispositivo è riconosciuto come «a tocco»')
    pid = await p.evaluate("__p.st().progetti.find(x => !x.completato && (x.subs||[]).some(s => s.aperto && (s.items||[]).length)).id")
    await p.evaluate("__p.vai('progetto', %r)" % pid); await p.wait_for_timeout(1200)
    # dal menu della subtask (sul telefono è l'unico modo se non ha ancora una data)
    await p.evaluate("""(() => { const c = [...document.querySelectorAll('.chk')].find(e => e.getBoundingClientRect().width > 0); c.scrollIntoView({block: 'center'}); })()""")
    await p.wait_for_timeout(400)   # un menu si chiude se la pagina scorre: prima scorro, poi apro
    await p.evaluate("""(() => { const c = [...document.querySelectorAll('.chk')].find(e => e.getBoundingClientRect().width > 0); const r = c.getBoundingClientRect();
      c.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.left + 40, clientY: r.top + 10})); })()""")
    await p.wait_for_timeout(400)
    ok(await p.locator('.ctx [data-action="data-voce-mod"]').count() == 1, nome + ': nel menu della subtask c\'è «Aggiungi una scadenza»')
    await p.click('.ctx [data-action="data-voce-mod"]'); await p.wait_for_timeout(400)
    ok(await p.locator('#vd_mod[type=date]').count() == 1, nome + ': si apre la finestra con il campo data')
    await p.fill('#vd_mod', '2027-02-10'); await p.click('[data-action="data-voce-ok"]'); await p.wait_for_timeout(500)
    d0 = await p.evaluate("(() => { const c = [...document.querySelectorAll('.chk')].find(e => e.getBoundingClientRect().width > 0); const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === c.dataset.id); return s.items[+c.dataset.i].d; })()" % pid)
    ok(d0 == '2027-02-10', nome + ': la scadenza è salvata (%s)' % d0)
    # v95: toccando «Data» si apre la finestra con il campo data (non dipende più dalla pagina che si ridisegna)
    info = await p.evaluate("""(() => { const v = [...document.querySelectorAll('.chk .v-data[data-action]')].find(e => e.getBoundingClientRect().width > 0);
      v.scrollIntoView({block: 'center'}); const r = v.getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + r.height / 2, id: v.dataset.id, ix: +v.dataset.i}; })()""")
    await p.touchscreen.tap(info['x'], info['y']); await p.wait_for_timeout(400)
    ok(await p.locator('#vd_mod[type=date]').count() == 1, nome + ': toccando «Data» si apre la finestra con il campo data')
    await p.fill('#vd_mod', '2027-03-15'); await p.click('[data-action="data-voce-ok"]'); await p.wait_for_timeout(500)
    d = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r); return s.items[%d].d; })()" % (pid, info['id'], info['ix']))
    ok(d == '2027-03-15', nome + ': la scadenza della subtask cambia (%s)' % d)
    t = await p.evaluate("""([id, ix]) => document.querySelector('.v-data[data-id="' + id + '"][data-i="' + ix + '"]').innerText""", [info['id'], info['ix']])
    ok('15' in t and 'mar' in t.lower(), nome + ': si vede la nuova data (%r)' % t)
    # la consegna del lavoro: sul tocco si apre la finestra con il campo data
    n = await p.evaluate("(() => { const b = document.querySelector('[data-action=\"consegna-cal\"]'); if(!b) return 0; b.click(); return 1; })()")
    if n:
        await p.wait_for_timeout(500)
        ok(await p.locator('#ed_val[type=date]').count() == 1 and await p.locator('#consegnaCal').count() == 0, nome + ': la consegna si cambia nella finestra con il campo data')
        await p.fill('#ed_val', '2027-04-20'); await p.click('[data-action="salva-campo"]'); await p.wait_for_timeout(600)
        c = await p.evaluate("__p.st().progetti.find(x => x.id === %r).consegna" % pid)
        ok(c == '20/04/2027', nome + ': la consegna è cambiata (%s)' % c)
    else:
        print('   (consegna non a vista in questa schermata)')
    await p.screenshot(path=OUT + '/p34-data-%s.png' % nome.replace(' ', '-'))
    ok(not errs, nome + ': nessun errore (%s)' % errs[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 820, 1180, True, 'tablet verticale')
        await giro(b, 1180, 820, True, 'tablet orizzontale')
        await giro(b, 390, 844, True, 'telefono')
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
