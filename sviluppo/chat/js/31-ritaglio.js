/* ---------- 2.9.23: inquadrare la foto del gruppo ----------
   Prima di caricare l'immagine del gruppo si sceglie cosa tenere: si trascina la foto e si ingrandisce
   (cursore, rotella del mouse o due dita). Il cerchio mostra come verrà l'avatar. Esce un quadrato di 640 px. */
function ritagliaFoto(sorgente){
  return new Promise(async fine => {
    let im;
    try{ im = await decodifica(sorgente); }catch(e){ toast('Non riesco a leggere l’immagine.'); fine(null); return; }
    const [w, h] = lato(im), L = 280, base = L / Math.min(w, h);
    let z = 1, x = 0, y = 0, chiuso = false;
    const v = document.createElement('div'); v.className = 'velo scuro';
    v.innerHTML = '<div class="foglio ritaglio" role="dialog" aria-label="Inquadra la foto"><div class="foglio-t">Inquadra la foto</div>'+
      '<div class="foglio-c"><div class="rit-area"><canvas width="'+(L * 2)+'" height="'+(L * 2)+'"></canvas><span class="rit-cerchio"></span></div>'+
      '<p class="rit-aiuto">Trascina per spostare, usa il cursore per ingrandire.</p>'+
      '<label class="rit-zoom"><span aria-hidden="true">−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Ingrandisci"><span aria-hidden="true">+</span></label></div>'+
      '<div class="foglio-f"><button class="btn" data-b="no">Annulla</button><button class="btn pieno" data-b="ok">Usa questa foto</button></div></div>';
    document.body.appendChild(v);
    const cv = v.querySelector('canvas'), cx = cv.getContext('2d'), zoom = v.querySelector('input[type=range]');
    const misure = () => { const s = base * z, dw = w * s, dh = h * s;
      x = Math.max(-(dw - L) / 2, Math.min((dw - L) / 2, x)); y = Math.max(-(dh - L) / 2, Math.min((dh - L) / 2, y));
      return {dw, dh, dx: L / 2 - dw / 2 + x, dy: L / 2 - dh / 2 + y}; };
    const disegna = () => { const m = misure(); cx.setTransform(2, 0, 0, 2, 0, 0); cx.clearRect(0, 0, L, L); cx.drawImage(im, m.dx, m.dy, m.dw, m.dh); };
    const metti = nz => { z = Math.max(1, Math.min(4, nz)); zoom.value = z; disegna(); };
    disegna();
    zoom.addEventListener('input', () => metti(+zoom.value));
    /* trascinare (uno o due dita: con due si ingrandisce) */
    const dita = new Map(); let dist0 = 0, z0 = 1;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); dita.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if(dita.size === 2){ const [a, b] = [...dita.values()]; dist0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = z; } });
    cv.addEventListener('pointermove', e => {
      const p = dita.get(e.pointerId); if(!p) return;
      if(dita.size === 1){ x += e.clientX - p.x; y += e.clientY - p.y; }
      dita.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if(dita.size === 2 && dist0){ const [a, b] = [...dita.values()]; metti(z0 * Math.hypot(a.x - b.x, a.y - b.y) / dist0); } else disegna();
    });
    const via = e => { dita.delete(e.pointerId); if(dita.size < 2) dist0 = 0; };
    cv.addEventListener('pointerup', via); cv.addEventListener('pointercancel', via);
    cv.addEventListener('wheel', e => { e.preventDefault(); metti(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, {passive: false});
    const chiudi = async ok => {
      if(chiuso) return; chiuso = true; window.removeEventListener('keydown', tasto, true);
      if(!ok){ v.remove(); fine(null); return; }
      const m = misure(), N = 640, k = N / L, out = document.createElement('canvas'); out.width = out.height = N;
      const o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, N, N); o.drawImage(im, m.dx * k, m.dy * k, m.dw * k, m.dh * k);
      v.remove(); fine(await versoBlob(out, 'image/jpeg', .88));
    };
    const tasto = e => { if(e.key !== 'Escape' && e.key !== 'Enter') return; e.stopPropagation(); e.preventDefault(); chiudi(e.key === 'Enter'); };
    window.addEventListener('keydown', tasto, true);
    v.addEventListener('click', e => { if(e.target === v) return chiudi(false); const b = e.target.closest('[data-b]'); if(b) chiudi(b.dataset.b === 'ok'); });
  });
}
