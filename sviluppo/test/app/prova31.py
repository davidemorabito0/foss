# FOSS v85: compensi ai collaboratori. In una spesa si sceglie «Pagata a»; nel Profilo chi paga vede
# «Pagato ai collaboratori», chi è stato pagato vede «Guadagnato lavorando insieme», con i periodi
# 30 giorni, 3 mesi, 6 mesi, 1 anno, 2 anni, 4 anni.
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova31.py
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
assert SRC.count(G) == 1
SRC = SRC.replace(G, G + """ window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, conti: pid => modaleConti(pid),
  persone: () => personeOrg().map(u => u.id), compensi: r => { compensi = r; compensiT = Date.now(); render(); }};""")
async def aperta(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p
async def scegli(p, sel, uid):
    # v98: «Pagata a» / «Fatturato da» sono caselle con suggerimenti: scrivo l'inizio del nome e tocco la persona
    nome = await p.evaluate("__p.st().utenti.find(u => u.id === %r).nome" % uid)
    await p.fill(sel, nome[:4]); await p.wait_for_timeout(150)
    await p.locator(sel + '_l li', has_text=nome).first.click(); await p.wait_for_timeout(100)
async def giro(b, w, h, mob):
    nome = 'telefono' if mob else 'computer'
    ctx, p = await aperta(b, w, h, mob)
    pid = await p.evaluate("__p.st().progetti[0].id")
    pers = await p.evaluate("__p.persone()")
    ok(len(pers) > 0, nome + ': ci sono collaboratori da scegliere (%d)' % len(pers))
    await p.evaluate("__p.vai('progetto', %r); __p.conti(%r)" % (pid, pid)); await p.wait_for_timeout(600)
    ok(await p.locator('#ct_spese_a').count() == 1, nome + ': nella spesa c\'è «Pagata a»')
    await p.fill('#ct_spese_i', '650'); await p.fill('#ct_spese_n', 'Montaggio')
    await scegli(p, '#ct_spese_a', pers[0])
    await p.click('[data-action="conti-add"][data-k="spese"]'); await p.wait_for_timeout(500)
    sp = await p.evaluate("(__p.st().conti[%r].spese || []).slice(-1)[0]" % pid)
    ok(sp and sp.get('a') == pers[0] and sp.get('importo') == 650, nome + ': la spesa ricorda chi è stato pagato')
    ok(await p.locator('.sl-riga .sl-nt em').count() >= 1, nome + ': nell\'elenco delle spese si vede il nome')
    # una spesa senza nessuno: niente «a»
    await p.fill('#ct_spese_i', '40'); await p.click('[data-action="conti-add"][data-k="spese"]'); await p.wait_for_timeout(400)
    sp2 = await p.evaluate("(__p.st().conti[%r].spese || []).slice(-1)[0]" % pid)
    ok(sp2 and 'a' not in sp2, nome + ': una spesa normale resta senza collaboratore')
    # correggo la spesa da 40 senza cancellarla: 45, pagata a qualcuno
    n0 = await p.evaluate("(__p.st().conti[%r].spese || []).length" % pid)
    await p.locator('[data-action="conti-mod"][data-k="spese"][data-id="%s"]' % sp2['id']).click(); await p.wait_for_timeout(300)
    ok(await p.locator('.sl-mod').count() == 1, nome + ': «Modifica» apre la spesa da correggere')
    await p.screenshot(path=OUT + '/p31-modifica-%s.png' % nome)
    await p.fill('#ct_mod_i', '45'); await p.fill('#ct_mod_n', 'Assistente'); await scegli(p, '#ct_mod_a', pers[1])
    await p.click('[data-action="conti-mod-ok"]'); await p.wait_for_timeout(400)
    m = await p.evaluate("(__p.st().conti[%r].spese || []).find(x => x.id === %r)" % (pid, sp2['id']))
    n1 = await p.evaluate("(__p.st().conti[%r].spese || []).length" % pid)
    ok(m and m['importo'] == 45 and m['nota'] == 'Assistente' and m.get('a') == pers[1] and n1 == n0, nome + ': la spesa è corretta, non duplicata (%s)' % m)
    # un incasso: lo aggiungo e lo correggo
    await p.fill('#ct_incassi_i', '1000'); await p.click('[data-action="conti-add"][data-k="incassi"]'); await p.wait_for_timeout(400)
    inc = await p.evaluate("(__p.st().conti[%r].incassi || []).slice(-1)[0]" % pid)
    await p.locator('[data-action="conti-mod"][data-k="incassi"][data-id="%s"]' % inc['id']).click(); await p.wait_for_timeout(300)
    ok(await p.locator('#ct_mod_a').count() == 0, nome + ': negli incassi niente «Pagata a»')
    await p.fill('#ct_mod_i', '1200'); await p.click('[data-action="conti-mod-ok"]'); await p.wait_for_timeout(400)
    inc2 = await p.evaluate("(__p.st().conti[%r].incassi || []).find(x => x.id === %r)" % (pid, inc['id']))
    ok(inc2 and inc2['importo'] == 1200, nome + ': anche l\'incasso si corregge')
    # v87: lavoro fatturato dal collaboratore al cliente: non tocca i miei soldi
    top0 = await p.locator('.conti-m .sl-kpi').inner_text()
    ok(await p.locator('#ct_dirette_i').count() == 1, nome + ': c\'è «Fatturato dai collaboratori al cliente»')
    await p.fill('#ct_dirette_i', '800'); await p.click('[data-action="conti-add"][data-k="dirette"]'); await p.wait_for_timeout(400)
    n = await p.evaluate("(__p.st().conti[%r].dirette || []).length" % pid)
    ok(n == 0, nome + ': senza scegliere il collaboratore non si aggiunge')
    await p.fill('#ct_dirette_i', '800'); await p.fill('#ct_dirette_n', 'Drone'); await scegli(p, '#ct_dirette_a', pers[0])
    await p.click('[data-action="conti-add"][data-k="dirette"]'); await p.wait_for_timeout(400)
    d = await p.evaluate("(__p.st().conti[%r].dirette || []).slice(-1)[0]" % pid)
    ok(d and d.get('a') == pers[0] and d['importo'] == 800, nome + ': la fattura del collaboratore è salvata a parte')
    top1 = await p.locator('.conti-m .sl-kpi').inner_text()
    ok(top0 == top1, nome + ': incassato, da incassare e margine non cambiano')
    await p.locator('[data-action="conti-mod"][data-k="dirette"]').first.click(); await p.wait_for_timeout(300)
    ok(await p.locator('.sl-mod #ct_mod_a').count() == 1, nome + ': si corregge anche questa, con «Fatturato da»')
    await p.fill('#ct_mod_i', '850'); await p.click('[data-action="conti-mod-ok"]'); await p.wait_for_timeout(400)
    d2 = await p.evaluate("(__p.st().conti[%r].dirette || []).slice(-1)[0]" % pid)
    ok(d2 and d2['importo'] == 850, nome + ': corretta a 850')
    await p.screenshot(path=OUT + '/p31-dirette-%s.png' % nome)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
    await p.evaluate("__p.vai('profilo')"); await p.wait_for_timeout(800)
    t = await p.locator('#cartaPagati').inner_text() if await p.locator('#cartaPagati').count() else ''
    ok('695' in t, nome + ': nel Profilo «Pagato ai collaboratori» con il totale (%r)' % t[:120].replace('\n', ' | '))
    ok('Fatturato da loro al cliente' in t and '850' in t, nome + ': nel Profilo, a parte, quanto hanno fatturato loro')
    for k, n in [('30g', 30), ('3m', 13), ('1a', 12)]:
        await p.click('#cartaPagati [data-action="periodo-pag"][data-k="%s"]' % k); await p.wait_for_timeout(250)
        c = await p.locator('#cartaPagati .comp-gr .col').count()
        ok(abs(c - n) <= 1 and '695' in await p.locator('#cartaPagati .comp-tot').inner_text(), nome + ': periodo %s: %d colonne, totale giusto' % (k, c))
    # «Guadagnato lavorando insieme» (come lo restituirebbe miei_compensi)
    ok(await p.locator('#cartaGuad.card').count() == 0, nome + ': senza compensi la carta «Guadagnato» non c\'è')
    await p.evaluate("""(() => { const o = new Date(), iso = d => d.toISOString().slice(0,10), g = n => { const d = new Date(o); d.setDate(d.getDate()-n); return iso(d); };
      __p.compensi([{d: g(3), importo: 650, lavoro: 'Aftermovie', da: 'Davide'}, {d: g(70), importo: 300, lavoro: 'Spot Q4', da: 'Davide'}, {d: g(500), importo: 1000, lavoro: 'Serie', da: 'Davide'}]); })()""")
    await p.wait_for_timeout(600)
    ok(await p.locator('#cartaGuad.card').count() == 1, nome + ': con i compensi compare «Guadagnato lavorando insieme»')
    tot = {}
    for k in ['30g', '3m', '1a', '2a', '4a']:
        await p.click('#cartaGuad [data-action="periodo-guad"][data-k="%s"]' % k); await p.wait_for_timeout(250)
        tot[k] = await p.locator('#cartaGuad .comp-tot b').inner_text()
    ok(tot['30g'].endswith('650') and tot['3m'].endswith('950') and tot['1a'].endswith('950') and tot['2a'].endswith('1.950') and tot['4a'].endswith('1.950'),
       nome + ': i totali seguono il periodo (%s)' % tot)
    await p.click('#cartaGuad [data-action="periodo-guad"][data-k="1a"]'); await p.wait_for_timeout(250)
    await p.locator('#cartaGuad').scroll_into_view_if_needed()
    await p.locator('#cartaGuad').screenshot(path=OUT + '/p31-guadagni-%s.png' % nome)
    await p.locator('#cartaPagati').scroll_into_view_if_needed()
    await p.locator('#cartaPagati').screenshot(path=OUT + '/p31-pagati-%s.png' % nome)
    sw = await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    ok(sw, nome + ': la pagina non scorre di lato')
    ok(not p.errs, nome + ': nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1440, 900, False)
        await giro(b, 390, 844, True)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
