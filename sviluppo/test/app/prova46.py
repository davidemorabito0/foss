# FOSS v102: FOSS mini (app Android del Rabbit R1, browser con «FOSSmini» nel nome).
# - schermate piccole: Home (le tue task + spazi), spazio, lavoro (task della fase, subtask da spuntare), Le mie task, Avvisi
# - quattro tasti in basso (Home, Task, Avvisi, Chat); Indietro del telefono = schermata di prima
# - niente barre di FOSS grande, niente scorrimento di lato a 240 px
# - senza «FOSSmini» FOSS resta quello di sempre; la chat su schermo piccolissimo si disegna larga 360
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova46.py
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, mv: () => mv};")
UA = 'Mozilla/5.0 (Linux; Android 13; r1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36 FOSSmini/1'

async def apri(b, w, h, ua=None):
    o = dict(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True, service_workers='block')
    if ua: o['user_agent'] = ua
    ctx = await b.new_context(**o)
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
        ctx, p = await apri(b, 240, 320, UA)
        ok(await p.evaluate("document.documentElement.classList.contains('mini')"), 'il browser «FOSSmini» apre FOSS mini')
        ok(await p.locator('.mn .mn-barra button').count() == 4, 'in basso i quattro tasti: Home, Task, Avvisi, Chat')
        ok(await p.evaluate("getComputedStyle(document.querySelector('.topbar')).display") == 'none', 'la barra di FOSS grande non c\'è')
        ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'a 240 px niente scorrimento di lato')
        n = await p.evaluate("document.querySelectorAll('.mn-r [data-action=\"check-mia\"]').length")
        ok(n >= 1, 'in Home le mie task da spuntare (%d)' % n)
        await p.screenshot(path=OUT + '/p46-home.png')
        # spazio → lavoro → task aperta → spunta
        await p.click('.mn-r[data-s="spazio"]'); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().s") == 'spazio' and await p.locator('.mn-r[data-s="lavoro"]').count() > 0, 'tocco uno spazio: i suoi lavori')
        await p.click('.mn-r[data-s="lavoro"]'); await p.wait_for_timeout(300)
        pid = await p.evaluate("__p.mv().id")
        ok(await p.evaluate("__p.st().progettoId") == pid, 'tocco un lavoro: si apre (e le azioni lavorano su quello)')
        await p.click('.mn-task .mn-r'); await p.wait_for_timeout(300)
        ok(await p.locator('.mn-voci .mn-box').count() > 0, 'tocco una task: si aprono le sue subtask')
        info = await p.evaluate("(() => { const b = document.querySelector('.mn-voci .mn-box'); return [b.dataset.id, +b.dataset.i]; })()")
        prima = await p.evaluate("__p.st().progetti.find(x => x.id === %r).subs.find(s => s.id === %r).items[%d].done" % (pid, info[0], info[1]))
        await p.click('.mn-voci .mn-box'); await p.wait_for_timeout(400)
        dopo = await p.evaluate("__p.st().progetti.find(x => x.id === %r).subs.find(s => s.id === %r).items[%d].done" % (pid, info[0], info[1]))
        ok(dopo != prima, 'la subtask si spunta davvero (%s → %s)' % (prima, dopo))
        ok(await p.locator('.mn-voci').count() == 1, 'dopo la spunta la task resta aperta')
        await p.click('.mn-fasi [data-k="1"]'); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().tutte") is True, '«Tutte» mostra le task di tutte le fasi')
        await p.screenshot(path=OUT + '/p46-lavoro.png')
        # Indietro del telefono
        await p.go_back(); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().s") == 'spazio', 'Indietro torna allo spazio')
        await p.go_back(); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().s") == 'home', 'Indietro ancora: Home')
        # tasti in basso
        await p.click('.mn-barra [data-s="mie"]'); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().s") == 'mie' and await p.locator('.mn-corpo .mn-r').count() > 0, 'Task: tutte le mie task')
        await p.click('.mn-barra [data-s="avvisi"]'); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.mv().s") == 'avvisi', 'Avvisi')
        na = await p.evaluate("(__p.st().notifiche||[]).length")
        if na:
            await p.click('.mn-av'); await p.wait_for_timeout(300)
            ok(await p.evaluate("__p.mv().s") in ('lavoro', 'avvisi'), 'toccando un avviso si va al suo lavoro')
        await p.click('.mn-barra [data-action="mini-chat"]'); await p.wait_for_timeout(800)
        ok('chat.html' in p.url, 'Chat apre FOSS.chat (%s)' % p.url)
        ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        # schermo un po' più grande (320) e senza FOSSmini
        ctx, p = await apri(b, 320, 430, UA)
        ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'a 320 px niente scorrimento di lato')
        await ctx.close()
        ctx, p = await apri(b, 390, 844)
        ok(not await p.evaluate("document.documentElement.classList.contains('mini')") and await p.locator('.mn').count() == 0, 'senza «FOSSmini» FOSS resta quello di sempre')
        ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        # la chat su schermo piccolissimo
        ctx = await b.new_context(viewport={'width': 240, 'height': 320}, is_mobile=True, has_touch=True, user_agent=UA, service_workers='block')
        p = await ctx.new_page()
        await p.route('**/*supabase*', lambda r: r.abort())
        await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(800)
        w = await p.evaluate("innerWidth")
        ok(w == 360, 'la chat si disegna larga 360 e si rimpicciolisce per starci (%s)' % w)
        await ctx.close(); await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
