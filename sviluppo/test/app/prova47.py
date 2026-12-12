# FOSS v103: in Home «Oggi e scadenze» è un blocco solo (calendario di oggi + scadenze lavoro per lavoro).
# - le subtask sono in ordine per la loro scadenza vera (giorno e ora della subtask, poi della task)
# - «Tutti i progetti» (di base): le scadenze di tutti, su tutti i lavori; «Le mie»: solo le mie
# - divise per lavoro; «Altre N» apre il resto; sul telefono lo stesso blocco
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova47.py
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
SRC = SRC.replace(G, G + " window.__p = {st: () => state, r: () => render(), iso: d => isoDi(d), oggi: () => OGGI};")

# due lavori aperti: nel secondo una subtask di un altro che scade oggi alle 20:00, nel primo una mia fra 5 giorni
PREP = """(() => { const st = __p.st(), o = __p.oggi(), io = st.utente;
  const aperti = st.progetti.filter(x => !x.completato && !(x.lock && x.lock.on) && x.subs.some(s => (s.items||[]).some(i => !i.done)));
  st.progetti.forEach(p => p.subs.forEach(s => { delete s.d; (s.items||[]).forEach(i => { delete i.d; delete i.ora; }); }));
  const d = n => { const x = new Date(o); x.setDate(x.getDate() + n); return __p.iso(x); };
  const prima = (p, cond) => { for(const s of p.subs) for(let k = 0; k < (s.items||[]).length; k++){ const i = s.items[k]; if(!i.done && cond(i, s)) return {s, i, k}; } return null; };
  const A = aperti[0], B = aperti[1];
  const altro = (B.team || []).find(u => u !== io) || 'u_altro';
  const b = prima(B, () => true); b.i.ass = altro; delete b.i.assAltri; b.i.d = d(0); b.i.ora = '20:00';
  const a = prima(A, () => true); a.i.ass = io; delete a.i.assAltri; a.i.d = d(5);
  const a2 = prima(A, (i) => i !== a.i); if(a2){ a2.i.ass = io; delete a2.i.assAltri; a2.i.d = d(-1); }
  st.schermo = 'spazi'; __p.r();
  return {A: A.id, B: B.id, bt: b.i.t, at: a.i.t, a2t: a2 ? a2.i.t : null, bsel: '.hm-t .box[data-pid="'+B.id+'"][data-sid="'+b.s.id+'"][data-i="'+b.k+'"]'};
})()"""

async def apri(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
    await p.evaluate("localStorage.removeItem('foss_hm_scad')")
    info = await p.evaluate(PREP); await p.wait_for_timeout(500)
    return ctx, p, info

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx, p, info = await apri(b, 1600, 1000)
        ok(await p.locator('#hmTre .hm-box').count() == 1, 'in Home oggi e scadenze sono un blocco solo')
        tit = await p.evaluate("[...document.querySelectorAll('.hm-box h3')].map(x => x.innerText)")
        ok('Task in scadenza' not in tit and 'Oggi e scadenze' in tit, 'niente più due riquadri separati (%s)' % tit)
        ok(await p.locator('.hm-scad .hm-scad-cal').count() == 1, 'dentro c\'è il calendario di oggi')
        g = await p.evaluate("[...document.querySelectorAll('.hm-pg')].map(x => [x.querySelector('.hm-pg-h b').innerText, [...x.querySelectorAll('.hm-t .tx b')].map(y => y.innerText), [...x.querySelectorAll('.hm-t .q')].map(y => y.innerText)])")
        nomi = await p.evaluate("[%r, %r].map(id => __p.st().progetti.find(x => x.id === id).nome)" % (info['A'], info['B']))
        print('   ', g)
        ok(len(g) >= 2 and {x[0] for x in g} >= set(nomi), 'le scadenze sono divise per lavoro, su tutti i lavori')
        gb = [x for x in g if x[0] == nomi[1]][0]
        ok(info['bt'] in gb[1], '«Tutti i progetti»: c\'è anche la subtask di un altro')
        ok(any(q == 'Oggi · 20:00' for q in gb[2]), 'si vede «Oggi · 20:00»')
        ga = [x for x in g if x[0] == nomi[0]][0]
        if info['a2t']:
            ok(ga[1].index(info['a2t']) < ga[1].index(info['at']) and ga[2][ga[1].index(info['a2t'])].startswith('In ritardo'), 'in ordine di scadenza vera: prima quella in ritardo')
        ok(await p.evaluate("document.querySelector('.hm-scad-n .o') && document.querySelector('.hm-scad-n .o').innerText") == '1 oggi', 'in alto: quante scadono oggi')
        await p.screenshot(path=OUT + '/p47-home.png', full_page=True)
        # le mie
        await p.click('[data-action="hm-scad-vista"][data-k="mie"]'); await p.wait_for_timeout(400)
        txt = await p.evaluate("document.querySelector('.hm-scad').innerText")
        ok(await p.locator(info['bsel']).count() == 0 and info['at'] in txt, '«Le mie»: solo le mie')
        await p.click('[data-action="hm-scad-vista"][data-k="tutti"]'); await p.wait_for_timeout(300)
        ok(await p.locator(info['bsel']).count() == 1, 'e si torna a tutti')
        # spunta dalla Home
        await p.click('.hm-pg .hm-t .box[data-action="check-mia"]'); await p.wait_for_timeout(400)
        ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
        await ctx.close()
        # telefono
        ctx, p, info = await apri(b, 390, 844, True)
        ok(await p.locator('.hm-scad.tel .hm-pg').count() >= 2, 'telefono: lo stesso blocco, diviso per lavoro')
        ok(await p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), 'telefono: niente scorrimento di lato')
        ok(not p.errs, 'telefono: nessun errore (%s)' % p.errs[:2])
        await ctx.close(); await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
