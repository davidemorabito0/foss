# FOSS.chat 2.9.25: il controllo completo. Effetti mai sopra le finestre; Esc chiude solo la finestra in cima;
# il menu dei miei messaggi resta nello schermo; la casella che cresce non copre l'ultimo messaggio;
# tablet orizzontale con le info aperte; «Immagine del gruppo aggiornata»; niente «N non letti» dopo aver risposto.
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE, OUT, errori
from playwright.async_api import async_playwright
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
FOTO = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'foto.jpg')
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
async def apri_gruppo(p):
    await p.click('.riga[data-id="%s"]' % await p.evaluate('__mock.G1')); await p.wait_for_timeout(900)
async def ritaglio(p):
    await p.click('#convTesta [data-a="info"]'); await p.wait_for_timeout(600)
    await p.click('[data-a="foto-gruppo"]'); await p.wait_for_timeout(300)
    async with p.expect_file_chooser() as fc:
        await p.locator('button', has_text='Carica una foto').first.click()
    await (await fc.value).set_files(FOTO); await p.wait_for_timeout(800)
async def computer(b):
    ctx, p = await pagina(b, 1366, 820, cfg={'chat': {'benvenuto': True}})
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    await apri_gruppo(p)
    # la casella cresce: l'ultimo messaggio resta in vista
    await p.evaluate("(() => { const M = document.getElementById('msgs'); M.scrollTop = M.scrollHeight; })()"); await p.wait_for_timeout(300)
    await p.fill('#testoIn', 'uno\ndue\ntre\nquattro\ncinque'); await p.dispatch_event('#testoIn', 'input'); await p.wait_for_timeout(500)
    cop = await p.evaluate("(() => { const M = document.getElementById('msgs'), u = [...M.querySelectorAll('.msg')].pop(), F = document.getElementById('scrivi'); return Math.round(u.getBoundingClientRect().bottom - F.getBoundingClientRect().top); })()")
    ok(cop <= 2, 'scrivendo più righe l\'ultimo messaggio non finisce sotto la casella (%d px)' % cop)
    await p.fill('#testoIn', ''); await p.dispatch_event('#testoIn', 'input'); await p.wait_for_timeout(300)
    # menu del mio messaggio vicino al bordo destro
    await p.fill('#testoIn', 'Un mio messaggio'); await p.keyboard.press('Enter'); await p.wait_for_timeout(700)
    mio = p.locator('.msg.mio .bolla').last
    ok(await mio.count() > 0, 'c\'è un mio messaggio')
    if await mio.count():
        bb = await mio.bounding_box()
        await p.mouse.click(bb['x'] + bb['width'] - 6, bb['y'] + 10, button='right'); await p.wait_for_timeout(350)
        r = await p.evaluate("(() => { const m = document.getElementById('fmMenu'); if(!m) return null; const r = m.getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
        ok(r and r[1] <= r[2] and r[0] >= 0, 'il menu del mio messaggio resta dentro lo schermo (%s)' % (r,))
        await p.keyboard.press('Escape'); await p.wait_for_timeout(250)
    # Esc nella finestra «Svuota chat» chiude solo quella
    await p.click('[data-a="menu-conv"]'); await p.wait_for_timeout(250)
    await p.locator('#menuPop button, .menu button', has_text='Svuota chat').first.click(); await p.wait_for_timeout(300)
    ok(await p.locator('.velo .foglio').count() == 1, 'si apre la conferma «Svuota chat»')
    await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    ok(await p.locator('.velo .foglio').count() == 0 and await p.locator('#testoIn').count() == 1, 'Esc chiude solo la conferma, la chat resta aperta')
    # inquadra la foto: Esc chiude solo quella, le info restano; poi «aggiornata»
    await ritaglio(p)
    sfondo = await p.evaluate("getComputedStyle(document.querySelector('.ritaglio').parentElement).backgroundColor")
    ok('0.62' in sfondo or '0.45' in sfondo, 'dietro la finestra lo sfondo è scuro (%s)' % sfondo)
    await p.evaluate("__mock.arriva(__mock.G1, __mock.MO, 'Arriva con eco', {media: {schermo: 'eco'}})"); await p.wait_for_timeout(700)
    ok(await p.evaluate("document.querySelectorAll('.eff-eco, .eff-schermo').length") == 0, 'un messaggio con effetto non vola sopra la finestra')
    await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    ok(await p.locator('.ritaglio').count() == 0 and await p.evaluate("!document.getElementById('info').classList.contains('nascosto')"), 'Esc chiude solo «Inquadra la foto», le info restano aperte')
    await p.click('[data-a="foto-gruppo"]'); await p.wait_for_timeout(300)
    async with p.expect_file_chooser() as fc:
        await p.locator('button', has_text='Carica una foto').first.click()
    await (await fc.value).set_files(FOTO); await p.wait_for_timeout(800)
    await p.click('.ritaglio [data-b="ok"]'); await p.wait_for_timeout(1500)
    t = await p.evaluate("(document.getElementById('toast') || {}).innerText || ''")
    ok('aggiornata' in t, 'dopo il caricamento: «Immagine del gruppo aggiornata» (%r)' % t)
    # dopo aver risposto, niente più «N messaggi non letti»
    c1 = await p.evaluate('__mock.C1')
    await p.keyboard.press('Escape'); await p.wait_for_timeout(200)
    await p.click('.riga[data-id="%s"]' % c1); await p.wait_for_timeout(900)
    prima = await p.locator('#sepNonLette').count()
    await p.fill('#testoIn', 'Ok, ricevuto'); await p.keyboard.press('Enter'); await p.wait_for_timeout(700)
    ok(await p.locator('#sepNonLette').count() == 0, 'dopo aver risposto sparisce «N messaggi non letti» (prima: %d)' % prima)
    e = [x for x in getattr(p, 'errori', []) if 'ERR_FAILED' not in x]
    ok(not e, 'computer: nessun errore (%s)' % e[:2])
    await ctx.close()
async def tablet(b):
    ctx, p = await pagina(b, 1180, 820, cfg={'chat': {'benvenuto': True}})
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    await apri_gruppo(p)
    await p.click('#convTesta [data-a="info"]'); await p.wait_for_timeout(600)
    w = await p.evaluate("document.getElementById('msgs').getBoundingClientRect().width")
    ok(w >= 360, 'tablet orizzontale con le info aperte: la chat resta larga (%d px)' % w)
    tv = await p.evaluate("(() => { const t = document.querySelector('.vocale .tempo'); return t ? t.getBoundingClientRect().height : 0; })()")
    ok(tv < 22, 'la durata del vocale sta su una riga (%d px)' % tv)
    await p.screenshot(path=OUT + '/c35-tablet-info.png')
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await computer(b)
        await tablet(b)
        await b.close()
    print('\n'.join(e for e in errori if 'ERR_FAILED' not in e) or 'NESSUN ERRORE')
asyncio.run(main())
