/* Hey U! · le lingue: italiano (di base), inglese, russo, spagnolo.
 * L'app è scritta in italiano; qui ogni testo che compare sullo schermo viene tradotto al volo
 * con la tabella di js/testi.js. Non si traducono mai le cose scritte dalle persone
 * (messaggi, descrizioni, commenti: hanno translate="no"), il pannello admin e i testi legali. */
(function () {
  'use strict';
  const A = window.A2B;
  const lingua = A.lingua();
  document.documentElement.lang = lingua;
  if (lingua === 'it' || !A.TESTI || !A.TESTI[lingua]) { A.traduci = (t) => t; return; }

  const dizionario = A.TESTI[lingua];
  const col = { en: 1, ru: 2, es: 3 }[lingua];
  // frasi di almeno due parole: si cercano anche dentro testi più lunghi (es. «Giulia deve prima accettare…»)
  const lunghe = Object.keys(dizionario).filter((k) => /\s/.test(k) && k.length >= 6).sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dentro = lunghe.length ? new RegExp(lunghe.map(esc).join('|'), 'g') : null;
  const schemi = (A.SCHEMI || []).map((s) => [new RegExp(s[0], 'g'), s[col]]);

  function traduci(testo) {
    if (!testo || !/[A-Za-zÀ-ÿ]/.test(testo)) return testo;
    const t = testo.trim();
    if (dizionario[t] != null) return testo.replace(t, dizionario[t]);
    let r = testo;
    if (dentro) r = r.replace(dentro, (m) => dizionario[m]);
    schemi.forEach(function (s) { r = r.replace(s[0], s[1]); });
    return r;
  }
  A.traduci = traduci;

  const ATTRIBUTI = ['placeholder', 'aria-label', 'title', 'alt'];
  const escluso = (el) => !el || el.closest('[translate="no"], textarea, script, style, [contenteditable="true"]');
  function nodo(n) {
    if (n.nodeType === 3) {
      if (escluso(n.parentElement)) return;
      const v = traduci(n.nodeValue);
      if (v !== n.nodeValue) n.nodeValue = v;
      return;
    }
    if (n.nodeType !== 1) return;
    const campo = n.tagName === 'TEXTAREA' || n.tagName === 'INPUT';
    if (campo ? n.closest('[translate="no"]') : escluso(n)) return;
    ATTRIBUTI.forEach(function (a) {
      const v = n.getAttribute(a);
      if (v) { const t = traduci(v); if (t !== v) n.setAttribute(a, t); }
    });
    if (campo) return; // quello che c'è scritto dentro un campo non si tocca
    for (let c = n.firstChild; c; c = c.nextSibling) nodo(c);
  }
  let lavoro = false;
  const osservatore = new MutationObserver(function (lista) {
    if (lavoro) return;
    lavoro = true;
    try {
      lista.forEach(function (m) {
        if (m.type === 'characterData') nodo(m.target);
        else if (m.type === 'attributes') nodo(m.target);
        else m.addedNodes.forEach(nodo);
      });
      const tt = traduci(document.title);
      if (tt !== document.title) document.title = tt;
    } finally { osservatore.takeRecords(); lavoro = false; }
  });
  function avvia() {
    nodo(document.body);
    osservatore.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTI });
  }
  if (document.body) avvia(); else document.addEventListener('DOMContentLoaded', avvia);
})();
