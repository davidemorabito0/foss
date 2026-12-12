# FOSS v100: i soldi di un lavoro sono di chi l'ha creato.
# - chi lo possiede: nel pannello dei soldi, in alto a destra, «Condividi» → sceglie chi (fra chi lavora al progetto) vede o modifica
# - chi non lo possiede: niente scheda Budget, niente pannello, niente cifre; con «vede» guarda senza poter cambiare, con «scrive» modifica
# - il ruolo «Collaboratore con soldi» e l'interruttore «Vedere i soldi» non ci sono più
# - la notifica «compenso» (segnato in una spesa o in una fattura) arriva subito e porta al Profilo
# Uso (dalla radice, con «python3 -m http.server 8123» acceso): CHROME=... python3 sviluppo/test/app/prova44.py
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
SRC = SRC.replace(G, G + """ window.__p = {st: () => state, vai: (s, pid) => { state.schermo = s; if(pid) state.progettoId = pid; render(); },
  admin: v => { sonoAdmin = v; }, arriva: r => arrivaNotifica(r, true), apriN: n => apriNotifica(n),
  comp: v => { compensi = v; compensiT = Date.now(); }, guad: () => cartaGuadagni(), ruoli: () => RUOLI_TEAM.map(r => r.k),
  vede: p => vedeSoldiDi(p), scrive: p => scriveSoldiDi(p), nome: id => U(id).nome, chiudi: () => chiudiModale(), oggi: () => isoDi(OGGI)};""")

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
        p = await ctx.new_page(); errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        await p.route('**/*supabase*', lambda r: r.abort())
        async def pag(route): await route.fulfill(status=200, content_type='text/html', body=SRC)
        await p.route('**/index.html', pag)
        await p.goto(BASE + 'index.html'); await p.wait_for_timeout(2000)
        pid = await p.evaluate("__p.st().progetti.find(x => !x.personale && !x.completato && (x.team||[]).filter(u => u !== __p.st().utente).length >= 2).id")
        P = "__p.st().progetti.find(x => x.id === %r)" % pid
        await p.evaluate("__p.vai('progetto', %r)" % pid); await p.wait_for_timeout(700)
        # --- chi possiede i soldi
        ok(await p.locator('.lav-tabs [data-k="budget"]').count() == 1, 'chi possiede il lavoro vede la scheda Budget')
        await p.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'conti'; b.dataset.pid = %r; document.body.appendChild(b); b.click(); b.remove(); })()" % pid)
        await p.wait_for_timeout(400)
        ok(await p.locator('.conti-m .sl-testa .sl-cond').count() == 1, 'nel pannello dei soldi, in alto a destra, c\'è «Condividi»')
        t = await p.evaluate("document.querySelector('.conti-m .sl-privacy').innerText")
        ok('solo tu' in t, 'di base li vedo solo io (%r)' % t[:60])
        await p.screenshot(path=OUT + '/p44-pannello.png')
        await p.click('.conti-m .sl-cond'); await p.wait_for_timeout(300)
        righe = await p.evaluate("[...document.querySelectorAll('.sl-cond-r .nm b')].map(x => x.innerText)")
        io = await p.evaluate("__p.nome(__p.st().utente)")
        ok(len(righe) >= 1 and io not in righe, 'la condivisione elenca chi lavora al progetto, non me (%s)' % righe)
        u1 = await p.evaluate("document.querySelector('.sl-cond-r [data-k=\"vede\"]').dataset.u")
        await p.click('.sl-cond-r [data-u="%s"][data-k="vede"]' % u1); await p.wait_for_timeout(300)
        c = await p.evaluate("__p.st().conti[%r].condivisi" % pid)
        ok(c == {u1: 'vede'}, 'scelgo «Vede» per una persona (%s)' % c)
        await p.screenshot(path=OUT + '/p44-condividi.png')
        await p.click('.sl-cond-r [data-u="%s"][data-k="scrive"]' % u1); await p.wait_for_timeout(300)
        ok(await p.evaluate("__p.st().conti[%r].condivisi[%r]" % (pid, u1)) == 'scrive', 'e poi «Modifica»')
        await p.click('.modal-f [data-action="conti"]'); await p.wait_for_timeout(300)
        t = await p.evaluate("document.querySelector('.conti-m .sl-privacy').innerText")
        ok('può modificarli' in t and await p.locator('.conti-m .sl-cond.on').count() == 1, 'tornato al pannello: si legge con chi sono condivisi (%r)' % t[:80])
        await p.click('.conti-m .sl-cond'); await p.wait_for_timeout(300)
        await p.click('.sl-cond-r [data-u="%s"][data-k=""]' % u1); await p.wait_for_timeout(300)
        ok(await p.evaluate("!('condivisi' in (__p.st().conti[%r] || {}))" % pid), '«Niente» toglie la condivisione')
        await p.evaluate("__p.chiudi()")
        # --- chi non lo possiede (il lavoro l'ha creato un altro e non sono il titolare)
        altro = await p.evaluate("%s.team.find(u => u !== __p.st().utente)" % P)
        await p.evaluate("(() => { __p.admin(false); %s.creatore = %r; __p.vai('progetto', %r); })()" % (P, altro, pid)); await p.wait_for_timeout(500)
        ok(await p.locator('.lav-tabs [data-k="budget"]').count() == 0, 'chi non l\'ha creato non vede la scheda Budget')
        ok(await p.evaluate("!__p.vede(%s)" % P), '…e non vede i soldi')
        await p.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'conti'; b.dataset.pid = %r; document.body.appendChild(b); b.click(); b.remove(); })()" % pid)
        await p.wait_for_timeout(300)
        ok(await p.locator('.conti-m').count() == 0, '…e il pannello non si apre')
        txt = await p.evaluate("document.getElementById('stage').innerText")
        ok('Preventivo' not in txt, '…e nella pagina nessuna cifra del preventivo')
        # condivisi in sola lettura
        await p.evaluate("(() => { const st = __p.st(); st.conti[%r] = st.conti[%r] || {preventivo: 1000, incassi: [], spese: []}; st.conti[%r].condivisi = {[st.utente]: 'vede'}; __p.vai('progetto', %r); })()" % (pid, pid, pid, pid))
        await p.wait_for_timeout(400)
        ok(await p.locator('.lav-tabs [data-k="budget"]').count() == 1, 'con la condivisione «vede» compare Budget')
        await p.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'conti'; b.dataset.pid = %r; document.body.appendChild(b); b.click(); b.remove(); })()" % pid)
        await p.wait_for_timeout(300)
        r = await p.evaluate("[!!document.querySelector('.conti-m'), document.querySelectorAll('.conti-m [data-action=\"conti-add\"]').length, document.querySelectorAll('.conti-m .sl-cond').length, document.querySelector('.conti-m .sl-privacy').innerText]")
        ok(r[0] and r[1] == 0 and r[2] == 0 and 'non cambiarli' in r[3], '«vede»: il pannello si apre senza poter aggiungere né condividere (%s)' % r)
        await p.evaluate("__p.chiudi()")
        await p.evaluate("(() => { const st = __p.st(); st.conti[%r].condivisi[st.utente] = 'scrive'; })()" % pid)
        await p.evaluate("(() => { const b = document.createElement('button'); b.dataset.action = 'conti'; b.dataset.pid = %r; document.body.appendChild(b); b.click(); b.remove(); })()" % pid)
        await p.wait_for_timeout(300)
        r = await p.evaluate("[document.querySelectorAll('.conti-m [data-action=\"conti-add\"]').length, document.querySelectorAll('.conti-m .sl-cond').length]")
        ok(r[0] > 0 and r[1] == 0, '«modifica»: si aggiungono le voci, ma la condivisione la decide solo chi l\'ha creato (%s)' % r)
        await p.evaluate("__p.chiudi()")
        await p.evaluate("(() => { __p.admin(true); delete %s.creatore; delete __p.st().conti[%r].condivisi; })()" % (P, pid))
        # --- ruoli del team
        ok(await p.evaluate("__p.ruoli()") == ['collaboratore', 'lettura'], 'niente più ruolo «Collaboratore con soldi»')
        # --- la notifica del compenso
        await p.evaluate("""__p.arriva({id: 'nprova1', tipo: 'compenso', progetto_id: null, letta: false, creata_il: new Date().toISOString(),
                            dati: {chi: 'Davide', progetto: 'Aftermovie', importo: 250, cosa: 'spesa', n: 1}})""")
        await p.wait_for_timeout(300)
        n = await p.evaluate("(() => { const n = __p.st().notifiche.find(x => x.db === 'nprova1'); return n ? [n.tx, n.ic] : null; })()")
        ok(n and '250' in n[0] and 'compenso' in n[0] and n[1] == 'euro', 'la notifica del compenso dice importo e lavoro (%s)' % (n,))
        await p.evaluate("__p.apriN(__p.st().notifiche.find(x => x.db === 'nprova1'))"); await p.wait_for_timeout(400)
        ok(await p.evaluate("__p.st().schermo") == 'profilo', 'toccandola si apre il Profilo (Guadagnato lavorando insieme)')
        await p.evaluate("""__p.arriva({id: 'nprova2', tipo: 'compenso', progetto_id: null, letta: false, creata_il: new Date().toISOString(),
                            dati: {chi: 'Davide', progetto: 'Spot', importo: 300, cosa: 'fattura', n: 1}})""")
        n = await p.evaluate("__p.st().notifiche.find(x => x.db === 'nprova2').tx")
        ok('fattura' in n and '300' in n, 'anche per una fattura al cliente (%r)' % n)
        # --- un compenso con una data che deve ancora venire si vede subito
        await p.evaluate("__p.comp([{d: '2099-01-10', importo: 400, lavoro: 'Futuro', da: 'Davide'}, {d: __p.oggi(), importo: 100, lavoro: 'Oggi', da: 'Davide'}])")
        g = await p.evaluate("(() => { const d = document.createElement('div'); d.innerHTML = __p.guad(); return d.innerText; })()")
        ok('In arrivo' in g and '400' in g, 'nel Profilo i compensi con data futura compaiono subito, «In arrivo»')
        ok(not errs, 'nessun errore (%s)' % errs[:2])
        await ctx.close(); await b.close()
    print('\n'.join(errori) or 'NESSUN ERRORE')
asyncio.run(main())
