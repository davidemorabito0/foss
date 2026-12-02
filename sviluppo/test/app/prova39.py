# FOSS v94: GIF e sticker nei commenti delle subtask. Tasto accanto alla graffetta; schede GIF (GIPHY) e Sticker
# (Goccia di FOSS + i propri di FOSS.chat); si mandano con un tocco, il testo scritto resta; la GIF si vede nel commento.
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
FINTO = """{functions:{invoke: async () => ({data:{lista:[{id:'abc123', anteprima:'https://media.giphy.com/media/abc123/200w.webp', w:200, h:150, titolo:'ciao'},
  {id:'def456', anteprima:'https://media.giphy.com/media/def456/200w.webp', w:200, h:200, titolo:'ok'}], prossimo:24, fine:true}})},
  from: () => ({select: () => ({order: () => ({limit: () => Promise.resolve({data:[{id:'s1', path:'sticker/11111111-1111-1111-1111-111111111111/a.webp', tipo:'sticker'}]})})})}),
  storage: {from: () => ({createSignedUrl: async () => ({data:{signedUrl:'https://esempio.invalid/a.webp'}})})}}"""
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, "
  "cloud: on => { if(on){ sb = " + FINTO + "; utenteCloud = {id:'u'}; } else { sb = null; utenteCloud = null; } }};")
async def prova(b, w, h, mob, nome):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    await p.route('**/*giphy*', lambda r: r.abort())
    await p.route('**/*esempio.invalid*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    pid = await p.evaluate("__p.st().progetti.find(x => !x.completato && (x.subs||[]).some(s => (s.items||[]).length)).id")
    await p.evaluate("__p.vai('progetto', %r)" % pid); await p.wait_for_timeout(700)
    await p.evaluate("(() => { const b = document.querySelector('.cm-btn.su-voce') || document.querySelector('.cm-btn'); b.click(); })()"); await p.wait_for_timeout(600)
    ok(await p.locator('#cmPickB').count() == 1, '%s: accanto alla graffetta c\'è il tasto GIF e sticker' % nome)
    await p.fill('#cm_tx', 'ciao a tutti')
    await p.click('#cmPickB'); await p.wait_for_timeout(400)
    t = await p.locator('#cmPick').inner_text()
    ok(await p.locator('#cmPick').is_visible() and 'collegato' in t, '%s: senza database le GIF lo dicono (%r)' % (nome, t[:60]))
    await p.click('.pk-scheda[data-t="sticker"]'); await p.wait_for_timeout(300)
    ok(await p.locator('.pk-stk[data-k]').count() == 12, '%s: ci sono i 12 sticker della Goccia' % nome)
    n0 = await p.locator('#cmCorpo .cm-msg').count()
    await p.locator('.pk-stk[data-k="grazie"]').click(); await p.wait_for_timeout(500)
    ok(await p.locator('#cmCorpo .cm-msg').count() == n0 + 1 and await p.locator('#cmCorpo .cm-msg:last-child img.cm-stk').count() == 1, '%s: lo sticker parte e si vede nel commento' % nome)
    ok(await p.input_value('#cm_tx') == 'ciao a tutti', '%s: il testo che stavo scrivendo resta' % nome)
    ok((await p.locator('#cmPick').is_visible()) == (not mob), '%s: sul telefono il pannello si chiude dopo l\'invio, sul computer resta' % nome)
    # con il database (finto): ricerca GIF e sticker personali
    await p.evaluate("__p.cloud(true)")
    if mob: await p.click('#cmPickB'); await p.wait_for_timeout(300)
    await p.click('.pk-scheda[data-t="gif"]'); await p.wait_for_timeout(700)
    ok(await p.locator('.pk-gif').count() == 2 and 'GIPHY' in await p.locator('#cmPick').inner_text(), '%s: le GIF di tendenza si vedono' % nome)
    await p.fill('#cmGifQ', 'ok'); await p.wait_for_timeout(900)
    tt = await p.locator('#cmPick').inner_text(); ok(await p.locator('.pk-gif').count() == 2 and 'RISULTATI' in tt.upper(), '%s: la ricerca funziona (%r)' % (nome, tt[:80]))
    await p.click('.pk-scheda[data-t="sticker"]'); await p.wait_for_timeout(500)
    ok(await p.locator('.pk-stk[data-path]').count() == 1, '%s: ci sono anche i miei sticker di FOSS.chat' % nome)
    await p.click('.pk-scheda[data-t="gif"]'); await p.wait_for_timeout(500)
    await p.evaluate("__p.cloud(false)")
    await p.locator('.pk-gif[data-id="abc123"]').click(); await p.wait_for_timeout(500)
    src = await p.evaluate("(() => { const v = document.querySelector('#cmCorpo .cm-msg:last-child .cm-gif video'); return v ? v.getAttribute('src') : null; })()")
    ok(src == 'https://media.giphy.com/media/abc123/200w.mp4', '%s: la GIF parte e si vede nel commento (%s)' % (nome, src))
    m = await p.evaluate("(() => { const p = __p.st().progetti.find(x => x.id === %r); const l = Object.values(p.commenti).flat(); return l[l.length-1]; })()" % pid)
    ok(m and m.get('gif', {}).get('id') == 'abc123' and m.get('tx') == '', '%s: nel commento c\'è solo l\'id della GIF, non un indirizzo' % nome)
    # un commento con un indirizzo finto non diventa un video
    await p.evaluate("(() => { const p = __p.st().progetti.find(x => x.id === %r); const l = p.commenti[Object.keys(p.commenti)[0]]; l[l.length-1].gif = {id:'x\"><img src=x onerror=alert(1)>'}; })()" % pid)
    await p.click('[data-action="cm-tab"][data-t="file"]'); await p.click('[data-action="cm-tab"][data-t="commenti"]'); await p.wait_for_timeout(300)
    ok(await p.locator('#cmCorpo img[src="x"]').count() == 0, '%s: un id strano non entra nella pagina' % nome)
    r = await p.evaluate("[document.querySelector('.cm-riga').scrollWidth, document.querySelector('.cm-riga').clientWidth]")
    ok(r[0] <= r[1] + 1, '%s: la riga per scrivere non esce dallo schermo (%s)' % (nome, r))
    if mob: await p.click('#cmPickB'); await p.wait_for_timeout(300)
    await p.click('.pk-scheda[data-t="sticker"]'); await p.wait_for_timeout(300)
    await p.screenshot(path=OUT + '/p39-%s.png' % nome)
    ok(not errs, '%s: nessun errore (%s)' % (nome, errs[:2]))
    await ctx.close()
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await prova(b, 390, 844, True, 'telefono')
        await prova(b, 360, 740, True, 'telefono-stretto')
        await prova(b, 1440, 900, False, 'computer')
        await b.close()
    print('\n' + ('NESSUN ERRORE' if not errori else '\n'.join(errori)))
    raise SystemExit(1 if errori else 0)
asyncio.run(main())
