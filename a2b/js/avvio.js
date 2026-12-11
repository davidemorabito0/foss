/* Hey U! · partenza: è l'ultimo file caricato, quindi tutte le schermate sono pronte. */
(function () {
  'use strict';
  const app = window.A2B && window.A2B.app;
  if (!app) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', app.parti); else app.parti();
})();
