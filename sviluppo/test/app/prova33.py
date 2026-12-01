# FOSS.chat 2.9.23: (1) scaricando un file si vede la rotellina e poi la spunta, e sul file compare
# «Scaricato N volte»; (2) cambiando l'immagine del gruppo nessun messaggio in chat (lo fa il server, qui
# controllo che la chat non lo scriva); (3) prima di caricare l'immagine del gruppo la si inquadra.
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE, OUT, errori
from playwright.async_api import async_playwright
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
FOTO = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'foto.jpg')
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
async def giro(b, w, h, tel):
    nome = 'telefono' if tel else 'computer'
    ctx, p = await pagina(b, w, h, mobile=tel, cfg={'chat': {'benvenuto': True}})
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    g1 = await p.evaluate('__mock.G1'); mo = await p.evaluate('__mock.MO')
    # un file zip nel gruppo
    mid = await p.evaluate("""(() => { const path = __mock.G1 + '/listino.zip'; __mock.storage.set(path, new Blob(['PK prova'], {type: 'application/zip'}));
      return __mock.arriva(__mock.G1, __mock.MO, null, {tipo: 'file', media: {path, nome: 'listino.zip', dim: 2048}}); })()""")
    await p.click('.riga[data-id="%s"]' % g1); await p.wait_for_timeout(900)
    doc = '.doc[data-id="%s"]' % mid
    ok(await p.locator(doc).count() == 1, nome + ': il file è nella chat')
    ok(await p.locator(doc + ' .scaricato').count() == 0, nome + ': mai scaricato: niente contatore')
    async with p.expect_download() as dl:
        await p.click(doc)
    await p.wait_for_timeout(150)
    ok(await p.locator(doc + ' .sc.fatto').count() == 1, nome + ': dopo il download compare la spunta verde')
    await p.screenshot(path=OUT + '/c33-scaricato-%s.png' % nome)
    await p.wait_for_timeout(2300)
    t = await p.locator(doc).inner_text()
    ok('Scaricato una volta' in t and await p.locator(doc + ' .sc.fatto').count() == 0, nome + ': poi torna normale e dice «Scaricato una volta» (%r)' % t.replace('\n', ' | '))
    async with p.expect_download():
        await p.click(doc)
    await p.wait_for_timeout(2500)
    ok('Scaricato 2 volte' in await p.locator(doc).inner_text(), nome + ': al secondo download «Scaricato 2 volte»')
    # immagine del gruppo: si inquadra prima di caricarla
    if tel: await p.click('#convTesta [data-a="info"]')
    else: await p.click('#convTesta [data-a="info"]')
    await p.wait_for_timeout(700)
    n0 = await p.evaluate("__mock.db.chat_messaggi.filter(m => m.conv_id === __mock.G1).length")
    await p.click('[data-a="foto-gruppo"]'); await p.wait_for_timeout(300)
    async with p.expect_file_chooser() as fc:
        await p.locator('button', has_text='Carica una foto').first.click()
    await (await fc.value).set_files(FOTO); await p.wait_for_timeout(900)
    ok(await p.locator('.ritaglio canvas').count() == 1, nome + ': si apre «Inquadra la foto»')
    cv = await p.locator('.ritaglio canvas').bounding_box()
    await p.fill('.ritaglio input[type=range]', '2'); await p.dispatch_event('.ritaglio input[type=range]', 'input'); await p.wait_for_timeout(150)
    await p.mouse.move(cv['x'] + 140, cv['y'] + 140); await p.mouse.down(); await p.mouse.move(cv['x'] + 200, cv['y'] + 170, steps=6); await p.mouse.up()
    await p.screenshot(path=OUT + '/c33-inquadra-%s.png' % nome)
    await p.click('.ritaglio [data-b="ok"]'); await p.wait_for_timeout(1500)
    foto = await p.evaluate("__mock.db.chat_conversazioni.find(c => c.id === __mock.G1).foto")
    blob = await p.evaluate("(async () => { const c = __mock.db.chat_conversazioni.find(c => c.id === __mock.G1); const b = __mock.storage.get(c.foto); if(!b) return null; const i = await createImageBitmap(b); return [i.width, i.height]; })()")
    ok(foto and blob == [640, 640], nome + ': la foto inquadrata è caricata, quadrata 640×640 (%s)' % (blob,))
    n1 = await p.evaluate("__mock.db.chat_messaggi.filter(m => m.conv_id === __mock.G1).length")
    ok(n1 == n0, nome + ': nessun messaggio nuovo nella chat')
    # cambia inquadratura della foto già caricata
    await p.click('[data-a="foto-gruppo"]'); await p.wait_for_timeout(300)
    ok(await p.locator('button', has_text='Cambia inquadratura').count() >= 1, nome + ': c\'è «Cambia inquadratura»')
    await p.locator('button', has_text='Cambia inquadratura').first.click(); await p.wait_for_timeout(900)
    ok(await p.locator('.ritaglio canvas').count() == 1, nome + ': «Cambia inquadratura» riapre la foto da inquadrare')
    await p.click('.ritaglio [data-b="no"]'); await p.wait_for_timeout(300)
    ok(await p.locator('.ritaglio').count() == 0, nome + ': Annulla chiude senza cambiare')
    e = [x for x in getattr(p, 'errori', []) if 'ERR_FAILED' not in x]
    ok(not e, nome + ': nessun errore (%s)' % e[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1366, 820, False)
        await giro(b, 390, 844, True)
        await b.close()
    print('\n'.join(e for e in errori if 'ERR_FAILED' not in e) or 'NESSUN ERRORE')
asyncio.run(main())
