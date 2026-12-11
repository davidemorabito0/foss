/* Un Supabase finto, solo per le prove (test/app.cjs): fa girare la versione «vera» dell'app senza internet.
 * Accesso con email e password, funzioni del database (risponde il motore della prova, con le stesse regole),
 * foto e tempo reale. Le password delle persone inventate sono tutte «password123».
 * window.__finto permette alla prova di guardare dentro (chi si è iscritto, cosa è stato caricato...). */
(function () {
  'use strict';
  function createClient(url) {
    const archivio = {
      leggi: function () { try { return sessionStorage.getItem('finto-db'); } catch (e) { return null; } },
      scrivi: function (k, v) { try { sessionStorage.setItem('finto-db', v); } catch (e) { /* pieno */ } }
    };
    const m = window.A2BMotore.crea({ semina: true, archivio: archivio });
    const leggi = (k, d) => { try { const s = sessionStorage.getItem(k); return s ? JSON.parse(s) : d; } catch (e) { return d; } };
    const scrivi = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* pieno */ } };
    const F = window.__finto = Object.assign({ password: {}, conferme: [], recuperi: [], caricate: [], tolte: [], rpc: [], rompi: null }, leggi('finto-stato', {}));
    m.utenti().forEach(function (u) { if (u.email && !F.password[u.email]) F.password[u.email] = 'password123'; });
    let sessione = leggi('finto-sessione', null);
    const ricorda = () => { scrivi('finto-sessione', sessione); scrivi('finto-stato', { password: F.password, conferme: F.conferme, nomi: F.nomi, ruoli: F.ruoli }); };
    const ascoltatori = [];
    const avvisa = function (ev) { ascoltatori.forEach(function (f) { f(ev, sessione); }); };
    F.evento = avvisa;
    F.motore = m;
    const ok = (data) => Promise.resolve({ data: data, error: null });
    const ko = (msg) => Promise.resolve({ data: null, error: { message: msg } });

    return {
      auth: {
        onAuthStateChange: function (f) {
          ascoltatori.push(f);
          setTimeout(function () { f('INITIAL_SESSION', sessione); }, 0);
          return { data: { subscription: { unsubscribe: function () {} } } };
        },
        getSession: function () { return ok({ session: sessione }); },
        signInWithPassword: function (x) {
          // le persone inventate (giulia@a2b.prova…) entrano anche con il nome d'arte (giulia@nomi.a2b.invalid)
          const u = m.utenti().find(function (y) { return y.email === x.email || (y.email && y.email.split('@')[0] + '@nomi.a2b.invalid' === x.email); });
          if (!u || F.password[u.email] !== x.password) return ko('Invalid login credentials');
          if (F.conferme.indexOf(u.email) >= 0) return ko('Email not confirmed');
          sessione = { access_token: 'finto', user: { id: u.id, email: u.email, user_metadata: { nome_arte: (F.nomi || {})[u.email] || null, ruolo: (F.ruoli || {})[u.email] || null } } };
          ricorda(); avvisa('SIGNED_IN');
          return ok({ session: sessione, user: sessione.user });
        },
        signUp: function (x) {
          if (m.utenti().some(function (y) { return y.email === x.email; })) return ko('User already registered');
          const id = m.nuovoUtente(x.email);
          // come Supabase con la conferma via email spenta: si entra subito
          F.password[x.email] = x.password;
          F.nomi = F.nomi || {}; F.nomi[x.email] = x.options && x.options.data ? x.options.data.nome_arte : null;
          F.ruoli = F.ruoli || {}; F.ruoli[x.email] = x.options && x.options.data ? x.options.data.ruolo : null;
          sessione = { access_token: 'finto', user: { id: id, email: x.email, user_metadata: { nome_arte: F.nomi[x.email], ruolo: F.ruoli[x.email] } } };
          ricorda(); avvisa('SIGNED_IN');
          return ok({ user: sessione.user, session: sessione });
        },
        resetPasswordForEmail: function (email) { F.recuperi.push(email); return ok({}); },
        updateUser: function (x) {
          if (!sessione) return ko('Auth session missing!');
          F.password[sessione.user.email] = x.password; ricorda();
          return ok({ user: sessione.user });
        },
        signOut: function () { sessione = null; ricorda(); avvisa('SIGNED_OUT'); return ok(null); }
      },
      rpc: function (nome, par) {
        F.rpc.push(nome);
        if (F.rompi) return ko(F.rompi);
        try {
          const r = m.chiama(nome, par || {}, sessione ? sessione.user.id : null);
          return ok(r === undefined ? null : r);
        } catch (e) { return ko(e.message); }
      },
      storage: {
        from: function (cartella) {
          return {
            upload: function (percorso) { F.caricate.push(percorso); return ok({ path: percorso }); },
            remove: function (percorsi) { F.tolte.push.apply(F.tolte, percorsi); return ok([]); },
            getPublicUrl: function (percorso) { return { data: { publicUrl: url + '/storage/v1/object/public/' + cartella + '/' + percorso } }; }
          };
        }
      },
      channel: function () {
        const c = { on: function () { return c; }, subscribe: function (cb) { if (cb) setTimeout(function () { cb('SUBSCRIBED'); }, 0); return c; },
          unsubscribe: function () { return Promise.resolve('ok'); } };
        return c;
      },
      removeChannel: function () { return Promise.resolve('ok'); }
    };
  }
  window.supabase = { createClient: createClient };
})();
