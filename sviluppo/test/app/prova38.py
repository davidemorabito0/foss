# FOSS v93: i link di foss.team aperti nel browser del computer restano nel browser, anche in un browser
# che prima era «collegato» all'app per computer (localStorage foss_app_pc = '1').
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
        p = await ctx.new_page(); vie = []
        p.on('request', lambda r: vie.append(r.url) if r.url.startswith('foss:') else None)
        await p.route('**/*supabase*', lambda r: r.abort())
        await p.goto(BASE + 'index.html'); await p.evaluate("localStorage.setItem('foss_app_pc', '1')")
        for pag in ['index.html', 'chat.html', 'index.html#app-collega']:
            await p.goto(BASE + pag); await p.wait_for_timeout(1500)
            ok(await p.locator('#fossApriApp').count() == 0 and not vie and p.url.startswith('http'), '%s: resta nel browser, nessun cartello «apri nell\'app»' % pag)
        ok(await p.evaluate("localStorage.getItem('foss_app_pc')") is None, 'il vecchio collegamento all\'app è tolto')
        ok('#app-collega' not in p.url, '#app-collega sparisce dall\'indirizzo')
        await b.close()
    print('\n' + ('NESSUN ERRORE' if not errori else '\n'.join(errori)))
    raise SystemExit(1 if errori else 0)
asyncio.run(main())
