# FOSS v104: le librerie (database, mappe, font, scontorno) arrivano da foss.team stesso, non da siti esterni;
# ci si registra solo su invito; il sito pubblico compattato (cartella «pubblico/») funziona come quello di lavoro.
# Il database e' bloccato: la prova guarda solo che le pagine partano pulite.
# Uso: CHROME=... BASE=http://localhost:8124/ python3 sviluppo/test/app/prova48.py   (BASE = cartella da provare)
import asyncio, os
from urllib.parse import urlparse
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)

CASA = urlparse(BASE).netloc
# gli unici indirizzi esterni ammessi: il database, il server delle foto e il modello per scontornare
AMMESSI = ('.supabase.co', 'media.foss.team', 'storage.googleapis.com', 'api.pwnedpasswords.com')

async def apri(b, pagina, w=1400, h=900, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []; p.fuori = []; p.csp = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    p.on('console', lambda m: p.csp.append(m.text) if 'Content Security Policy' in m.text or 'Refused to' in m.text else None)
    async def filtro(route):
        h = urlparse(route.request.url).netloc
        if h == CASA or route.request.url.startswith('data:') or route.request.url.startswith('blob:'): return await route.continue_()
        if not h.endswith(AMMESSI): p.fuori.append(route.request.url)
        await route.abort()
    await p.route('**/*', filtro)
    await p.goto(BASE + pagina); await p.wait_for_timeout(2500)
    return ctx, p

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)

        ctx, p = await apri(b, 'index.html')
        ok(await p.evaluate("typeof window.supabase === 'object' && typeof window.supabase.createClient === 'function'"), 'FOSS: la libreria del database arriva da foss.team')
        ok(await p.evaluate("typeof window.L === 'object' && typeof L.map === 'function'"), 'FOSS: la libreria delle mappe arriva da foss.team')
        await p.evaluate("document.fonts.ready")
        f = await p.evaluate("Promise.all(['16px Sora','16px \"Plus Jakarta Sans\"','16px \"DM Sans\"','16px \"JetBrains Mono\"'].map(x => document.fonts.load(x).then(r => r.length)))")
        ok(all(n > 0 for n in f), 'FOSS: i quattro font arrivano da foss.team (%s)' % f)
        testo = await p.evaluate("document.body.innerText")
        ok('solo su invito' in testo, 'FOSS: l\'accesso dice che si entra solo su invito')
        ok('Non hai un account' not in testo, 'FOSS: niente più «Registrati» libero')
        # il passaggio «registrati con l'email dell'invito» esiste ancora
        bt = p.locator('[data-action="modo-invito"]')
        ok(await bt.count() == 1, 'FOSS: c\'è «Registrati con l\'email dell\'invito»')
        if await bt.count():
            await bt.click(); await p.wait_for_timeout(400)
        # l'errore del database «solo su invito» diventa una frase chiara
        async def rifiuto(route):
            await route.fulfill(status=500, content_type='application/json', body='{"code":500,"error_code":"unexpected_failure","msg":"Database error saving new user"}')
        await p.route('**/auth/v1/signup*', rifiuto)
        await p.fill('#g_nome', 'Prova'); await p.fill('#g_cognome', 'Senza Invito')
        await p.fill('#g_ruolo', 'Operatore video'); await p.fill('#g_mail', 'nessuno@esempio.it'); await p.fill('#g_pw', 'Zq7!marmotta-Lentissima-42')
        await p.click('#gateBtn'); await p.wait_for_timeout(1500)
        m = await p.evaluate("document.body.innerText")
        ok('solo su invito: con questa email' in m, 'FOSS: registrazione senza invito → messaggio chiaro')
        ok('morabito1992' not in await p.content(), 'FOSS: nessuna email personale nella pagina')
        ok(not p.errs, 'FOSS: nessun errore (%s)' % p.errs[:2])
        ok(not p.csp, 'FOSS: niente bloccato dalle regole di sicurezza (%s)' % p.csp[:2])
        ok(not p.fuori, 'FOSS: nessuna chiamata a siti esterni (%s)' % p.fuori[:3])
        await ctx.close()

        ctx, p = await apri(b, 'chat.html', 390, 800, True)
        ok(await p.evaluate("typeof window.supabase === 'object'"), 'chat: la libreria del database arriva da foss.team')
        r = await p.evaluate("fetch('lib/mediapipe/vision_bundle.mjs').then(r => r.status)")
        ok(r == 200, 'chat: lo strumento per scontornare c\'è sul sito (%s)' % r)
        ok(not p.errs, 'chat: nessun errore (%s)' % p.errs[:2])
        ok(not p.csp, 'chat: niente bloccato (%s)' % p.csp[:2])
        ok(not p.fuori, 'chat: nessuna chiamata a siti esterni (%s)' % p.fuori[:3])
        await ctx.close()

        ctx, p = await apri(b, 'admin.html')
        ok(await p.evaluate("typeof window.supabase === 'object'"), 'admin: la libreria del database arriva da foss.team')
        ok(not p.errs, 'admin: nessun errore (%s)' % p.errs[:2])
        ok(not p.csp, 'admin: niente bloccato (%s)' % p.csp[:2])
        ok(not p.fuori, 'admin: nessuna chiamata a siti esterni (%s)' % p.fuori[:3])
        await ctx.close()

        for pg in ('privacy.html', 'termini.html'):
            ctx, p = await apri(b, pg)
            ok(not p.errs and not p.fuori, '%s: si apre pulita' % pg)
            await ctx.close()
        await b.close()
    print('\n' + ('\n'.join(errori) if errori else 'TUTTO OK'))
    if errori: raise SystemExit(1)
asyncio.run(main())
