# FOSS.chat 2.9.27 (FOSS v104): i link delle foto e dei vocali sul NAS durano 7 giorni; la chat ne chiede di freschi.
# - le richieste partono insieme (una sola chiamata a /firma) e la risposta resta in memoria
# - un file che il NAS rifiuta non si apre; indirizzi di altri siti mai
# - NAS ancora vecchio (senza /firma): si usa il link del messaggio come prima
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova49.py
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE
from playwright.async_api import async_playwright
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'chat.html'), encoding='utf-8').read()
G = 'async function urlMedia(m){'
assert SRC.count(G) == 1
SRC = SRC.replace(G, 'window.urlMedia = (...a) => urlMedia(...a); ' + G)
N = 'https://media.foss.team/f/aaa/c1/'

async def apri(b, nas_nuovo):
    ctx, p = await pagina(b, 1200, 800)
    p.chiamate = []
    async def firma(route):
        if not nas_nuovo: return await route.fulfill(status=404, body='', headers={'Access-Control-Allow-Origin': '*'})
        body = json.loads(route.request.post_data); p.chiamate.append(body['u'])
        out = {u: u.replace('/f/aaa', '/f/zzz') for u in body['u'] if 'vietato' not in u}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps({'u': out, 'giorni': 7}), headers={'Access-Control-Allow-Origin': '*'})
    await p.route('https://media.foss.team/firma', firma)
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/chat.html', pag)
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1500)
    return ctx, p

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        ctx, p = await apri(b, True)
        r = await p.evaluate("Promise.all(['uno.jpg','due.ogg','vietato.jpg'].map(n => urlMedia({url: %r + n})).concat([urlMedia({url:'https://altro.example/x.jpg'})]))" % N)
        ok(r[0] == N.replace('/aaa/', '/zzz/') + 'uno.jpg' and r[1].endswith('/zzz/c1/due.ogg'), 'foto e vocali: link nuovi dal NAS')
        ok(len(p.chiamate) == 1 and len(p.chiamate[0]) == 3, 'una sola richiesta per tutti i file')
        ok(r[2] == '', 'file rifiutato dal NAS: non si apre')
        ok(r[3] == '', 'indirizzo di un altro sito: mai')
        r2 = await p.evaluate("urlMedia({url: %r + 'uno.jpg'})" % N)
        ok(r2 == r[0] and len(p.chiamate) == 1, 'il link nuovo resta in memoria (nessuna richiesta in più)')
        await ctx.close()
        ctx, p = await apri(b, False)
        r = await p.evaluate("urlMedia({url: %r + 'uno.jpg'})" % N)
        ok(r == N + 'uno.jpg', 'NAS ancora vecchio: si usa il link del messaggio')
        await ctx.close(); await b.close()
    print('\n' + ('\n'.join(errori) if errori else 'NESSUN ERRORE'))
    if errori: raise SystemExit(1)
asyncio.run(main())
