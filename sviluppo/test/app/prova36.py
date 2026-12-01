# FOSS v91: il controllo completo. Calendario intero sul telefono; scheda dello spazio raggiungibile su tablet;
# «Soldi del lavoro» non perde importi e una voce tolta si rimette; nella Scheda le informazioni si toccano;
# le conferme tornano, con «Annulla» dove serve; parole giuste; Esc chiude il nuovo spazio.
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, conti: pid => modaleConti(pid), riep: v => { state.riep = v; render(); }};")
async def aperta(b, w, h, mob=False, tocco=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=tocco or mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p
async def telefono(b):
    ctx, p = await aperta(b, 390, 844, True)
    await p.evaluate("__p.vai('calendario')"); await p.wait_for_timeout(700)
    r = await p.evaluate("(() => { const c = document.querySelector('.cal'); return c ? [c.scrollWidth, c.clientWidth, document.querySelectorAll('.cal .dow').length] : null; })()")
    ok(r and r[0] <= r[1] + 1 and r[2] == 7, 'telefono: il calendario mostra tutti e sette i giorni (%s)' % (r,))
    await p.screenshot(path=OUT + '/p36-calendario-tel.png')
    ok(not p.errs, 'telefono: nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def tablet(b):
    ctx, p = await aperta(b, 820, 1180, True)
    await p.evaluate("__p.vai('home')"); await p.wait_for_timeout(800)
    ok(await p.locator('.sp2-ling').count() == 1 and await p.locator('.sp2-info').count() == 0, 'tablet: nello spazio c\'è la linguetta «Scheda dello spazio»')
    await p.click('.sp2-ling'); await p.wait_for_timeout(600)
    vis = await p.evaluate("(() => { const s = document.querySelector('.sp2-info'); if(!s) return null; const r = s.getBoundingClientRect(); return [r.left, r.right, getComputedStyle(s).display]; })()")
    ok(vis and vis[2] != 'none' and vis[1] <= 821, 'tablet: la scheda si apre sopra i progetti (%s)' % (vis,))
    await p.screenshot(path=OUT + '/p36-scheda-tablet.png')
    await p.click('[data-action="scheda-chiudi"]'); await p.wait_for_timeout(500)
    ok(await p.locator('.sp2-info').count() == 0, 'tablet: e si richiude')
    ok(not p.errs, 'tablet: nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def computer(b):
    ctx, p = await aperta(b, 1440, 900)
    pid = await p.evaluate("__p.st().progetti.find(x => !x.completato).id")
    await p.evaluate("__p.vai('progetto', %r); __p.conti(%r)" % (pid, pid)); await p.wait_for_timeout(600)
    # importo scritto e non aggiunto
    await p.fill('#ct_incassi_i', '500'); await p.click('[data-action="conti-fatto"]'); await p.wait_for_timeout(400)
    t = await p.locator('#toasts').inner_text()
    ok(await p.locator('.conti-m').count() == 1 and 'Aggiungi' in t, '«Fatto» con un importo non aggiunto: la finestra resta e lo dice (%r)' % t[:90])
    await p.click('[data-action="conti-add"][data-k="incassi"]'); await p.wait_for_timeout(400)
    await p.click('[data-action="conti-fatto"]'); await p.wait_for_timeout(400)
    ok(await p.locator('.conti-m').count() == 0, 'aggiunto l\'importo, «Fatto» chiude')
    # una voce tolta si rimette
    await p.evaluate("__p.conti(%r)" % pid); await p.wait_for_timeout(500)
    n0 = await p.evaluate("(__p.st().conti[%r].incassi || []).length" % pid)
    await p.locator('[data-action="conti-togli"][data-k="incassi"]').first.click(); await p.wait_for_timeout(400)
    n1 = await p.evaluate("(__p.st().conti[%r].incassi || []).length" % pid)
    ok(n1 == n0 - 1 and await p.locator('#toasts .tst-az').count() == 1, 'togliendo una voce compare «Tolta» con «Annulla»')
    await p.click('#toasts .tst-az'); await p.wait_for_timeout(500)
    ok(await p.evaluate("(__p.st().conti[%r].incassi || []).length" % pid) == n0, '«Annulla» la rimette')
    await p.click('[data-action="conti-fatto"]'); await p.wait_for_timeout(300)
    # nella Scheda le informazioni si toccano
    await p.evaluate("__p.riep(true)"); await p.wait_for_timeout(700)
    ok(await p.locator('.rp-kv.mod[data-k="consegna"]').count() == 1, 'nella Scheda la consegna si tocca per cambiarla')
    await p.click('.rp-kv.mod[data-k="consegna"]'); await p.wait_for_timeout(500)
    ok(await p.locator('#ed_val').count() == 1, 'e si apre la finestra per cambiarla')
    await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    await p.evaluate("__p.riep(false)"); await p.wait_for_timeout(300)
    # eliminare una subtask: conferma con «Annulla»
    nv = await p.evaluate("(() => { const s = __p.st().progetti.find(x => x.id === %r).subs.find(s => s.aperto && s.items.length); return s ? [s.id, s.items.length] : null; })()" % pid)
    if nv:
        await p.evaluate("(() => { const c = [...document.querySelectorAll('.chk[data-id=\"%s\"]')][0]; const r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.left + 40, clientY: r.top + 10})); })()" % nv[0])
        await p.wait_for_timeout(300); await p.click('.ctx [data-action="elimina-compito"]'); await p.wait_for_timeout(400)
        ok(await p.locator('#toasts .tst-az').count() >= 1, 'eliminando una subtask compare «Annulla»')
        await p.locator('#toasts .tst-az').last.click(); await p.wait_for_timeout(400)
        n = await p.evaluate("__p.st().progetti.find(x => x.id === %r).subs.find(s => s.id === %r).items.length" % (pid, nv[0]))
        ok(n == nv[1], '«Annulla» la rimette (%d)' % n)
    # parole
    ok(await p.locator('[data-action="read-all"]', has_text='Segna tutte come lette').count() == 1, 'notifiche: «Segna tutte come lette»')
    # nuovo spazio: Esc lo chiude
    await p.evaluate("__p.vai('spazi')"); await p.wait_for_timeout(400)
    b2 = p.locator('[data-action="nuovo-spazio"]').first
    if await b2.count():
        await b2.click(); await p.wait_for_timeout(500)
        ok(await p.locator('#wzLayer').count() == 1, 'si apre «Nuovo spazio»')
        await p.keyboard.press('Escape'); await p.wait_for_timeout(400)
        ok(await p.locator('#wzLayer').count() == 0, 'Esc chiude «Nuovo spazio»')
    ok(not p.errs, 'computer: nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await telefono(b); await tablet(b); await computer(b)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
