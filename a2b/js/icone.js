/* Hey U! · icone (disegnate qui, senza librerie esterne) */
(function () {
  'use strict';
  const A = window.A2B = window.A2B || {};
  const P = {
    scopri: '<rect x="2.8" y="5.2" width="10.5" height="14.5" rx="2.2" transform="rotate(-9 8 12.4)"/><rect x="9.8" y="4.2" width="10.5" height="14.5" rx="2.2" transform="rotate(7 15 11.4)"/>',
    cuore: '<path d="M12 20.5s-7.6-4.6-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.5 0 5.6 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/>',
    chat: '<path d="M20.5 11.6a8.3 8.3 0 0 1-12.2 7.3L3.5 20.5l1.6-4.6a8.3 8.3 0 1 1 15.4-4.3z"/>',
    profilo: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c0-4.2 3.4-6.8 7.5-6.8s7.5 2.6 7.5 6.8"/>',
    admin: '<path d="M12 3l7.5 2.8v5.9c0 4.5-3.2 8.2-7.5 9.3-4.3-1.1-7.5-4.8-7.5-9.3V5.8z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/>',
    indietro: '<path d="M15 5l-7 7 7 7"/>',
    avanti: '<path d="M9 5l7 7-7 7"/>',
    chiudi: '<path d="M6 6l12 12M18 6L6 18"/>',
    annulla: '<path d="M4.5 9.5h10a5 5 0 0 1 0 10H11"/><path d="M8.5 5.5l-4 4 4 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.2"/>',
    invia: '<path d="M20.5 3.5L10.2 13.8"/><path d="M20.5 3.5l-6.6 17-3.7-6.7-6.7-3.7z"/>',
    blocca: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    occhio: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    matita: '<path d="M4 20h4L19.2 8.8a2.6 2.6 0 0 0-3.7-3.7L4.3 16.3z"/><path d="M13.8 6.8l3.6 3.6"/>',
    foto: '<path d="M3.5 8.5h3.2l1.9-2.8h6.8l1.9 2.8h3.2V19h-17z"/><circle cx="12" cy="13.3" r="3.4"/>',
    piu: '<path d="M12 5v14M5 12h14"/>',
    su: '<path d="M6 15l6-6 6 6"/>',
    giu: '<path d="M6 9l6 6 6-6"/>',
    cestino: '<path d="M4 7h16M9.5 7V4.5h5V7M6.2 7l1 13h9.6l1-13"/>',
    filtri: '<path d="M4 6.5h9M18 6.5h2M4 12h3M12 12h8M4 17.5h11M19 17.5h1"/><circle cx="15.5" cy="6.5" r="2.2"/><circle cx="9.5" cy="12" r="2.2"/><circle cx="17" cy="17.5" r="2.2"/>',
    esci: '<path d="M14.5 4H19v16h-4.5"/><path d="M10 8l-4 4 4 4M6 12h9.5"/>',
    dado: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.8" cy="8.8" r=".9" fill="currentColor"/><circle cx="15.2" cy="15.2" r=".9" fill="currentColor"/><circle cx="15.2" cy="8.8" r=".9" fill="currentColor"/><circle cx="8.8" cy="15.2" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
    spunta: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    puntini: '<circle cx="5.5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor"/>',
    persone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2c2.1.7 3.5 2.8 3.5 5.8"/>',
    stella: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    pausa: '<path d="M9 5.5v13M15 5.5v13"/>',
    ricomincia: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.5H15"/>',
    lucchetto: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
    lente: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    luogo: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
    immagine: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="M4 17.5l4.6-4.4 3.4 3 3-2.6 5.5 4.6"/>',
    scambia: '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
    messaggio: '<path d="M4 5h16v11H9l-5 4z"/>'
  };
  A.icona = function (nome, classe) {
    return '<svg class="icona ' + (classe || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[nome] || '') + '</svg>';
  };
})();
