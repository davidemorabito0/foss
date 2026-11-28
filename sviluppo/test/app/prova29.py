# FOSS.chat 2.9.21 e FOSS v83: i due «difetti nascosti».
# 1) «in linea» e «sta scrivendo» su canali privati: il «sta scrivendo» parte chiedendolo al database
#    (chat_scrivo), arriva sul mio canale personale e si vede nella chat giusta; mai dagli avvisi.
# 2) un lavoro appena messo nel cestino non ricompare se arriva in ritardo un aggiornamento dal server.
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova29.py
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prova1 import pagina, BASE, OUT, errori
from playwright.async_api import async_playwright
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
def ok(cond, cosa):
    print(('  ok  ' if cond else '  XX  ') + cosa)
    if not cond: errori.append('PROVA FALLITA: ' + cosa)

async def chat(b):
    ctx, p = await pagina(b, 1366, 820, cfg={'chat': {'benvenuto': True}}, init='window.__AVVISI = true;')
    await p.goto(BASE + 'chat.html'); await p.wait_for_timeout(1300)
    can = await p.evaluate('__mock.canali()')
    io = await p.evaluate('__mock.D')
    nomi = {c['nome']: c for c in can}
    ok('fosschat-presenza' in nomi and nomi['fosschat-presenza']['privato'], 'la presenza è su un canale privato (%s)' % [c['nome'] for c in can])
    ok(('fosschat-scrive:' + io) in nomi and nomi['fosschat-scrive:' + io]['privato'], '«sta scrivendo»: ascolto solo il mio canale privato')
    ok('fosschat-online' not in nomi and 'fosschat-scrive' not in nomi, 'i vecchi canali pubblici non ci sono più')
    c1 = await p.evaluate('__mock.C1'); a1 = await p.evaluate('__mock.A1'); mo = await p.evaluate('__mock.MO')
    await p.click('.riga[data-id="%s"]' % c1); await p.wait_for_timeout(800)
    await p.evaluate('window.__rpcArgs = []')
    await p.fill('#testoIn', 'ciao'); await p.dispatch_event('#testoIn', 'input'); await p.wait_for_timeout(300)
    args = await p.evaluate("(window.__rpcArgs||[]).filter(x => x[0] === 'chat_scrivo')")
    ok(len(args) == 1 and args[0][1]['p_conv'] == c1 and args[0][1]['p_cosa'] == 'scrive', 'scrivendo lo dico al database, per questa chat (%s)' % args)
    # arriva «sta scrivendo» da un altro, nella chat aperta
    await p.evaluate("__mock.scrive(%r, %r)" % (c1, mo)); await p.wait_for_timeout(300)
    testa = await p.evaluate("(document.querySelector('#conv .testa, #conv header, .conv-testa') || document.body).innerText")
    ok('sta scrivendo' in testa, 'chi scrive nella chat aperta si vede (%r)' % testa[:80])
    # negli avvisi niente «sto scrivendo»
    await p.fill('#testoIn', ''); await p.click('.riga[data-id="%s"]' % a1); await p.wait_for_timeout(700)
    await p.evaluate("window.__rpcArgs = []")
    await p.wait_for_timeout(2700)
    n = await p.evaluate("(window.__rpcArgs||[]).filter(x => x[0] === 'chat_scrivo').length")
    ok(n == 0, 'negli avvisi non parte nessun «sta scrivendo»')
    ok(not [e for e in p.errori if 'ERR_FAILED' not in e] if hasattr(p, 'errori') else True, 'nessun errore nella pagina')
    await ctx.close()

async def cestino(b):
    ctx = await b.new_context(viewport={'width': 1366, 'height': 820}, service_workers='block')
    p = await ctx.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    # solo per la prova: un'apertura sull'interno di FOSS
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
    gancio = "const appenaTolti = {};"
    assert src.count(gancio) == 1
    src = src.replace(gancio, gancio + " window.__prova = {state: () => state, mieOrg: () => mieOrg, ombraNucleo: () => ombraNucleo, rimuoviNelCestino, inCoda, appenaTolto, finto(f){ caricaLavoro = f; }};")
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=src)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
    r = await p.evaluate("""async () => {
      const P = window.__prova, state = P.state(), inCoda = P.inCoda, appenaTolto = P.appenaTolto;
      const p = state.progetti[0]; if(!p) return 'nessun lavoro';
      const pid = p.id, chiamati = [];
      P.finto(id => chiamati.push(id));
      P.mieOrg().add('o1'); P.ombraNucleo()[pid] = {};          // come se il server non l'avesse ancora cancellato
      await P.rimuoviNelCestino([p], 'prova', 'prova', 'prova');
      const via = !state.progetti.some(x => x.id === pid);
      inCoda('pr', {eventType: 'UPDATE', new: {org_id: 'o1', id: pid, dati: {_formato: '2'}}, old: {}});
      inCoda('el', {eventType: 'INSERT', new: {org_id: 'o1', id: 'e1', progetto_id: pid}, old: {}});
      inCoda('pr', {eventType: 'UPDATE', new: {org_id: 'o1', id: 'lavoro-nuovo', dati: {_formato: '2'}}, old: {}});
      await new Promise(r => setTimeout(r, 1300));
      const tornato = state.progetti.some(x => x.id === pid);
      const bloccato = appenaTolto(pid);
      state.progetti.push(p);                           // ripristino
      const dopo = appenaTolto(pid);
      return {via, tornato, chiamati, bloccato, dopo};
    }""")
    print('   ', r)
    ok(isinstance(r, dict) and r['via'], 'il lavoro va nel cestino')
    ok(isinstance(r, dict) and not r['tornato'] and 'lavoro-nuovo' in r['chiamati'] and len(r['chiamati']) == 1,
       'gli aggiornamenti in ritardo non lo riportano indietro (gli altri lavori sì)')
    ok(isinstance(r, dict) and r['bloccato'] and not r['dopo'], 'dopo il ripristino torna normale')
    ok(not errs, 'nessun errore nella pagina (%s)' % errs[:2])
    await ctx.close()

async def aperta(b, w, h, mob=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'index.html'), encoding='utf-8').read()
    g = "const appenaTolti = {};"
    src = src.replace(g, g + " window.__vai = (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); }; window.__st = () => state; window.__cloud = v => { cloudAttivo = () => v; };")
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=src)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p

async def pulizia(b):
    # computer
    ctx, p = await aperta(b, 1440, 900)
    ok(await p.locator('.hm-chat .nuovo').count() == 0, 'niente più «NUOVO» accanto a FOSS.chat')
    await p.evaluate("__vai('profilo')"); await p.wait_for_timeout(800)
    lw = await p.evaluate("Math.min(...[...document.querySelectorAll('.pf-tile')].map(x => x.getBoundingClientRect().width))")
    ok(lw > 220, 'Profilo: i riquadri (anche quelli della chat) non sono schiacciati (%d px)' % lw)
    await p.evaluate("__vai('home')"); await p.wait_for_timeout(800)
    r = await p.evaluate("""(() => { const w = document.querySelector('.kb-wrap'), m = document.querySelector('.sp2-main').getBoundingClientRect();
      const cols = [...document.querySelectorAll('.kb-col')].map(c => c.getBoundingClientRect());
      const tabs = [...document.querySelectorAll('.sp2-tab')].map(t => Math.round(t.getBoundingClientRect().top));
      const tag = [...document.querySelectorAll('.tk-f')].some(f => f.scrollWidth > f.clientWidth + 1);
      return {fuori: cols.some(c => c.right > m.right + 1), righe: new Set(tabs).size, tag, sw: w.scrollWidth, cw: w.clientWidth}; })()""")
    ok(not r['fuori'] and r['sw'] <= r['cw'] + 1, 'spazio con la scheda aperta: le colonne entrano tutte (%s)' % r)
    ok(r['righe'] == 1, 'le viste (Bacheca, Lista, …, Note) stanno su una riga')
    ok(not r['tag'], 'nelle carte dei progetti niente tagliato in fondo')
    # immagini e file dello spazio
    sid = await p.evaluate("__st().spazioId")
    ok(await p.locator('.sp2-info >> text=Immagini e file').count() == 0, 'senza database e senza file la carta «Immagini e file» non c\'è')
    await p.evaluate("(() => { __cloud(true); const sp = __st().spazi.find(x => x.id === __st().spazioId); sp.allegati = [{path:'o/spazi/'+sp.id+'/a-moodboard.pdf', nome:'moodboard.pdf', size:204800, tipo:'application/pdf', u:__st().utente}]; __vai('home'); })()")
    await p.wait_for_timeout(700)
    ok(await p.locator('.sp2-info >> text=Immagini e file').count() == 1 and await p.locator('.sp2-info >> text=moodboard.pdf').count() == 1, 'la scheda dello spazio mostra i suoi file')
    ok(await p.locator('.sp2-info label[for^="sps_file_"]').count() == 1, 'c\'è «Aggiungi immagini o file»')
    await p.locator('.sp2-info [data-action="sps-all-togli"]').scroll_into_view_if_needed(); await p.wait_for_timeout(400)   # un menu si chiude se la pagina scorre
    await p.click('.sp2-info [data-action="sps-all-togli"]'); await p.wait_for_timeout(300)
    await p.click('[data-action="sps-all-togli-ok"]'); await p.wait_for_timeout(500)
    n = await p.evaluate("(__st().spazi.find(x => x.id === __st().spazioId).allegati || []).length")
    ok(n == 0, 'il file si toglie (dopo la conferma)')
    ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
    await ctx.close()
    # telefono
    ctx, p = await aperta(b, 390, 844, True)
    ok(await p.locator('.ht-stats').count() == 0, 'telefono: niente quattro numeri in Home')
    t = await p.evaluate("(() => { const h = document.querySelector('.ht-ciao'); return h ? [h.scrollWidth, h.clientWidth, h.innerText] : null; })()")
    ok(t and t[0] <= t[1] + 1 and ', ' in t[2], 'telefono: il saluto si legge intero (%s)' % (t,))
    pid = await p.evaluate("__st().progetti[0].id")
    await p.evaluate("__vai('progetto', %r)" % pid); await p.wait_for_timeout(900)
    w = await p.evaluate("Math.max(0, ...[...document.querySelectorAll('.step.chat-step')].map(x => x.getBoundingClientRect().width))")
    ok(30 < w < 60, 'telefono: il tasto della scheda nella barra in basso è piccolo come quello della chat (%d px)' % w)
    ok(not p.errs, 'nessun errore (%s)' % p.errs[:2])
    await ctx.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await chat(b)
        await cestino(b)
        await pulizia(b)
        await b.close()
    print('\n'.join(e for e in errori if 'ERR_FAILED' not in e) or 'NESSUN ERRORE')
asyncio.run(main())
