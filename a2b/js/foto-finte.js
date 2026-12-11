/* Hey U! · le «foto» dei profili di prova: disegni generati al volo (ritratti senza volto, paesaggi, città…).
 * Un riferimento come "gen:ritratto:12" diventa sempre lo stesso disegno. Nessuna foto di persone vere. */
(function () {
  'use strict';
  const A = window.A2B = window.A2B || {};
  const cache = new Map();

  function caso(seme) {
    let s = (Math.abs(seme) * 16807 + 11) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function tono(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map((c) => c.toString(16).padStart(2, '0')).join('');
  }
  const PELLI = ['#f6d3b8', '#eab995', '#d79c74', '#b97a55', '#8d5a3b', '#6a412a', '#f1c7a7', '#c58b62'];
  const CAPELLI = ['#1f1a17', '#3b2a20', '#5a3b26', '#8a5a2b', '#c08a4a', '#d9b56c', '#8c8c8c', '#a33a2a', '#2c2a44'];
  const SFONDI = [['#ffb199', '#ff6f61'], ['#a7e3d0', '#4fb594'], ['#cfc8ff', '#8a80ee'], ['#ffe08f', '#f2a31b'],
    ['#a8d8ff', '#4f9ee3'], ['#f8c4dc', '#de6fa2'], ['#dbe8a6', '#93b843'], ['#ffd1ab', '#ee8442']];
  const VESTITI = ['#2d3047', '#e4572e', '#17a8a5', '#f2b705', '#5f9e3a', '#7b4b94', '#f4f1de', '#1f6f8b', '#d1495b', '#3d405b'];

  function svg(corpo, difs) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice"><defs>' + (difs || '') + '</defs>' + corpo + '</svg>';
  }
  const grad = (id, a, b, x2, y2) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x2 || 0) + '" y2="' + (y2 == null ? 1 : y2) + '"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';

  function ritratto(seme) {
    const r = caso(seme * 7919 + 3);
    const scegli = (a) => a[Math.floor(r() * a.length)];
    const sf = scegli(SFONDI), pelle = scegli(PELLI), cap = scegli(CAPELLI), vest = scegli(VESTITI);
    const ombra = tono(pelle, -0.14), capO = tono(cap, 0.12);
    const stile = Math.floor(r() * 6);
    let dietro = '', davanti = '';
    const ciuffo = 'M186 372 C 178 262, 236 214, 300 214 C 366 214, 424 262, 414 372 C 402 304, 362 276, 300 278 C 246 278, 200 304, 186 372 Z';
    if (stile === 0) davanti = '<path d="' + ciuffo + '" fill="' + cap + '"/>';
    if (stile === 1) {
      dietro = '<path d="M172 390 C 156 252, 226 200, 300 200 C 378 200, 448 252, 428 390 L 452 660 C 404 690, 196 690, 148 660 Z" fill="' + cap + '"/>';
      davanti = '<path d="M186 380 C 176 260, 236 210, 300 210 C 370 210, 426 262, 414 380 C 398 300, 340 262, 262 286 C 228 300, 200 330, 186 380 Z" fill="' + cap + '"/>';
    }
    if (stile === 2) davanti = '<circle cx="300" cy="204" r="50" fill="' + cap + '"/><circle cx="286" cy="192" r="14" fill="' + capO + '" opacity=".5"/><path d="' + ciuffo + '" fill="' + cap + '"/>';
    if (stile === 3) {
      let c = '';
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * (1.04 + i * 0.077);
        c += '<circle cx="' + (300 + Math.cos(a) * 118).toFixed(1) + '" cy="' + (356 + Math.sin(a) * 142).toFixed(1) + '" r="' + (34 + r() * 10).toFixed(1) + '" fill="' + cap + '"/>';
      }
      davanti = c + '<path d="M200 330 C 220 270, 380 270, 400 330 C 380 300, 220 300, 200 330 Z" fill="' + cap + '"/>';
    }
    if (stile === 4) davanti = '<path d="' + ciuffo + '" fill="' + cap + '" opacity=".55"/>';
    if (stile === 5) {
      dietro = '<path d="M176 400 C 166 260, 230 204, 300 204 C 372 204, 436 260, 424 400 L 430 500 C 390 520, 210 520, 170 500 Z" fill="' + cap + '"/>';
      davanti = '<path d="M188 338 C 188 250, 242 212, 300 212 C 362 212, 414 250, 412 338 Z" fill="' + cap + '"/>';
    }
    const occhiali = r() < 0.28 ? '<g fill="none" stroke="' + tono(cap, -0.3) + '" stroke-width="7"><circle cx="258" cy="380" r="28"/><circle cx="342" cy="380" r="28"/><path d="M286 378 h28"/></g>' : '';
    const corpo =
      '<rect width="600" height="800" fill="url(#s)"/>' +
      '<circle cx="300" cy="340" r="236" fill="#fff" opacity=".16"/>' +
      dietro +
      '<path d="M84 800 C 92 650, 186 596, 300 596 C 414 596, 508 650, 516 800 Z" fill="' + vest + '"/>' +
      '<path d="M84 800 C 92 650, 186 596, 300 596 L 300 800 Z" fill="#fff" opacity=".07"/>' +
      '<path d="M252 470 h96 v126 c-24 30 -72 30 -96 0 z" fill="' + ombra + '"/>' +
      '<path d="M246 596 Q 300 660 354 596" fill="none" stroke="' + tono(vest, -0.25) + '" stroke-width="12" stroke-linecap="round"/>' +
      '<ellipse cx="192" cy="392" rx="17" ry="27" fill="' + pelle + '"/><ellipse cx="408" cy="392" rx="17" ry="27" fill="' + ombra + '"/>' +
      '<ellipse cx="300" cy="372" rx="110" ry="132" fill="' + pelle + '"/>' +
      '<path d="M300 240 C 372 240, 410 300, 410 372 C 410 450, 368 504, 300 504 C 352 470, 372 420, 370 372 C 368 310, 344 262, 300 240 Z" fill="' + ombra + '" opacity=".55"/>' +
      '<circle cx="248" cy="430" r="22" fill="#ff8a7a" opacity=".22"/><circle cx="352" cy="430" r="22" fill="#ff8a7a" opacity=".18"/>' +
      davanti + occhiali;
    return svg(corpo, grad('s', sf[0], sf[1]));
  }

  function monti(seme) {
    const r = caso(seme * 31 + 7);
    const cieli = [['#ffd6a5', '#ff8fab'], ['#bde0fe', '#a2d2ff'], ['#ffc8dd', '#cdb4db'], ['#caf0f8', '#90e0ef']];
    const c = cieli[Math.floor(r() * cieli.length)];
    const base = ['#6d597a', '#355070', '#2a6f97', '#52796f'][Math.floor(r() * 4)];
    const y = (v) => Math.round(v + (r() - 0.5) * 70);
    const corpo =
      '<rect width="600" height="800" fill="url(#c)"/>' +
      '<circle cx="' + Math.round(150 + r() * 300) + '" cy="250" r="74" fill="#fff8e1" opacity=".92"/>' +
      '<path d="M0 ' + y(520) + ' L110 ' + y(360) + ' L210 ' + y(450) + ' L330 ' + y(290) + ' L460 ' + y(430) + ' L600 ' + y(350) + ' V800 H0Z" fill="' + tono(base, 0.45) + '"/>' +
      '<path d="M0 ' + y(610) + ' L150 ' + y(470) + ' L270 ' + y(560) + ' L390 ' + y(450) + ' L520 ' + y(560) + ' L600 ' + y(520) + ' V800 H0Z" fill="' + tono(base, 0.18) + '"/>' +
      '<path d="M0 700 C 160 ' + y(640) + ', 320 ' + y(700) + ', 600 ' + y(640) + ' V800 H0Z" fill="' + base + '"/>';
    return svg(corpo, grad('c', c[0], c[1]));
  }

  function mare(seme) {
    const r = caso(seme * 53 + 5);
    const sera = r() < 0.5;
    const cielo = sera ? ['#ffb347', '#ff6f91'] : ['#9be7ff', '#e0f7ff'];
    const acqua = sera ? ['#c3527a', '#3b1f4f'] : ['#29a6d9', '#0b4f7a'];
    let righe = '';
    for (let i = 0; i < 9; i++) {
      const yy = 500 + i * 30 + r() * 10, w = 40 + r() * 120, x = 300 - w / 2 + (r() - 0.5) * 80;
      righe += '<rect x="' + x.toFixed(0) + '" y="' + yy.toFixed(0) + '" width="' + w.toFixed(0) + '" height="5" rx="2.5" fill="#fff" opacity="' + (0.5 - i * 0.04).toFixed(2) + '"/>';
    }
    const bx = 120 + r() * 340;
    const corpo =
      '<rect width="600" height="800" fill="url(#c)"/>' +
      '<circle cx="300" cy="' + (sera ? 470 : 230) + '" r="' + (sera ? 96 : 64) + '" fill="#fffbe6" opacity=".95"/>' +
      '<rect y="470" width="600" height="330" fill="url(#a)"/>' + righe +
      '<path d="M' + bx.toFixed(0) + ' 466 l40 -90 v90 z" fill="#fff"/><path d="M' + (bx - 22).toFixed(0) + ' 470 h80 l-12 16 h-56 z" fill="' + tono(acqua[1], -0.2) + '"/>';
    return svg(corpo, grad('c', cielo[0], cielo[1]) + grad('a', acqua[0], acqua[1]));
  }

  function citta(seme) {
    const r = caso(seme * 97 + 1);
    let palazzi = '', finestre = '';
    let x = -10;
    while (x < 600) {
      const w = 60 + r() * 70, h = 220 + r() * 300, col = ['#2b2d42', '#3d3b5c', '#463f5e', '#31394f'][Math.floor(r() * 4)];
      palazzi += '<rect x="' + x.toFixed(0) + '" y="' + (800 - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="' + col + '"/>';
      for (let fy = 800 - h + 22; fy < 760; fy += 34) {
        for (let fx = x + 12; fx < x + w - 16; fx += 22) {
          if (r() < 0.42) finestre += '<rect x="' + fx.toFixed(0) + '" y="' + fy.toFixed(0) + '" width="10" height="14" fill="#ffd166" opacity="' + (0.55 + r() * 0.45).toFixed(2) + '"/>';
        }
      }
      x += w + 4;
    }
    const corpo = '<rect width="600" height="800" fill="url(#c)"/><circle cx="' + (120 + r() * 360).toFixed(0) + '" cy="170" r="46" fill="#fef6e4"/>' + palazzi + finestre;
    return svg(corpo, grad('c', '#1d2b53', '#7e5aa6'));
  }

  function foglie(seme) {
    const r = caso(seme * 13 + 17);
    const fondo = ['#f6e7cb', '#e9f5db', '#fde2e4', '#e2ece9'][Math.floor(r() * 4)];
    let f = '';
    for (let i = 0; i < 7; i++) {
      const cx = r() * 600, cy = r() * 800, rot = Math.floor(r() * 360), s = 0.8 + r() * 0.9;
      const verde = ['#2d6a4f', '#40916c', '#52b788', '#1b4332'][Math.floor(r() * 4)];
      f += '<g transform="translate(' + cx.toFixed(0) + ' ' + cy.toFixed(0) + ') rotate(' + rot + ') scale(' + s.toFixed(2) + ')">' +
        '<ellipse rx="70" ry="150" fill="' + verde + '"/><path d="M0 -150 V150" stroke="' + tono(verde, 0.35) + '" stroke-width="5"/>' +
        '<path d="M0 -60 L50 -100 M0 0 L56 -40 M0 60 L50 20 M0 -60 L-50 -100 M0 0 L-56 -40 M0 60 L-50 20" stroke="' + tono(verde, 0.25) + '" stroke-width="4"/></g>';
    }
    return svg('<rect width="600" height="800" fill="' + fondo + '"/>' + f);
  }

  function caffe(seme) {
    const r = caso(seme * 71 + 9);
    const tavolo = ['#c9a27e', '#e8d5b7', '#a3b18a', '#d4a5a5'][Math.floor(r() * 4)];
    const cx = 260 + r() * 80, cy = 380 + r() * 60;
    const corpo =
      '<rect width="600" height="800" fill="' + tavolo + '"/>' +
      '<g opacity=".12" stroke="#000" stroke-width="3">' + [0, 1, 2, 3, 4, 5].map((i) => '<path d="M0 ' + (i * 150 + 40) + ' C 200 ' + (i * 150 + 10) + ', 400 ' + (i * 150 + 70) + ', 600 ' + (i * 150 + 30) + '"/>').join('') + '</g>' +
      '<ellipse cx="' + (cx + 14) + '" cy="' + (cy + 18) + '" rx="190" ry="190" fill="#000" opacity=".12"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="182" fill="#fbfaf7"/><circle cx="' + cx + '" cy="' + cy + '" r="150" fill="#efece6"/>' +
      '<path d="M' + (cx + 118) + ' ' + (cy - 30) + ' c 70 -10, 80 70, 6 70" fill="none" stroke="#fbfaf7" stroke-width="26"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="112" fill="#fbfaf7"/><circle cx="' + cx + '" cy="' + cy + '" r="96" fill="#5b3a29"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="74" fill="#c08552"/>' +
      '<path d="M' + (cx - 30) + ' ' + (cy - 10) + ' q30 -40 60 0 q-30 40 -60 0" fill="#f3e1c7" opacity=".9"/>';
    return svg(corpo);
  }

  function iniziali(nome, seme) {
    const r = caso(seme || 1);
    const sf = SFONDI[Math.floor(r() * SFONDI.length)];
    const t = (nome || '?').trim().split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
      .replace(/[&<>"']/g, '');
    return svg('<rect width="600" height="800" fill="url(#s)"/><text x="300" y="470" text-anchor="middle" font-family="Outfit, system-ui, sans-serif" font-weight="700" font-size="240" fill="#fff" opacity=".92">' + t + '</text>', grad('s', sf[0], sf[1]));
  }

  const TIPI = { ritratto: ritratto, monti: monti, mare: mare, citta: citta, foglie: foglie, caffe: caffe };
  const comeUrl = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);

  A.FotoFinte = {
    url: function (rif) {
      if (cache.has(rif)) return cache.get(rif);
      const p = String(rif).split(':');
      const fai = TIPI[p[1]];
      const u = comeUrl(fai ? fai(parseInt(p[2], 10) || 1) : iniziali('?', 1));
      cache.set(rif, u);
      return u;
    },
    iniziali: function (nome, seme) {
      const k = 'ini:' + nome + ':' + seme;
      if (!cache.has(k)) cache.set(k, comeUrl(iniziali(nome, seme)));
      return cache.get(k);
    },
    tipi: Object.keys(TIPI)
  };
})();
