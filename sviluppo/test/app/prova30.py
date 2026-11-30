# FOSS.chat 2.9.22: «LAVORO FINITO». Chi amministra il gruppo chiude la chat: etichetta verde accanto al nome,
# al posto della casella una riga che lo dice (con «Riapri»), niente «Rispondi»; poi la si lascia tra le chat
# o la si sposta nei «Lavori completati». Si può riaprire.
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE, OUT, errori
from playwright.async_api import async_playwright
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
async def tasto(p, testo):
    await p.locator('.foglio-f button', has_text=testo).click(); await p.wait_for_timeout(600)
async def voce_menu(p, testo):
    await p.click('[data-a="menu-conv"]'); await p.wait_for_timeout(300)
    await p.locator('#menu button, .menu button, .menu-pop button', has_text=testo).first.click(); await p.wait_for_timeout(400)
async def giro(b, w, h, tel):
    nome = 'telefono' if tel else 'computer'
    ctx, p = await pagina(b, w, h, mobile=tel, cfg={'chat': {'benvenuto': True}})
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    g1 = await p.evaluate('__mock.G1'); c1 = await p.evaluate('__mock.C1')
    await p.click('.riga[data-id="%s"]' % g1); await p.wait_for_timeout(800)
    await voce_menu(p, 'Lavoro finito')
    await tasto(p, 'Lavoro finito')
    ok(await p.locator('.foglio-t', has_text='Dove la tengo').count() == 1, nome + ': dopo la chiusura chiede dove tenerla')
    await tasto(p, 'Lasciala tra le chat')
    ok(await p.evaluate("!!document.querySelector('#soloAvvisi.finito') && !document.getElementById('testoIn')"), nome + ': al posto della casella c\'è «Lavoro finito»')
    bt = await p.evaluate("(() => { const e = [...document.querySelectorAll('#convTesta .lav-finito')].find(x => x.getBoundingClientRect().width > 0), t = document.querySelector('#convTesta .tt'); if(!e) return null; const a = e.getBoundingClientRect(), b = t.getBoundingClientRect(); return [a.width, a.right <= b.right + 1]; })()")
    ok(bt and bt[0] > 40 and bt[1], nome + ': etichetta verde accanto al nome, in alto, intera (%s)' % (bt,))
    ok(await p.evaluate("[...document.querySelectorAll('#msgs .msg, #msgs .sistema, #msgs div')].some(x => /segnato il lavoro come finito/.test(x.innerText))"), nome + ': nella chat il messaggio «ha segnato il lavoro come finito»')
    await p.screenshot(path=OUT + '/c30-finito-%s.png' % nome)
    if tel:
        await p.click('[data-a="chiudi-conv"]'); await p.wait_for_timeout(700)
    ok(await p.locator('.riga[data-id="%s"] .lav-finito' % g1).count() == 1, nome + ': etichetta verde anche nell\'elenco')
    if tel:
        await p.click('.riga[data-id="%s"]' % g1); await p.wait_for_timeout(800)
    # riapro dalla riga in basso
    await p.click('[data-a="riapri-lavoro"]'); await p.wait_for_timeout(300)
    await tasto(p, 'Riapri')
    ok(await p.evaluate("!!document.getElementById('testoIn') && !document.querySelector('#soloAvvisi')") and await p.evaluate("![...document.querySelectorAll('#convTesta .lav-finito')].some(x => x.getBoundingClientRect().width > 0)"),
       nome + ': riaperta, la casella torna e l\'etichetta sparisce')
    # di nuovo finito, e la sposto nei lavori completati
    await voce_menu(p, 'Lavoro finito'); await tasto(p, 'Lavoro finito'); await tasto(p, 'Sposta nei lavori completati')
    await p.wait_for_timeout(500)
    if tel and await p.locator('[data-a="chiudi-conv"]').is_visible():
        await p.click('[data-a="chiudi-conv"]'); await p.wait_for_timeout(700)
    ok(await p.locator('.riga[data-id="%s"]' % g1).count() == 0 and await p.locator('[data-a="vista-completati"]').count() == 1,
       nome + ': spostata, nell\'elenco c\'è «Lavori completati» al suo posto')
    await p.screenshot(path=OUT + '/c30-elenco-%s.png' % nome)
    await p.click('[data-a="vista-completati"]'); await p.wait_for_timeout(500)
    ok(await p.locator('.riga[data-id="%s"]' % g1).count() == 1, nome + ': dentro «Lavori completati» c\'è la chat')
    await p.click('.archivio-riga[data-a="vista-chat"]'); await p.wait_for_timeout(400)
    # una chat privata: niente «Lavoro finito» nel menu
    await p.click('.riga[data-id="%s"]' % c1); await p.wait_for_timeout(700)
    await p.click('[data-a="menu-conv"]'); await p.wait_for_timeout(300)
    voci = await p.evaluate("[...document.querySelectorAll('#menu button, .menu button, .menu-pop button')].map(x => x.innerText.trim())")
    ok(len(voci) > 0 and not any('finito' in v.lower() for v in voci), nome + ': nelle chat private non c\'è «Lavoro finito»')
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
