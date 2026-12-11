/* Hey U! · la fotocamera dentro l'app: le foto del profilo (tranne quella d'arte) si scattano qui, non si scelgono dalla galleria.
 * Hey U!.Fotocamera.scatta() → Promise con la foto (Blob jpeg) oppure null se la persona chiude.
 * Se il browser non dà la fotocamera, sul telefono si apre la fotocamera di sistema (input con «capture»). */
(function () {
  'use strict';
  const A = window.A2B;

  function telefono() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches; }

  A.Fotocamera = {
    scatta: function () {
      return new Promise(function (fine) {
        const prima = document.activeElement;
        let flusso = null, verso = 'user', chiusa = false;
        const d = document.createElement('div');
        d.className = 'fotocamera';
        d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Scatta una foto');
        d.innerHTML =
          '<div class="fotocamera-schermo"><video playsinline muted autoplay></video><p class="fotocamera-stato" aria-live="polite">Apro la fotocamera…</p></div>' +
          '<div class="fotocamera-comandi">' +
          '<button type="button" class="tondo vetro" data-f="chiudi" aria-label="Chiudi la fotocamera">' + A.icona('chiudi') + '</button>' +
          '<button type="button" class="scatto" data-f="scatta" aria-label="Scatta la foto" disabled><i></i></button>' +
          '<button type="button" class="tondo vetro" data-f="gira" aria-label="Cambia fotocamera" disabled>' + A.icona('scambia') + '</button>' +
          '</div>';
        const resto = Array.prototype.filter.call(document.body.children, (x) => !x.inert && x.tagName !== 'SCRIPT');
        resto.forEach((x) => { x.inert = true; });
        document.body.appendChild(d);
        document.body.classList.add('con-fotocamera');
        const video = d.querySelector('video'), stato = d.querySelector('.fotocamera-stato');
        const bScatta = d.querySelector('[data-f="scatta"]'), bGira = d.querySelector('[data-f="gira"]');

        function ferma() { if (flusso) flusso.getTracks().forEach((t) => t.stop()); flusso = null; }
        function chiudi(foto) {
          if (chiusa) return;
          chiusa = true; ferma(); d.remove(); document.body.classList.remove('con-fotocamera');
          resto.forEach((x) => { x.inert = false; });
          document.removeEventListener('keydown', tasti, true);
          if (prima && prima.focus) { try { prima.focus(); } catch (e) { /* niente */ } }
          fine(foto || null);
        }
        function tasti(e) { if (e.key === 'Escape') { e.preventDefault(); chiudi(null); } }
        document.addEventListener('keydown', tasti, true);

        // ripiego: la fotocamera di sistema del telefono (mai la galleria)
        function ripiego(msg) {
          bScatta.disabled = true; bGira.disabled = true; video.hidden = true;
          if (telefono()) {
            stato.innerHTML = A.esc(msg) + '<label class="bottone primario piccolo">' + A.icona('foto') + 'Apri la fotocamera del telefono' +
              '<input type="file" accept="image/jpeg" capture="user" class="nascosto"></label>';
            stato.querySelector('input').addEventListener('change', function (e) { chiudi(e.target.files && e.target.files[0]); });
          } else {
            stato.textContent = msg + ' Le foto del profilo si scattano con la fotocamera: consenti l’accesso o apri Hey U! dal telefono.';
          }
        }
        function accendi() {
          ferma();
          bScatta.disabled = true;
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { ripiego('Qui la fotocamera non è disponibile.'); return; }
          navigator.mediaDevices.getUserMedia({ video: { facingMode: verso, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }).then(function (s) {
            if (chiusa) { s.getTracks().forEach((t) => t.stop()); return; }
            flusso = s; video.srcObject = s; video.hidden = false;
            video.classList.toggle('specchio', verso === 'user');
            stato.textContent = '';
            const pronto = function () { bScatta.disabled = false; bGira.disabled = false; bScatta.focus(); };
            if (video.readyState >= 2) pronto(); else video.addEventListener('loadeddata', pronto, { once: true });
          }, function (e) {
            ripiego(e && e.name === 'NotAllowedError' ? 'Non hai dato il permesso per la fotocamera.' : 'La fotocamera non si è accesa.');
          });
        }
        d.addEventListener('click', function (e) {
          const b = e.target.closest('[data-f]');
          if (!b) return;
          if (b.dataset.f === 'chiudi') chiudi(null);
          else if (b.dataset.f === 'gira') { verso = verso === 'user' ? 'environment' : 'user'; accendi(); }
          else if (b.dataset.f === 'scatta') {
            const w = video.videoWidth, h = video.videoHeight;
            if (!w || !h) return;
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const x = c.getContext('2d');
            if (verso === 'user') { x.translate(w, 0); x.scale(-1, 1); } // come nello specchio
            x.drawImage(video, 0, 0, w, h);
            bScatta.disabled = true;
            c.toBlob(function (blob) { chiudi(blob); }, 'image/jpeg', 0.9);
          }
        });
        d.querySelector('[data-f="chiudi"]').focus();
        accendi();
      });
    }
  };
})();
