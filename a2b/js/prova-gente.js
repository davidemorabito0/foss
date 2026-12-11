/* Hey U! · la gente della modalità prova
 * Persone inventate, valutazioni, chat già avviate e qualche blocco, per vedere subito l'app «piena».
 * Ogni volta che si ricomincia la prova si ricrea tutto uguale (cambiano solo gli identificativi). */
(function () {
  'use strict';
  const M = window.A2BMotore;
  if (!M) return;

  function caso(seme) { // numeri «a caso» ma sempre uguali
    let a = seme >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // nome, età, genere (m = maschio, f = femmina, a = altro), voto medio che riceve, ultimo accesso (minuti fa), descrizione, foto
  const GENTE = [
    ['Giulia', 27, 'f', 7.8, 1, 'Fotografa per lavoro, curiosa per scelta. Matrimoni, concerti e ogni tanto qualche ritratto. Cerco persone con cui parlare di viaggi, libri e cibo buono.', ['ritratto:41', 'mare:7', 'caffe:3']],
    ['Marco', 30, 'm', 6.9, 55, 'Ingegnere di giorno, chitarrista la sera. Mi piacciono le conversazioni lunghe e il caffè corto.', ['ritratto:12', 'citta:4']],
    ['Sam', 26, 'a', 8.2, 30, 'Illustratore. Disegno ovunque, anche sui tovaglioli dei bar. Se mi racconti una storia, te la disegno.', ['ritratto:23', 'foglie:5', 'caffe:8']],
    ['Luca', 28, 'm', 7.5, 18, 'Cuoco in un piccolo ristorante sui Navigli. Corro la mattina presto e cucino la sera tardi. Milano, ma il cuore è al mare.', ['ritratto:34', 'mare:11']],
    ['Sara', 31, 'f', 8.6, 12, 'Medico in pronto soccorso. Quando stacco voglio solo risate, musica e una pizza fatta bene.', ['ritratto:45', 'monti:6', 'citta:9']],
    ['Federico', 38, 'm', 2.6, 20, 'Imprenditore. Mi piacciono le persone dirette. Scrivimi.', ['ritratto:56', 'citta:13']],
    ['Chiara', 24, 'f', 9.1, 40, "Studio architettura al Politecnico. Amo le città di notte, i mercatini della domenica e chi sa ascoltare.", ['ritratto:67', 'citta:2', 'foglie:12', 'caffe:21']],
    ['Matteo', 25, 'm', 6.2, 75, 'Barista, collezionista di vinili e di serie TV mai finite.', ['ritratto:78', 'caffe:14']],
    ['Alex', 29, 'a', 7.9, 70, 'Sviluppo videogiochi. Parliamo di tutto, tranne che di calcio.', ['ritratto:89', 'citta:17', 'monti:18']],
    ['Martina', 29, 'f', 5.4, 900, 'Insegnante di yoga. Ritmi lenti, idee chiare.', ['ritratto:91', 'foglie:19']],
    ['Simone', 34, 'm', 3.9, 1400, 'Viaggio spesso per lavoro, cerco persone del posto che mi consiglino dove andare.', ['ritratto:102', 'mare:22']],
    ['Noa', 24, 'a', 8.8, 25, 'Musicista: suono il violoncello e ascolto di tutto, dal barocco alla techno.', ['ritratto:113', 'monti:24', 'foglie:25']],
    ['Elena', 35, 'f', 7.1, 130, 'Avvocata, lettrice compulsiva, pessima cuoca. Consigliami un libro e ti dirò chi sei.', ['ritratto:124', 'caffe:26']],
    ['Alessandro', 27, 'm', 8.0, 160, "Fisioterapista. Montagna d'estate, montagna d'inverno.", ['ritratto:135', 'monti:27', 'monti:28']],
    ['Francesca', 26, 'f', 6.6, 260, 'Lavoro nel marketing, vivo di podcast, passeggiate e aperitivi al tramonto.', ['ritratto:146', 'mare:29']],
    ['Robin', 31, 'a', 7.4, 200, 'Fotografia analogica, piante ovunque e cucina vegetale.', ['ritratto:157', 'foglie:31', 'caffe:32']],
    ['Lorenzo', 23, 'm', 5.9, 600, 'Studente di economia. Basket, amici, pizza. In quest’ordine, più o meno.', ['ritratto:168', 'citta:33']],
    ['Valentina', 33, 'f', 8.3, 95, 'Chef. Se mi scrivi, preparati a parlare di cibo per ore.', ['ritratto:179', 'caffe:34', 'mare:35']],
    ['Giorgio', 41, 'm', 4.6, 2100, 'Due figli, tanta voglia di ricominciare a conoscere gente nuova.', ['ritratto:181', 'monti:36']],
    ['Alice', 22, 'f', 7.0, 330, 'Studio lingue: ne parlo quattro e mezzo. Cerco qualcuno con cui esercitare la quinta.', ['ritratto:192', 'citta:37']],
    ['Eli', 27, 'a', 6.4, 420, 'Ciclista urbano, lettore di fumetti, sempre con una borraccia in mano.', ['ritratto:203', 'monti:38']],
    ['Nicola', 36, 'm', 1.9, 5000, 'Scrivimi e vediamo.', ['ritratto:214']]
  ];

  const COMMENTI = [
    [ // 9-10
      'Persona splendida, conversazione naturale dal primo messaggio.',
      'Gentilezza rara. Ci siamo visti per un caffè ed è stato tutto molto piacevole.',
      'Tante cose da raccontare e grande rispetto. Consigliatissimo.',
      'Puntualità, educazione e un sacco di risate.',
      'Una delle chiacchierate più belle che ho fatto qui.',
      'Profilo sincero: esattamente come nelle foto.',
      'Risponde con calma e ascolta davvero. Raro.'
    ],
    [ // 7-8
      'Piacevole, anche se a volte ci mette un po’ a rispondere.',
      'Conversazione interessante e modi educati.',
      'Tutto tranquillo, chiacchierata leggera e divertente.',
      'Gentilezza e rispetto dei tempi. Ci risentiremo.',
      'Bella energia, ottima compagnia per un aperitivo.',
      'Un po’ di timidezza all’inizio, poi tutto benissimo.'
    ],
    [ // 5-6
      'Niente di speciale, conversazione un po’ piatta.',
      'Risposte brevi, non si capisce molto l’interesse.',
      'Cortesia nella norma, ma poca voglia di parlare.',
      'Ci siamo scritti un paio di giorni, poi silenzio.',
      'A volte un po’ di distrazione, ma nel complesso ok.'
    ],
    [ // 3-4
      'Messaggi insistenti dopo poche ore.',
      'Foto poco fedeli alla realtà.',
      'Tono troppo diretto per i miei gusti.',
      'Atteggiamento cambiato appena ho detto di no.',
      'Poca educazione nelle risposte.'
    ],
    [ // 1-2
      'Insistenza pesante, ho dovuto bloccare.',
      'Messaggi sgradevoli. Da evitare.',
      'Non accetta un no come risposta.',
      'Linguaggio offensivo dopo due messaggi.'
    ]
  ];
  const fascia = (v) => (v >= 9 ? 0 : v >= 7 ? 1 : v >= 5 ? 2 : v >= 3 ? 3 : 4);
  // commenti che raccontano un incontro di persona
  const DAL_VIVO = /visti|caffè|Puntualità|nelle foto|Foto poco|aperitivo|compagnia/;
  // A = cerca e scrive per prima; B = si fa trovare e risponde
  const B = ['Giulia', 'Sara', 'Chiara', 'Matteo', 'Alex', 'Valentina', 'Martina', 'Noa', 'Elena', 'Francesca', 'Alice'];
  const ruoloDi = (n) => (B.indexOf(n) >= 0 ? 'b' : 'a');
  // tutto su Milano: ognuno ha la sua zona
  const ZONA = { Giulia: 'Isola e Garibaldi', Luca: 'Navigli e Porta Genova', Chiara: 'Città Studi e Lambrate', Sara: 'Centro', Marco: 'Porta Romana e Corvetto', Federico: 'San Siro e De Angeli', Valentina: 'Bicocca e Niguarda', Alice: 'Navigli e Porta Genova', Alessandro: 'Fuori Milano', Matteo: 'Centro' };
  const LAVORO = {
    Giulia: 'Libero professionista', Marco: 'Dipendente', Sam: 'Libero professionista', Luca: 'Dipendente', Sara: 'Dipendente',
    Federico: 'Imprenditore', Chiara: 'Studente', Matteo: 'Dipendente', Alex: 'Dipendente', Martina: 'Libero professionista',
    Simone: 'Dipendente', Noa: 'Libero professionista', Elena: 'Libero professionista', Alessandro: 'Libero professionista',
    Francesca: 'Dipendente', Robin: 'Libero professionista', Lorenzo: 'Studente', Valentina: 'Dipendente', Giorgio: 'In cerca di lavoro',
    Alice: 'Studente', Eli: 'Dipendente', Nicola: 'In cerca di lavoro'
  };

  M.semina = function (db) {
    const r = caso(20261211);
    const ADESSO = Date.now();
    const fa = (min) => new Date(ADESSO - Math.round(min * 60000)).toISOString();
    const menoGiorni = (iso, g) => new Date(new Date(iso).getTime() - g * 86400000).toISOString();
    const valore = (nome) => (db.valori.find((v) => v.nome.toLowerCase() === nome) || {}).id;
    const GEN = { m: valore('maschio'), f: valore('femmina'), a: valore('altro') };
    const voce = function (gruppo, nome) {
      const f = db.filtri.find((x) => x.nome === gruppo);
      const v = f && db.valori.find((x) => x.filtro_id === f.id && x.nome === nome);
      return v ? v.id : null;
    };
    const pesca = (elenco) => elenco[Math.floor(r() * elenco.length)];
    const uid = () => {
      if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
      let s = '';
      for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
      return s.slice(0, 8) + '-' + s.slice(8, 12) + '-4' + s.slice(13, 16) + '-a' + s.slice(17, 20) + '-' + s.slice(20);
    };

    // persone
    const P = {};
    GENTE.forEach(function (g) {
      const id = uid();
      const creato = fa(60 * 24 * (20 + r() * 100));
      db.utenti.push({ id: id, email: g[0].toLowerCase() + '@a2b.prova', created_at: creato });
      db.profili[id] = {
        id: id, nome: g[0], ruolo: ruoloDi(g[0]), lingua: 'it', anno: (r(), new Date().getFullYear() - g[1]), descrizione: g[5], // r(): la sequenza casuale resta quella di sempre
        foto: g[6].map((f, i, t) => (t.length > 2 && i === t.length - 1 ? 'arte-' : '') + 'gen:' + f), ricerca: [], visibile: true, sospeso: g[0] === 'Nicola', completo: true,
        creato_il: creato, aggiornato_il: fa(60 * 24 * (2 + r() * 15)), ultimo_accesso: fa(g[4])
      };
      if (GEN[g[2]]) db.pf.push([id, GEN[g[2]]]);
      // le altre caratteristiche (filtri provvisori), sempre uguali a ogni nuova prova
      const alto = g[2] === 'm' ? ['170–179 cm', '180–189 cm', '180–189 cm', '190 cm e più'] : ['Meno di 160 cm', '160–169 cm', '160–169 cm', '170–179 cm'];
      const peso = g[2] === 'm' ? ['70–84 kg', '70–84 kg', '85–99 kg', '100 kg e più'] : ['Meno di 55 kg', '55–69 kg', '55–69 kg', '70–84 kg'];
      const scelte = [
        ['Zona', ZONA[g[0]] || pesca(['Centro', 'Navigli e Porta Genova', 'Isola e Garibaldi', 'Città Studi e Lambrate', 'Porta Romana e Corvetto', 'San Siro e De Angeli', 'Bicocca e Niguarda', 'Fuori Milano'])],
        ['Altezza', pesca(alto)], ['Peso', pesca(peso)],
        ['Occhi', pesca(['Castani', 'Castani', 'Azzurri', 'Verdi', 'Grigi'])],
        ['Capelli', pesca(['Neri', 'Castani', 'Castani', 'Biondi', 'Rossi', 'Grigi o bianchi', 'Rasati'])],
        ['Studi', LAVORO[g[0]] === 'Studente' ? 'Diploma' : pesca(['Diploma', 'Laurea', 'Laurea', 'Dottorato', 'Licenza media'])],
        ['Lavoro', LAVORO[g[0]]], ['Fumo', pesca(['Non fumo', 'Non fumo', 'Ogni tanto', 'Fumo'])],
        ['Lingue', 'Italiano']
      ];
      ['Inglese', 'Spagnolo', 'Francese', 'Tedesco'].forEach(function (l, i) { if (r() < [0.7, 0.25, 0.2, 0.1][i]) scelte.push(['Lingue', l]); });
      scelte.forEach(function (x) { const v = voce(x[0], x[1]); if (v && !db.pf.some((y) => y[0] === id && y[1] === v)) db.pf.push([id, v]); });
      P[g[0]] = { id: id, media: g[3] };
    });
    const admin = uid();
    db.utenti.push({ id: admin, email: 'admin@a2b.prova', created_at: fa(60 * 24 * 130) });
    db.admin.push(admin);
    // le ultime ricerche delle A: servono alla «vetrina» delle B (cosa cercano di più)
    const cerca = (n, voci) => { db.profili[P[n].id].ricerca = voci.filter((x) => x != null).sort((x, y) => x - y); };
    cerca('Simone', [GEN.f]);
    cerca('Federico', [GEN.f]);
    cerca('Luca', [GEN.f, GEN.a]);
    cerca('Nicola', [GEN.f, voce('Zona', 'Isola e Garibaldi'), voce('Lingue', 'Inglese')]);
    cerca('Sam', [GEN.f, GEN.a, voce('Lingue', 'Inglese')]);
    cerca('Alessandro', [GEN.f, voce('Fumo', 'Non fumo'), voce('Altezza', '160–169 cm')]);
    cerca('Robin', [GEN.a, voce('Zona', 'Navigli e Porta Genova')]);
    cerca('Lorenzo', [GEN.f, voce('Studi', 'Laurea'), voce('Fumo', 'Non fumo')]);
    cerca('Giorgio', [GEN.f, voce('Zona', 'Centro'), voce('Lingue', 'Inglese')]);
    cerca('Eli', [voce('Lingue', 'Inglese'), voce('Fumo', 'Non fumo')]);

    // valutazioni ricevute (Giulia non ne dà a caso: le sue sono quelle qui sotto)
    const nomi = Object.keys(P);
    const voti = [];
    nomi.forEach(function (n) {
      // si votano solo A e B che si sono scritte: mai due A o due B
      const altri = nomi.filter((x) => x !== n && x !== 'Giulia' && ruoloDi(x) !== ruoloDi(n));
      for (let i = altri.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = altri[i]; altri[i] = altri[j]; altri[j] = t; }
      const quanti = n === 'Nicola' ? 8 : 3 + Math.floor(r() * 6); // non tutti si conoscono: restano B mai contattate
      const usati = {};
      altri.slice(0, quanti).forEach(function (a) {
        const scarto = (r() + r() + r() - 1.5) * 2.4;
        const voto = Math.max(1, Math.min(10, Math.round(P[n].media + scarto)));
        let commento = '';
        if (r() < 0.62) {
          const elenco = COMMENTI[fascia(voto)];
          for (let k = 0; k < 4 && !commento; k++) {
            const c = elenco[Math.floor(r() * elenco.length)];
            if (!usati[c]) { usati[c] = true; commento = c; }
          }
        }
        const quando = fa(60 * 24 * (0.3 + r() * 55));
        const contatto = DAL_VIVO.test(commento) || (!commento && r() < 0.35) ? 'dal_vivo' : 'chat';
        voti.push({ autore: P[a].id, destinatario: P[n].id, voto: voto, commento: commento, contatto: contatto, creato_il: quando, aggiornato_il: quando });
      });
    });
    voti.push({ autore: P.Giulia.id, destinatario: P.Luca.id, voto: 8, commento: 'Ironia e rispetto: chiacchierata davvero piacevole.', contatto: 'chat', creato_il: fa(1400), aggiornato_il: fa(1400) });
    voti.sort((x, y) => (x.creato_il < y.creato_il ? -1 : 1)).forEach(function (v) { v.id = ++db.seq.valutazione; db.valutazioni.push(v); });

    // contatti: si vota solo chi si è conosciuto, quindi ogni voto viene da un contatto (chat di settimane fa)
    function contatto(x, y, quando) {
      const k = x < y ? [x, y] : [y, x];
      const c = db.contatti.find((z) => z.a === k[0] && z.b === k[1]);
      if (!c) db.contatti.push({ a: k[0], b: k[1], creato_il: quando });
      else if (quando < c.creato_il) c.creato_il = quando;
    }
    voti.forEach(function (v) { contatto(v.autore, v.destinatario, menoGiorni(v.creato_il, 2)); });

    // swipe: solo le A scelgono, e solo tra le B (più cuori a chi ha voti alti). Marco ne ha già fatti alcuni.
    const scelta = (a, b, tipo, min) => db.scelte.push({ autore: P[a].id, destinatario: P[b].id, tipo: tipo, creato_il: fa(min) });
    scelta('Marco', 'Sara', 'preferito', 3000);
    scelta('Marco', 'Alice', 'preferito', 2500);
    scelta('Marco', 'Elena', 'scartato', 2400);
    nomi.forEach(function (n) {
      if (n === 'Marco' || ruoloDi(n) !== 'a') return;
      nomi.filter((x) => ruoloDi(x) === 'b' && r() < 0.3).forEach(function (x) {
        scelta(n, x, r() * 10 < P[x].media ? 'preferito' : 'scartato', 60 * 24 * (1 + r() * 20));
      });
    });

    // chat
    function chat(da, a, stato, messaggi, letti) {
      const c = { id: ++db.seq.chat, da: P[da].id, a: P[a].id, stato: stato, creata_il: fa(messaggi[0][2]), accettata_il: null };
      db.chat.push(c);
      messaggi.forEach(function (m) {
        // [chi, testo, minuti fa, tipo (testo · gif · effimero), secondi]
        db.messaggi.push({ id: ++db.seq.messaggio, chat_id: c.id, autore: P[m[0]].id, testo: m[1], nascosto: false,
          tipo: m[3] || 'testo', secondi: m[3] === 'effimero' ? m[4] : null, visto_il: null, svanito: false, creato_il: fa(m[2]) });
      });
      if (stato === 'attiva') {
        const risposta = messaggi.find((m) => m[0] === a);
        c.accettata_il = fa(risposta ? risposta[2] : messaggi[0][2]);
        contatto(c.da, c.a, c.accettata_il);
      }
      Object.keys(letti).forEach(function (n) { db.letture.push({ chat_id: c.id, utente: P[n].id, letto_fino: fa(letti[n]) }); });
      return c;
    }
    chat('Luca', 'Giulia', 'attiva', [
      ['Luca', 'Ciao Giulia! Ho visto la foto del mare: è Polignano? 🌊', 2880],
      ['Giulia', 'Ciao! Quasi: è Monopoli, poco più giù 😄 Tu sei di lì?', 2860],
      ['Luca', 'Magari! Sono di Milano, ma appena posso scappo in Puglia.', 2850],
      ['Giulia', 'Ti capisco benissimo. Che fai di bello nella vita?', 1500],
      ['Luca', 'Faccio il cuoco in un piccolo ristorante sui Navigli. E tu fotografi per lavoro, giusto?', 1490],
      ['Giulia', 'Sì! Matrimoni, eventi e ogni tanto qualche ritratto.', 1480],
      ['Giulia', 'gen:gif:risata', 1479, 'gif'],
      ['Luca', 'Allora prima o poi mi devi fare una foto decente: le mie sono tutte storte 😅', 35],
      ['Luca', 'Te lo dico in segreto: il tiramisù del ristorante lo compriamo in pasticceria 🤫', 34, 'effimero', 10]
    ], { Luca: 34, Giulia: 1479 });
    chat('Marco', 'Giulia', 'in_attesa', [
      ['Marco', 'Ciao Giulia! Ho visto che fotografi: io ho una vecchia reflex che non so usare 😄 Mi dai qualche consiglio?', 1300]
    ], { Marco: 1300 });
    chat('Federico', 'Giulia', 'in_attesa', [
      ['Federico', 'Ciao, ho visto il tuo profilo. Rispondimi subito, è urgente', 180]
    ], { Federico: 180 });
    chat('Marco', 'Matteo', 'in_attesa', [
      ['Marco', 'Ciao Matteo! Anche io ascolto vinili: qual è l’ultimo che hai comprato?', 600]
    ], { Marco: 600 });
    chat('Simone', 'Sara', 'in_attesa', [
      ['Simone', 'Ciao Sara, sono spesso a Milano per lavoro. Mi consigli un posto tranquillo dove lavorare al computer?', 4000]
    ], { Simone: 4000 });
    chat('Federico', 'Chiara', 'in_attesa', [
      ['Federico', 'Ciao, mi dai il tuo numero? Faccio prima a chiamarti.', 3000]
    ], { Federico: 3000, Chiara: 2990 });
    chat('Alessandro', 'Chiara', 'attiva', [
      ['Alessandro', 'Ciao Chiara! Anche tu in montagna questo weekend?', 2000],
      ['Chiara', 'Ciao! Purtroppo no, ho una consegna all’università 😩', 1950],
      ['Alessandro', 'Allora ti porto una foto dalla cima, per consolarti.', 1940],
      ['Chiara', 'Affare fatto!', 1900]
    ], { Alessandro: 1940, Chiara: 1900 });
    chat('Robin', 'Alex', 'attiva', [
      ['Robin', 'Ciao Alex! Che gioco stai sviluppando adesso?', 700],
      ['Alex', 'Un piccolo gioco di esplorazione con un faro e tanta nebbia. Tu fotografi in pellicola, vero?', 650],
      ['Robin', 'Sì, soprattutto bianco e nero. Mi piacerebbe vedere il tuo faro!', 640]
    ], { Robin: 640, Alex: 650 });
    chat('Eli', 'Valentina', 'in_attesa', [
      ['Eli', 'Ciao Valentina! Mi consigli un ristorante vegetariano in zona?', 240]
    ], { Eli: 240 });
    chat('Nicola', 'Valentina', 'in_attesa', [
      ['Nicola', 'Rispondi.', 5200]
    ], { Nicola: 5200 });

    // blocchi (chi è bloccato non lo sa)
    const blocco = (a, b, min) => db.blocchi.push({ autore: P[a].id, bloccato: P[b].id, creato_il: fa(min) });
    blocco('Sara', 'Simone', 3900);
    blocco('Chiara', 'Federico', 2980);
    blocco('Valentina', 'Nicola', 5100);
    blocco('Sara', 'Federico', 9000);
  };
})();
