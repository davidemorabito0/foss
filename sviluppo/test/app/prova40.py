# FOSS v95 (v98: ora sempre la finestra con giorno e ora): la «Data» di una subtask sul computer. Il calendario a comparsa sta fuori dalla pagina (#voceCal sul <body>):
# se FOSS ridisegna la pagina mentre scegli il giorno, la data si salva lo stesso. Su iPad con trackpad: la finestra.
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
G = "const appenaTolti = {};"
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, render: () => render()};")
async def aperta(b, ua=None, tocco=False):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block', user_agent=ua, has_touch=tocco)
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.add_init_script("window.__sp = 0; const o = HTMLInputElement.prototype.showPicker; HTMLInputElement.prototype.showPicker = function(){ window.__sp++; return o.call(this); };")
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    pid = await p.evaluate("__p.st().progetti.find(x => !x.completato && (x.subs||[]).some(s => s.aperto && (s.items||[]).length)).id")
    await p.evaluate("__p.vai('progetto', %r)" % pid); await p.wait_for_timeout(800)
    return ctx, p, pid
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx, p, pid = await aperta(b)
        v = p.locator('.chk .v-data[data-action="voce-data"]').first
        await v.scroll_into_view_if_needed()
        info = await v.evaluate("v => ({id: v.dataset.id, ix: +v.dataset.i})")
        await v.click(); await p.wait_for_timeout(400)
        # v98: giorno e ora insieme, quindi anche sul computer si apre la finestra (il calendario a comparsa non ha l'ora)
        ok(await p.locator('#vd_mod[type=date]').count() == 1 and await p.locator('#vd_ora[type=time]').count() == 1, 'computer: «Data» apre la finestra con giorno e ora')
        await p.evaluate("__p.render()"); await p.wait_for_timeout(300)   # arriva un aggiornamento mentre scegli
        ok(await p.locator('#vd_mod').count() == 1, 'computer: se la pagina si ridisegna la finestra resta')
        await p.fill('#vd_mod', '2027-05-20'); await p.press('#vd_mod', 'Enter'); await p.wait_for_timeout(400)
        d = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r); return s.items[%d].d; })()" % (pid, info['id'], info['ix']))
        ok(d == '2027-05-20', 'computer: la data scelta si salva (%s)' % d)
        t = await p.evaluate("([id, ix]) => document.querySelector('.v-data[data-id=\"' + id + '\"][data-i=\"' + ix + '\"]').innerText", [info['id'], info['ix']])
        ok('20' in t and 'mag' in t.lower(), 'computer: e si vede nella riga (%r)' % t)
        await p.keyboard.press('Control+z'); await p.wait_for_timeout(400)
        d2 = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r); return s.items[%d].d || ''; })()" % (pid, info['id'], info['ix']))
        ok(d2 != '2027-05-20', 'computer: Annulla la toglie (%r)' % d2)
        ok(not p.errs, 'computer: nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        ctx, p, pid = await aperta(b, ua='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', tocco=True)
        v = p.locator('.chk .v-data[data-action="voce-data"]').first
        await v.scroll_into_view_if_needed(); await v.click(); await p.wait_for_timeout(400)
        ok(await p.locator('#vd_mod[type=date]').count() == 1, 'iPad con trackpad: si apre la finestra con il campo data')
        ok(not p.errs, 'iPad: nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        ctx, p, pid = await aperta(b, ua='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')
        v = p.locator('.chk .v-data[data-action="voce-data"]').first
        info = await v.evaluate("v => ({id: v.dataset.id, ix: +v.dataset.i})")
        await v.scroll_into_view_if_needed(); await v.click(); await p.wait_for_timeout(400)
        ok(await p.locator('#vd_mod[type=date]').count() == 1 and await p.evaluate("window.__sp") == 0, 'Safari / app FOSS sul Mac: si apre la finestra con il campo data')
        ok(await p.evaluate("document.activeElement && document.activeElement.id") == 'vd_mod', 'Mac: il campo data è già pronto per scrivere')
        await p.fill('#vd_mod', '2027-06-11'); await p.press('#vd_mod', 'Enter'); await p.wait_for_timeout(500)
        d = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(x => x.id === %r); return s.items[%d].d; })()" % (pid, info['id'], info['ix']))
        ok(d == '2027-06-11' and await p.locator('#vd_mod').count() == 0, 'Mac: Invio salva la data e chiude (%s)' % d)
        ok(not p.errs, 'Mac: nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        await b.close()
    print('\n' + ('NESSUN ERRORE' if not errori else '\n'.join(errori)))
    raise SystemExit(1 if errori else 0)
asyncio.run(main())
