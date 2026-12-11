/* Hey U! · la vetrina della B: tutto quello che serve per farsi trovare (e contattare) dalle A.
 * Quante A l'hanno messa tra i preferiti, quante le hanno scritto, quanto è completo il profilo,
 * e le caratteristiche che le A cercano di più, con quelle che la B ha già. */
(function () {
  'use strict';
  const A = window.A2B;
  const D = A.Dati;
  const app = A.app;

  function numero(n, testo) { return '<div class="tessera-numero"><b>' + n + '</b><span>' + testo + '</span></div>'; }

  function completezza(io) {
    const gruppi = A.filtri.filter((f) => f.valori.length);
    const pieni = gruppi.filter((f) => f.valori.some((v) => io.valori.indexOf(v.id) >= 0));
    const vuoti = gruppi.filter((f) => pieni.indexOf(f) < 0);
    const punti = [
      [pieni.length === gruppi.length, 'Caratteristiche: ' + pieni.length + ' di ' + gruppi.length],
      [io.foto.length >= 3, 'Foto: ' + io.foto.length + ' di 6 (meglio almeno 3)'],
      [Array.from(io.descrizione || '').length >= 60, io.descrizione ? 'Descrizione: c’è, ' + (Array.from(io.descrizione).length >= 60 ? 'bene' : 'allungala un po’') : 'Descrizione: manca'],
      [io.visibile !== false, io.visibile !== false ? 'Visibile in Scopri' : 'In pausa: nessuna A ti trova']
    ];
    const fatti = punti.filter((x) => x[0]).length;
    return '<section class="riquadro vetrina-completo"><h2>Il tuo profilo · ' + Math.round(fatti / punti.length * 100) + '%</h2>' +
      '<div class="barra-completo" role="progressbar" aria-label="Quanto è completo il tuo profilo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(fatti / punti.length * 100) + '"><i style="width:' + Math.round(fatti / punti.length * 100) + '%"></i></div>' +
      '<ul class="lista-controllo">' + punti.map((x) => '<li class="' + (x[0] ? 'ok' : 'manca') + '">' + A.icona(x[0] ? 'spunta' : 'piu') + '<span>' + A.esc(x[1]) + '</span></li>').join('') + '</ul>' +
      (vuoti.length ? '<p class="nota">Mancano: ' + vuoti.map((f) => '<b>' + A.esc(f.nome) + '</b>').join(', ') + '. Ogni caratteristica in più è un filtro con cui le A ti trovano.</p>' : '') +
      '<a class="bottone primario piccolo" href="#modifica">' + A.icona('matita') + 'Completa il profilo</a></section>';
  }

  function piuCercate(v) {
    if (!v.piu_cercate.length) return '<section class="riquadro"><h2>Cosa cercano le A</h2><p class="tenue">Ancora nessuna ricerca: torna più tardi.</p></section>';
    const max = Math.max.apply(null, v.piu_cercate.map((x) => x.volte));
    return '<section class="riquadro"><h2>Cosa cercano di più le A</h2>' +
      '<p class="nota">Le voci scelte più spesso nei filtri da chi cerca. Con ' + A.icona('spunta') + ' quelle che hai già nel profilo.</p>' +
      '<ul class="piu-cercate">' + v.piu_cercate.map(function (x) {
        const voce = A.voce[x.id];
        const gruppo = voce && A.filtri.find((f) => f.valori.some((y) => y.id === x.id));
        return '<li class="' + (x.mio ? 'mio' : '') + '"><span class="pc-nome">' + (x.mio ? A.icona('spunta') : '<i class="pc-vuoto" aria-hidden="true"></i>') +
          '<span><b>' + A.esc(voce ? voce.nome : '?') + '</b>' + (gruppo ? '<small>' + A.esc(gruppo.nome) + '</small>' : '') + '</span></span>' +
          '<span class="pc-barra" aria-hidden="true"><i style="width:' + Math.round(x.volte / max * 100) + '%"></i></span>' +
          '<span class="pc-volte">' + x.volte + '<span class="nascosto"> ricerche' + (x.mio ? ', ce l’hai' : ', non ce l’hai') + '</span></span></li>';
      }).join('') + '</ul>' +
      '<p class="nota">Metti solo quello che è vero: chi ti contatta lo vedrà dal vivo.</p></section>';
  }

  app.schermate.vetrina = function (r, giro) {
    app.vista().innerHTML = '<div class="pagina">' + A.caricamento() + '</div>';
    window.scrollTo(0, 0);
    return D.chiama('la_mia_vetrina', {}).then(function (v) {
      if (giro !== app.giro) return;
      const io = app.io;
      app.vista().innerHTML =
        '<div class="pagina vetrina">' +
        '<header class="testata"><div><span class="occhiello">Sei una B · Milano</span><h1>La tua vetrina</h1>' +
        '<p class="tenue">Qui scrivono per prime le A. Tu fatti trovare: più il profilo è completo, più ricerche ti trovano.</p></div></header>' +
        '<div class="tessere-numeri">' + numero(v.preferiti, 'A ti hanno tra i preferiti') + numero(v.richieste, 'A ti hanno scritto') + numero(v.cercano, 'A stanno cercando') + '</div>' +
        completezza(io) + piuCercate(v) +
        '<section class="riquadro consigli-b"><h2>Per farti contattare</h2><ul>' +
        '<li>Compila tutte le caratteristiche: le A cercano con quei filtri.</li>' +
        '<li>Metti almeno 3 foto scattate col telefono: sono la prima cosa che vedono.</li>' +
        '<li>Rispondi con calma e gentilezza: dopo la chat le A ti votano, e i voti li vedono le altre A.</li></ul>' +
        '<a class="bottone secondario piccolo" href="#persona-' + io.id + '">' + A.icona('occhio') + 'Come ti vedono le A</a></section>' +
        '</div>';
    }, function (e) {
      if (giro !== app.giro) return;
      app.vista().innerHTML = '<div class="pagina">' + A.vuoto('info', 'Vetrina non disponibile', e.message) + '</div>';
    });
  };
})();
