# FOSS v98
# 1) Persone che non sono su FOSS: si assegnano lo stesso (subtask e responsabile della task) scrivendone il nome.
#    Non entrano nel team del lavoro e non ricevono avvisi; il nome resta nel lavoro (p.esterni).
# 2) La scadenza di una subtask ha anche l'ora (facoltativa).
# 3) Pannello «Soldi del lavoro» ridisegnato: 4 riquadri, Incassi / Collaboratori / Spese separati, totali per sezione,
#    «Fatturato da» e «Pagata a» con suggerimenti e nome libero (m.an, nessun account creato), niente doppioni.
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova42.py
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
SRC = SRC.replace(G, G + """ window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); },
  conti: pid => modaleConti(pid), persone: () => personeOrg().map(u => u.id), U: id => U(id), dv: i => dataVoce(i)};""")
async def aperta(b, w, h, mob=False, tema=None):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, service_workers='block',
                              color_scheme=tema or 'light')
    p = await ctx.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e)))
    await p.route('**/*supabase*', lambda r: r.abort())
    async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
    await p.route('**/index.html', pag)
    await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2200)
    return ctx, p
async def apri_lavoro(p):
    pid = await p.evaluate("__p.st().progetti[0].id")
    await p.evaluate("""(pid => { const pr = __p.st().progetti.find(x => x.id === pid); pr.subs.forEach(s => s.aperto = true); __p.vai('progetto', pid); })""", pid)
    await p.wait_for_timeout(700)
    return pid
async def giro(b, w, h, mob):
    nome = 'telefono' if mob else 'computer'
    ctx, p = await aperta(b, w, h, mob)
    pid = await apri_lavoro(p)
    team0 = await p.evaluate("(pid => __p.st().progetti.find(x => x.id === pid).team.slice())", pid)
    # ---------- 1a) subtask assegnata a una persona esterna ----------
    t = p.locator('[data-action="assegna-sub"]').first
    sid = await t.get_attribute('data-id'); ix = int(await t.get_attribute('data-i'))
    await t.scroll_into_view_if_needed(); await t.click(); await p.wait_for_timeout(400)
    ok(await p.locator('#ass_est').count() == 1, nome + ': nella scelta di chi fa la subtask si può scrivere un nome')
    await p.fill('#ass_est', '  Marco   Rossi '); await p.keyboard.press('Enter'); await p.wait_for_timeout(300)
    ok(await p.locator('.ass-r.on', has_text='Marco Rossi').count() == 1, nome + ': Invio lo aggiunge fra i scelti, già spuntato')
    await p.screenshot(path=OUT + '/p42-assegna-%s.png' % nome)
    await p.click('[data-action="ass-salva"]'); await p.wait_for_timeout(500)
    st = await p.evaluate("""(([pid, sid, ix]) => { const pr = __p.st().progetti.find(x => x.id === pid), it = pr.subs.find(s => s.id === sid).items[ix];
       const ids = [it.ass].concat(it.assAltri || []).filter(Boolean); const est = ids.find(x => /^est_/.test(x));
       return {est, nome: est ? pr.esterni[est] : null, team: pr.team.slice(), u: est ? __p.U(est).nome : ''}; })""", [pid, sid, ix])
    ok(st['est'] and st['nome'] == 'Marco Rossi' and st['u'] == 'Marco Rossi', nome + ': la subtask è assegnata a «Marco Rossi» (%s)' % st)
    ok(st['est'] not in st['team'] and len(st['team']) == len(team0), nome + ': la persona esterna non entra nel team del lavoro')
    ok(await p.locator('.chk-ass[data-id="%s"][data-i="%d"] .av[title="Marco Rossi"]' % (sid, ix)).count() >= 1, nome + ': sulla subtask si vede il suo avatar')
    # lo stesso nome non crea un doppione
    await p.locator('[data-action="assegna-sub"][data-id="%s"][data-i="%d"]' % (sid, ix)).click(); await p.wait_for_timeout(300)
    await p.fill('#ass_est', 'marco rossi'); await p.click('[data-action="ass-est"]'); await p.wait_for_timeout(300)
    n = await p.evaluate("(pid => Object.keys(__p.st().progetti.find(x => x.id === pid).esterni || {}).length)", pid)
    ok(n == 1, nome + ': lo stesso nome non crea una seconda persona')
    await p.click('[data-action="ass-annulla"]'); await p.wait_for_timeout(200)
    # ---------- 1b) responsabile della task: nome scritto ----------
    s0 = await p.evaluate("(pid => __p.st().progetti.find(x => x.id === pid).subs[0].id)", pid)
    await p.evaluate("""(([pid, sid]) => { const b = document.createElement('button'); b.dataset.action = 'edit'; b.dataset.t = 'sub'; b.dataset.k = 'assegnato'; b.dataset.id = sid; document.body.appendChild(b); b.click(); b.remove(); })""", [pid, s0])
    await p.wait_for_timeout(300)
    ok(await p.locator('#ed_est').count() == 1, nome + ': anche il responsabile della task si può scrivere a mano')
    await p.fill('#ed_est', 'Studio Luci Bianchi'); await p.click('[data-action="salva-campo"]'); await p.wait_for_timeout(400)
    r = await p.evaluate("(([pid, sid]) => { const pr = __p.st().progetti.find(x => x.id === pid), s = pr.subs.find(x => x.id === sid); return {a: s.assegnato, n: (pr.esterni||{})[s.assegnato], team: pr.team.indexOf(s.assegnato)}; })", [pid, s0])
    ok(r['a'].startswith('est_') and r['n'] == 'Studio Luci Bianchi' and r['team'] < 0, nome + ': la task ha come responsabile «Studio Luci Bianchi» (%s)' % r)
    ok(await p.locator('text=Studio Luci Bianchi').count() >= 1, nome + ': il nome si vede nella task')
    # ---------- 2) scadenza della subtask con l'ora ----------
    # (sul telefono la data vuota si apre dal menu della subtask: qui tocco direttamente il comando)
    await p.evaluate("(([sid, ix]) => document.querySelector('[data-action=\"voce-data\"][data-id=\"' + sid + '\"][data-i=\"' + ix + '\"]').click())", [sid, ix]); await p.wait_for_timeout(300)
    ok(await p.locator('#vd_ora').count() == 1, nome + ': nella scadenza c\'è anche l\'ora')
    dom = await p.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })()")
    await p.fill('#vd_mod', dom); await p.fill('#vd_ora', '15:30')
    await p.screenshot(path=OUT + '/p42-scadenza-%s.png' % nome)
    await p.click('[data-action="data-voce-ok"]'); await p.wait_for_timeout(400)
    it = await p.evaluate("(([pid, sid, ix]) => { const x = __p.st().progetti.find(q => q.id === pid).subs.find(s => s.id === sid).items[ix]; return {d: x.d, ora: x.ora, t: __p.dv(x).t}; })", [pid, sid, ix])
    ok(it['d'] == dom and it['ora'] == '15:30' and it['t'].endswith(' · 15:30'), nome + ': salvata con l\'ora (%s)' % it)
    ok(await p.locator('.v-data', has_text='15:30').count() >= 1, nome + ': nella riga si vede il giorno con l\'ora')
    await p.evaluate("(([sid, ix]) => document.querySelector('[data-action=\"voce-data\"][data-id=\"' + sid + '\"][data-i=\"' + ix + '\"]').click())", [sid, ix]); await p.wait_for_timeout(300)
    ok(await p.input_value('#vd_ora') == '15:30', nome + ': riaprendo, l\'ora è quella salvata')
    await p.fill('#vd_ora', ''); await p.click('[data-action="data-voce-ok"]'); await p.wait_for_timeout(300)
    it = await p.evaluate("(([pid, sid, ix]) => { const x = __p.st().progetti.find(q => q.id === pid).subs.find(s => s.id === sid).items[ix]; return {ora: x.ora, t: __p.dv(x).t}; })", [pid, sid, ix])
    ok(it.get('ora') is None and '15:30' not in it['t'] and it['t'], nome + ': l\'ora è facoltativa e si toglie (%s)' % it)
    # ---------- 3) Soldi del lavoro ----------
    await p.evaluate("__p.conti(%r)" % pid); await p.wait_for_timeout(500)
    ok(await p.locator('.conti-m .sl-kpi .sl-k').count() == 4, nome + ': quattro riquadri in alto')
    ok(await p.locator('.conti-m section.sl-sez').count() == 3, nome + ': tre sezioni: Incassi, Collaboratori, Spese')
    # spesa a un nome esterno, dalla casella con i suggerimenti
    await p.fill('#ct_spese_i', '120'); await p.fill('#ct_spese_n', 'Noleggio luci')
    await p.click('#ct_spese_a'); await p.keyboard.type('Noleggi Ferrari'); await p.wait_for_timeout(200)
    ok(await p.locator('#ct_spese_a_l li.nuovo', has_text='Noleggi Ferrari').count() == 1, nome + ': la casella propone di usare il nome scritto')
    await p.screenshot(path=OUT + '/p42-combo-%s.png' % nome)
    await p.keyboard.press('Escape'); await p.wait_for_timeout(100)
    ok(await p.locator('.conti-m').count() == 1, nome + ': Esc chiude solo i suggerimenti, non la finestra')
    nsp0 = await p.evaluate("((__p.st().conti[%r] || {}).spese || []).length" % pid)
    b2 = p.locator('[data-action="conti-add"][data-k="spese"]')
    await b2.click();
    sp = await p.evaluate("(__p.st().conti[%r].spese || []).slice(-1)[0]" % pid)
    ok(sp and sp.get('an') == 'Noleggi Ferrari' and 'a' not in sp and sp['importo'] == 120, nome + ': la spesa ricorda il nome esterno, senza account (%s)' % sp)
    ok(await p.locator('.sl-spese .sl-riga', has_text='Noleggi Ferrari').count() == 1, nome + ': nell\'elenco si vede «Noleggi Ferrari»')
    ok(await p.locator('.sl-spese .sl-riga.nuovo').count() == 1, nome + ': la voce appena aggiunta risalta un attimo')
    ok(await p.evaluate("__p.st().utenti.every(u => u.nome !== 'Noleggi Ferrari')"), nome + ': nessun utente nuovo creato')
    # doppio tocco: niente doppione
    await p.fill('#ct_spese_i', '30'); await p.fill('#ct_spese_n', 'Taxi')
    await p.evaluate("""(() => { const b = () => document.querySelector('[data-action="conti-add"][data-k="spese"]'); b().click(); })()""")
    await p.wait_for_timeout(50)
    await p.fill('#ct_spese_i', '30'); await p.fill('#ct_spese_n', 'Taxi')
    await p.click('[data-action="conti-add"][data-k="spese"]'); await p.wait_for_timeout(300)
    nsp = await p.evaluate("(__p.st().conti[%r].spese || []).filter(x => x.nota === 'Taxi').length" % pid)
    ok(nsp == 1, nome + ': premere due volte di fila non crea un doppione')
    # fattura di un collaboratore esterno; poi correggo e passo a una persona su FOSS
    await p.fill('#ct_dirette_i', '400'); await p.fill('#ct_dirette_n', 'Riprese drone')
    await p.click('#ct_dirette_a'); await p.keyboard.type('Luca Drone'); await p.keyboard.press('Enter'); await p.wait_for_timeout(150)
    ok(await p.input_value('#ct_dirette_a') == 'Luca Drone', nome + ': Invio sceglie il nome scritto')
    await p.click('[data-action="conti-add"][data-k="dirette"]'); await p.wait_for_timeout(300)
    d = await p.evaluate("(__p.st().conti[%r].dirette || []).slice(-1)[0]" % pid)
    ok(d and d.get('an') == 'Luca Drone' and d['importo'] == 400, nome + ': la fattura di un esterno si salva (%s)' % d)
    await p.locator('[data-action="conti-mod"][data-k="dirette"][data-id="%s"]' % d['id']).click(); await p.wait_for_timeout(300)
    ok(await p.input_value('#ct_mod_a') == 'Luca Drone', nome + ': correggendo, il nome esterno è ancora lì')
    pers = await p.evaluate("__p.persone()")
    pn = await p.evaluate("__p.U(%r).nome" % pers[0])
    await p.click('#ct_mod_a'); await p.fill('#ct_mod_a', pn[:3]); await p.wait_for_timeout(150)
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp')
    att = await p.evaluate("(() => { const i = document.getElementById('ct_mod_a'), a = i.getAttribute('aria-activedescendant'); return a ? document.getElementById(a).textContent : ''; })()")
    ok(pn in att, nome + ': con le frecce ci si muove fra i suggerimenti (%r)' % att)
    await p.keyboard.press('Enter'); await p.click('[data-action="conti-mod-ok"]'); await p.wait_for_timeout(300)
    d2 = await p.evaluate("(__p.st().conti[%r].dirette || []).find(x => x.id === %r)" % (pid, d['id']))
    ok(d2.get('a') == pers[0] and 'an' not in d2, nome + ': scelta una persona su FOSS, resta il suo id come prima (%s)' % d2)
    # i nomi esterni usati tornano fra i suggerimenti
    await p.click('#ct_spese_a'); await p.fill('#ct_spese_a', 'Ferr'); await p.wait_for_timeout(150)
    ok(await p.locator('#ct_spese_a_l li:not(.nuovo)', has_text='Noleggi Ferrari').count() == 1, nome + ': un nome esterno già usato viene suggerito')
    await p.keyboard.press('Escape'); await p.fill('#ct_spese_a', '')
    # totali e riquadri si aggiornano
    kpi = await p.locator('.conti-m .sl-kpi').inner_text()
    tot = await p.locator('.sl-spese .sl-tot').inner_text()
    exp = await p.evaluate("(__p.st().conti[%r].spese || []).reduce((n, m) => n + m.importo, 0)" % pid)
    ok(str(exp) in tot.replace('.', ''), nome + ': il totale delle spese è giusto (%s, %s)' % (tot, exp))
    await p.locator('.conti-m .modal-b').evaluate("n => n.scrollTop = 0")
    await p.screenshot(path=OUT + '/p42-soldi-%s.png' % nome)
    await p.locator('.conti-m .modal-b').evaluate("n => n.scrollTop = n.scrollHeight")
    await p.screenshot(path=OUT + '/p42-soldi-fondo-%s.png' % nome)
    sw = await p.evaluate("(() => { const m = document.querySelector('.conti-m'); return m.scrollWidth <= m.clientWidth + 1; })()")
    ok(sw, nome + ': la finestra non scorre di lato')
    await p.click('[data-action="conti-fatto"]'); await p.wait_for_timeout(300)
    await p.evaluate("__p.vai('profilo')"); await p.wait_for_timeout(800)
    t = await p.locator('#cartaPagati').inner_text() if await p.locator('#cartaPagati').count() else ''
    ok('Noleggi Ferrari' in t, nome + ': nel Profilo «Pagato ai collaboratori» c\'è anche il nome esterno')
    ok(not p.errs, nome + ': nessun errore (%s)' % p.errs[:2])
    await ctx.close()
async def scuro(b):
    ctx, p = await aperta(b, 1280, 860, False, 'dark')
    pid = await apri_lavoro(p)
    await p.evaluate("__p.conti(%r)" % pid); await p.wait_for_timeout(500)
    await p.fill('#ct_incassi_i', '1500'); await p.fill('#ct_incassi_n', 'Acconto 30%'); await p.click('[data-action="conti-add"][data-k="incassi"]'); await p.wait_for_timeout(300)
    await p.screenshot(path=OUT + '/p42-soldi-scuro.png')
    ok(not p.errs, 'tema scuro: nessun errore')
    await ctx.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        await giro(b, 1440, 900, False)
        await giro(b, 390, 844, True)
        await scuro(b)
        await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
