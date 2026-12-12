# FOSS v99: la pagina del lavoro ridisegnata.
# Schede (Attività, Timeline, File, Note, Budget, Team) che cambiano davvero il contenuto; riquadri con i numeri veri;
# task in tabella (Attività, Stato, Scadenza, Assegnata a, Priorità, Azioni) con stato, priorità e scadenza modificabili,
# casella della task, Espandi/Comprimi tutto, menu ⋯ con «Duplica»; colonna di destra (dettagli, team, file, note)
# solo sugli schermi larghi; sul telefono le righe diventano carte senza scorrimento di lato.
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova43.py
import asyncio, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8123/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot')
os.makedirs(OUT, exist_ok=True)
errori = []
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
G = "const appenaTolti = {};"
assert SRC.count(G) == 1
SRC = SRC.replace(G, G + " window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }, stato: s => statoTask(s)};")

async def apri(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
    pid = await p.evaluate("""(() => { const x = __p.st().progetti.find(x => !x.completato && !(x.lock && x.lock.on) && x.subs.filter(s => s.fase === x.fase).length >= 2); return x && x.id; })()""")
    await p.evaluate("__p.vai('progetto', %r)" % pid); await p.wait_for_timeout(900)
    return ctx, p, pid

def P(pid): return "__p.st().progetti.find(x => x.id === %r)" % pid

async def computer(b):
    ctx, p, pid = await apri(b, 1712, 1000)
    # --- schede
    tabs = await p.evaluate("[...document.querySelectorAll('.lav-tabs [data-action=\"tab-lavoro\"]')].map(x => x.innerText.trim())")
    ok(tabs[:4] == ['Attività', 'Timeline', 'File', 'Note'] and tabs[-1] == 'Team', 'ci sono le schede (%s)' % tabs)
    ok(await p.evaluate("document.querySelector('.lav-tabs [aria-selected=\"true\"]').innerText.trim()") == 'Attività', 'si apre su «Attività»')
    for k, titolo in [('timeline', 'Timeline'), ('file', 'File'), ('note', 'Note'), ('team', 'Team')] + ([('budget', 'Budget')] if 'Budget' in tabs else []):
        await p.click('.lav-tabs [data-k="%s"]' % k); await p.wait_for_timeout(300)
        h2 = await p.evaluate("(document.querySelector('.lav-pane h2') || {}).innerText")
        ok(h2 == titolo and await p.locator('.tt-card').count() == 0, 'la scheda «%s» mostra il suo contenuto' % titolo)
    await p.click('.lav-tabs [data-k="attivita"]'); await p.wait_for_timeout(300)
    ok(await p.locator('.tt-card').count() == 1, 'tornando su «Attività» si rivede la tabella')
    # --- riquadri con i numeri veri
    kpi = await p.evaluate("Object.fromEntries([...document.querySelectorAll('.kpi-r .kpi')].map(k => [k.querySelector('.kpi-et').innerText.trim(), k.querySelector('b').innerText.trim()]))")
    vero = await p.evaluate("""(() => { const x = %s, voci = x.subs.flatMap(s => s.items), f = voci.filter(i => i.done).length;
      const c = k => x.subs.filter(s => __p.stato(s) === k).length;
      return {'Avanzamento': (voci.length ? Math.round(f / voci.length * 100) : 0) + '%%', 'Task totali': String(x.subs.length), 'Subtask': String(voci.length),
              'Da fare': String(c('da')), 'In corso': String(c('corso')), 'Completate': String(c('fatta'))}; })()""" % P(pid))
    ok(kpi == vero, 'i riquadri dicono i numeri veri del lavoro (%s)' % kpi)
    # --- colonne
    cols = await p.evaluate("[...document.querySelectorAll('.tt-cols span')].map(x => x.textContent.trim())")
    ok(cols == ['Attività', 'Stato', 'Scadenza', 'Assegnata a', 'Priorità', 'Azioni'], 'le colonne sono nell\'ordine giusto, senza avanzamento (%s)' % cols)
    # allineamento: le celle della prima riga stanno sotto le intestazioni
    al = await p.evaluate("""(() => { const h = [...document.querySelectorAll('.tt-cols span')].map(x => x.getBoundingClientRect().left);
      const r = document.querySelector('.sub.tt > .sub-h'); const c = ['.tt-st', '.tt-sc', '.tt-chi', '.tt-pr'].map(k => r.querySelector(k).getBoundingClientRect().left);
      return c.map((v, i) => Math.round(Math.abs(v - h[i + 1]))); })()""")
    ok(max(al) <= 2, 'le celle sono allineate alle intestazioni (%s)' % al)
    sid = await p.evaluate("document.querySelector('.sub.tt').id.slice(4)")
    S = P(pid) + ".subs.find(s => s.id === %r)" % sid
    # --- stato
    await p.click('#sub_%s .st-b' % sid); await p.wait_for_timeout(300)
    await p.click('.ctx [data-action="stato-task-set"][data-k="fatta"]'); await p.wait_for_timeout(400)
    r = await p.evaluate("(() => { const s = %s; return [__p.stato(s), s.items.every(i => i.done), document.querySelector('#sub_%s .st-b').innerText]; })()" % (S, sid))
    ok(r[0] == 'fatta' and r[1] and r[2] == 'Completata', 'lo stato si cambia: «Completata» chiude tutte le subtask (%s)' % r)
    await p.click('#sub_%s .st-b' % sid); await p.wait_for_timeout(300)
    await p.click('.ctx [data-action="stato-task-set"][data-k="corso"]'); await p.wait_for_timeout(400)
    ok(await p.evaluate("__p.stato(%s)" % S) == 'corso', 'e torna «In corso»')
    # --- casella della task
    await p.click('#sub_%s .tt-box' % sid); await p.wait_for_timeout(400)
    ok(await p.evaluate("__p.stato(%s)" % S) == 'fatta', 'la casella completa la task')
    await p.click('#sub_%s .tt-box' % sid); await p.wait_for_timeout(400)
    ok(await p.evaluate("__p.stato(%s) !== 'fatta'" % S), 'e la riapre')
    # --- priorità
    await p.click('#sub_%s .prio-b' % sid, force=True); await p.wait_for_timeout(300)
    await p.click('.ctx [data-action="prio-task-set"][data-k="alta"]'); await p.wait_for_timeout(400)
    r = await p.evaluate("[%s.prio, document.querySelector('#sub_%s .prio-b').innerText]" % (S, sid))
    ok(r[0] == 'alta' and r[1] == 'Alta', 'la priorità si cambia (%s)' % r)
    # --- scadenza con ora
    await p.click('#sub_%s .sc-b' % sid, force=True); await p.wait_for_timeout(300)
    ok(await p.locator('#dtk_d[type=date]').count() == 1 and await p.locator('#dtk_o[type=time]').count() == 1, 'la scadenza si apre con giorno e ora')
    await p.fill('#dtk_d', '2027-05-20'); await p.fill('#dtk_o', '15:30'); await p.click('[data-action="data-task-ok"]'); await p.wait_for_timeout(400)
    r = await p.evaluate("[%s.d, %s.ora, document.querySelector('#sub_%s .sc-b').innerText]" % (S, S, sid))
    ok(r[0] == '2027-05-20' and r[1] == '15:30' and '15:30' in r[2], 'la scadenza è salvata e si vede con l\'ora (%s)' % r)
    # --- espandi / comprimi tutto
    await p.click('[data-action="espandi-tutto"]'); await p.wait_for_timeout(400)
    a1 = await p.evaluate("(() => { const x = %s; return x.subs.filter(s => s.fase === x.fase).map(s => !!s.aperto); })()" % P(pid))
    await p.click('[data-action="espandi-tutto"]'); await p.wait_for_timeout(400)
    a2 = await p.evaluate("(() => { const x = %s; return x.subs.filter(s => s.fase === x.fase).map(s => !!s.aperto); })()" % P(pid))
    ok(len(set(a1)) == 1 and len(set(a2)) == 1 and a1[0] != a2[0], 'Espandi tutto / Comprimi tutto aprono e chiudono tutte le task (%s → %s)' % (a1, a2))
    if not a2[0]:
        await p.click('[data-action="espandi-tutto"]'); await p.wait_for_timeout(400)
    ok(await p.locator('#sub_%s .chk.tt-sub' % sid).count() > 0, 'le subtask stanno dentro la loro task')
    # --- menu ⋯ e duplica
    n0 = await p.evaluate("%s.subs.length" % P(pid))
    await p.click('#sub_%s .tt-menu' % sid); await p.wait_for_timeout(300)
    voci = await p.evaluate("[...document.querySelectorAll('.ctx button')].map(x => x.innerText.trim())")
    ok(any('Duplica' in v for v in voci), 'il menu ⋯ della task si apre (%s)' % voci[:6])
    await p.click('.ctx [data-action="duplica-task"]'); await p.wait_for_timeout(400)
    r = await p.evaluate("(() => { const x = %s; const i = x.subs.findIndex(s => s.id === %r); return [x.subs.length, x.subs[i + 1].titolo]; })()" % (P(pid), sid))
    ok(r[0] == n0 + 1 and r[1].endswith('(copia)'), 'la task si duplica subito sotto (%s)' % r)
    # --- barra delle fasi con il numero di task
    fb = await p.evaluate("[...document.querySelectorAll('.step .st')].map(x => x.textContent).join(' | ')")
    ok(' task' in fb, 'la barra delle fasi dice quante task ha ogni fase (%s)' % fb)
    # --- colonna di destra
    r = await p.evaluate("""(() => { const a = document.querySelector('.info-r'); if(!a) return null; const b = a.getBoundingClientRect();
      return [Math.round(b.width), [...a.querySelectorAll('.li-t b')].map(x => x.firstChild.textContent.trim())]; })()""")
    ok(r and r[0] >= 260 and r[1] == ['Dettagli progetto', 'Team', 'File recenti', 'Note'], 'a destra: dettagli, team, file recenti, note (%s)' % (r,))
    ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'niente scorrimento di lato')
    await p.screenshot(path=OUT + '/p43-1712.png')
    ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
    await ctx.close()
    # --- 1280: niente colonna di destra, tabella intera
    ctx, p, pid = await apri(b, 1280, 800)
    r = await p.evaluate("(() => { const a = document.querySelector('.info-r'); return a ? a.getBoundingClientRect().width : 0; })()")
    ok(r == 0, 'a 1280 la colonna di destra non c\'è (lascia spazio alla tabella)')
    r = await p.evaluate("[...document.querySelectorAll('.sub.tt > .sub-h')].every(h => h.scrollWidth <= h.clientWidth + 1)")
    ok(r, 'a 1280 le righe delle task entrano senza tagli')
    ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'a 1280 niente scorrimento di lato')
    ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
    await ctx.close()

async def telefono(b):
    ctx, p, pid = await apri(b, 390, 844, True)
    ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), 'telefono: niente scorrimento di lato')
    ok(await p.evaluate("(() => { const a = document.querySelector('.info-r'); return !a || a.getBoundingClientRect().width === 0; })()"), 'telefono: la colonna di destra non c\'è')
    ok(await p.evaluate("getComputedStyle(document.querySelector('.tt-cols')).display") == 'none', 'telefono: niente intestazioni di colonna (righe come carte)')
    r = await p.evaluate("""(() => { const h = document.querySelector('.sub.tt > .sub-h'), b = h.getBoundingClientRect();
      const st = h.querySelector('.st-b').getBoundingClientRect(), nm = h.querySelector('.tt-nome').getBoundingClientRect();
      return [Math.round(b.width), st.top >= nm.bottom - 1, h.querySelector('.tt-menu').getBoundingClientRect().right <= b.right + 1]; })()""")
    ok(r[1] and r[2], 'telefono: nella carta il nome sta sopra, stato e scadenza sotto, il menu ⋯ dentro (%s)' % r)
    tabs = await p.evaluate("getComputedStyle(document.querySelector('.lav-tabs')).position")
    ok(tabs == 'sticky', 'telefono: le schede restano in alto scorrendo')
    sid = await p.evaluate("document.querySelector('.sub.tt').id.slice(4)")
    b2 = await p.locator('#sub_%s .tt-menu' % sid).bounding_box()
    await p.touchscreen.tap(b2['x'] + b2['width'] / 2, b2['y'] + b2['height'] / 2); await p.wait_for_timeout(400)
    voci = await p.evaluate("[...document.querySelectorAll('.ctx button')].map(x => x.innerText.trim())")
    ok(any('priorità' in v.lower() for v in voci) and any('scadenza' in v.lower() for v in voci), 'telefono: dal menu ⋯ si cambiano priorità e scadenza (%s)' % voci[:8])
    await p.screenshot(path=OUT + '/p43-telefono.png')
    ok(not p.errs, 'telefono: nessun errore (%s)' % p.errs[:2])
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await computer(b)
        await telefono(b)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
