# FOSS.chat 2.9.19: la chat «Richieste dal sito» è di soli avvisi.
# Niente casella per scrivere (al suo posto una riga che lo spiega), niente nome/foto di chi scrive,
# niente «Rispondi» nel menu, l'email della richiesta si tocca. Le altre chat restano come prima.
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE, OUT, errori
from playwright.async_api import async_playwright
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
async def giro(b, w, h, tel):
    nome = 'telefono' if tel else 'computer'
    ctx, p = await pagina(b, w, h, mobile=tel, cfg={'chat': {'benvenuto': True}}, init='window.__AVVISI = true;' + ('' if tel else 'window.fossDesktop = {avviso: x => (window.__avvisi = window.__avvisi || []).push(x), attenzione(){}, silenzio(){}};'))
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    a1 = await p.evaluate('__mock.A1'); c1 = await p.evaluate('__mock.C1')
    riga = await p.evaluate("document.querySelector('.riga[data-id=\"%s\"]').innerText" % a1)
    ok('Nuova richiesta' in riga and 'Utente FOSS' not in riga, nome + ': nell\'elenco l\'anteprima senza «Utente FOSS:» (%r)' % riga[:80])
    await p.click('.riga[data-id="%s"]' % a1); await p.wait_for_timeout(900)
    ok(await p.evaluate("!!document.getElementById('soloAvvisi') && !document.getElementById('testoIn')"), nome + ': al posto della casella c\'è la riga «solo avvisi»')
    ok(await p.evaluate("!document.querySelector('#msgs .msg .autore') && !document.querySelector('#msgs .msg .av-g')"), nome + ': nessun nome o foto di chi scrive')
    ok(await p.evaluate("!!document.querySelector('#msgs a[href=\"mailto:prova@example.com\"]')"), nome + ': l\'email si tocca (mailto)')
    ok(await p.evaluate("!!document.querySelector('#msgs .bolla b')"), nome + ': il grassetto si vede')
    await p.screenshot(path=OUT + '/c28-avvisi-%s.png' % nome)
    if not tel:
        bx = await p.locator('#msgs .msg .bolla').last.bounding_box()
        await p.mouse.click(bx['x'] + 30, bx['y'] + 20, button='right'); await p.wait_for_timeout(350)
        voci = await p.evaluate("[...document.querySelectorAll('#fmVoci button')].map(x=>x.innerText.trim())")
        ok(len(voci) > 0 and 'Rispondi' not in voci and 'Inoltra' in voci, 'nel menu del messaggio niente «Rispondi» (%s)' % voci)
        await p.keyboard.press('Escape'); await p.wait_for_timeout(200)
        # 2.9.20: un file trascinato nella chat degli avvisi non apre l'invio
        await p.evaluate("""() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.png', {type: 'image/png'}));
          const z = document.getElementById('conv'); ['dragenter', 'dragover', 'drop'].forEach(t => z.dispatchEvent(new DragEvent(t, {bubbles: true, cancelable: true, dataTransfer: dt}))); }""")
        await p.wait_for_timeout(400)
        ok(await p.evaluate("!document.getElementById('anteprimaInvio') && !document.querySelector('#conv .trascina')"), 'un file trascinato negli avvisi non apre l\'invio')
        # 2.9.20: nel menu della chat niente «Crea un lavoro di FOSS»
        await p.click('[data-a="menu-conv"]'); await p.wait_for_timeout(300)
        voci = await p.evaluate("[...document.querySelectorAll('.menu button, #menu button, .menu-pop button')].map(x=>x.innerText.trim())")
        ok(len(voci) > 0 and not any('lavoro' in v.lower() for v in voci), 'nel menu della chat niente «Crea un lavoro» (%s)' % voci)
        await p.keyboard.press('Escape'); await p.mouse.click(5, 5); await p.wait_for_timeout(200)
        # 2.9.20: la risposta da un avviso del computer non parte
        r = await p.evaluate("window.__fossChatRispondi ? window.__fossChatRispondi(__mock.A1, null, 'ciao') : 'manca'")
        n = await p.evaluate("__mock.db.chat_messaggi.filter(m => m.conv_id === __mock.A1).length")
        ok(r is False and n == 1, 'dall\'avviso del computer non si risponde agli avvisi (%s, %s messaggi)' % (r, n))
    # un'altra chat: la casella torna
    if tel:
        await p.click('[data-a="chiudi-conv"]'); await p.wait_for_timeout(700)
    await p.click('.riga[data-id="%s"]' % c1); await p.wait_for_timeout(900)
    ok(await p.evaluate("!!document.getElementById('testoIn') && !document.getElementById('soloAvvisi')"), nome + ': nelle altre chat la casella c\'è')
    if not tel:
        # 2.9.20: inoltrando un messaggio, la chat degli avvisi non è tra le destinazioni
        bx = await p.locator('#msgs .msg .bolla').last.bounding_box()
        await p.mouse.click(bx['x'] + 30, bx['y'] + 15, button='right'); await p.wait_for_timeout(350)
        await p.click('#fmVoci button:has-text("Inoltra")'); await p.wait_for_timeout(400)
        dest = await p.evaluate("[...document.querySelectorAll('[data-sce] b')].map(x=>x.innerText)")
        ok(len(dest) > 0 and 'Richieste dal sito' not in dest, 'inoltra: gli avvisi non sono tra le destinazioni (%s)' % dest)
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1366, 820, False)
        await giro(b, 390, 844, True)
        await b.close()
    print('\n'.join(e for e in errori if 'ERR_FAILED' not in e) or 'NESSUN ERRORE')
asyncio.run(main())
