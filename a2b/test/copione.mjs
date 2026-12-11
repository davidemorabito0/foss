// Il copione delle prove: gira uguale sul database (Postgres) e sul motore della modalità prova.
// X = adattatore: nuovo(email) → id, rendiAdmin(id), chiama(id, funzione, parametri)
// Ogni controllo dice in italiano cosa deve succedere: se fallisce, si legge subito cosa non va.

export async function copione(X, vero) {
  const errore = async (fai, regola, cosa) => {
    try { await fai(); vero(false, cosa + ' (doveva dare errore)'); }
    catch (e) { vero(regola.test(e.message), cosa + ' → «' + e.message + '»'); }
  };
  const stabile = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.keys(v).sort().reduce((o, kk) => { o[kk] = v[kk]; return o; }, {}) : v));
  const ids = (lista) => lista.map((x) => x.id).sort().join();

  const id = {};
  for (const n of ['giulia', 'marco', 'sam', 'fede', 'luca', 'admin']) id[n] = await X.nuovo(n + '@prova.it');
  await X.rendiAdmin(id.admin);
  const come = (n) => (fn, p) => X.chiama(id[n], fn, p || {});
  const g = come('giulia'), m = come('marco'), s = come('sam'), f = come('fede'), l = come('luca'), a = come('admin');
  // per ora tutte le chat sono protette dal codice 0000: qui lo si spegne, e lo si prova alla fine
  await errore(() => g('admin_codice_chat', { p_codice: null }), /Non autorizzato/, 'solo l\'amministratore cambia il codice di tutte le chat');
  vero((await a('admin_codice_chat', { p_codice: null })).codice_chat === false, 'codice uguale per tutte le chat spento');

  // ---------- filtri ----------
  let filtri = await g('elenco_filtri');
  vero(filtri.map((x) => x.nome).join() === 'Genere,Zona,Altezza,Peso,Occhi,Capelli,Lingue,Studi,Lavoro,Fumo', 'ci sono i 10 filtri di partenza');
  vero(filtri[0].nome === 'Genere' && filtri[0].tipo === 'singolo' && filtri[0].obbligatorio === true && filtri.slice(1).every((x) => !x.obbligatorio),
    'il Genere è a scelta singola e obbligatorio, gli altri facoltativi');
  vero(filtri[6].tipo === 'multiplo' && filtri[6].valori.length === 5, 'le lingue si possono scegliere insieme');
  vero(filtri[0].valori.map((v) => v.nome).join() === 'Maschio,Femmina,Altro', 'il genere è Maschio, Femmina o Altro');
  vero(filtri[0].valori.every((v) => v.descrizione === ''), 'senza nomi di persona accanto');
  const [ANT, SIL, AND] = filtri[0].valori.map((v) => v.id);

  // ---------- profilo ----------
  let io = await g('io_profilo');
  vero(io.completo === false && io.id === id.giulia && io.admin === false, 'appena registrata il profilo è da completare');
  await errore(() => g('valuta', { p_id: id.marco, p_voto: 5 }), /Completa prima/, 'senza profilo completo non si valuta');
  await errore(() => g('richiedi_chat', { p_id: id.marco }), /Completa prima/, 'né si scrive');
  // A = cerca e scrive per prima; B = si fa trovare e risponde. Giulia e Sam sono B; Marco, Fede e Luca sono A.
  await errore(() => g('salva_profilo', { p_nome: 'Giulia', p_anno: 1997, p_valori: [SIL] }), /una A .*o una B/, 'bisogna dire se si è una A o una B');
  await errore(() => g('salva_profilo', { p_nome: 'Giulia', p_anno: 1997, p_valori: [SIL], p_ruolo: 'c' }), /una A .*o una B/, 'solo A o B');
  const base = { p_nome: 'Giulia', p_anno: 1997, p_descrizione: 'Architetta', p_valori: [SIL], p_ruolo: 'b' };
  await errore(() => g('salva_profilo', { ...base, p_anno: 2015 }), /18 anni/, 'chi ha meno di 18 anni non entra');
  await errore(() => g('salva_profilo', { ...base, p_valori: [] }), /Scegli una voce per «Genere»/, 'il genere è obbligatorio');
  await errore(() => g('salva_profilo', { ...base, p_valori: [SIL, AND] }), /una sola voce/, 'una sola voce di genere');
  await errore(() => g('salva_profilo', { ...base, p_valori: [999] }), /Filtro non valido/, 'voci inesistenti rifiutate');
  await errore(() => g('salva_profilo', { ...base, p_nome: '   ' }), /nome/, 'il nome non può essere vuoto');
  await errore(() => g('salva_profilo', { ...base, p_anno: 1899 }), /anno di nascita valido/, 'si chiede solo l\'anno di nascita, e deve essere valido');
  await errore(() => g('salva_profilo', { ...base, p_anno: new Date().getFullYear() - 17 }), /18 anni/, 'solo maggiorenni (dall\'anno)');
  await errore(() => g('salva_profilo', { ...base, p_foto: [id.marco + '/scatto-x.jpg'] }), /Foto non valida/, 'si usano solo foto della propria cartella');
  await errore(() => g('salva_profilo', { ...base, p_foto: [id.giulia + '/x.jpg'] }), /Foto non valida/, 'ogni foto dice se è d\'arte o uno scatto');
  await errore(() => g('salva_profilo', { ...base, p_foto: [id.giulia + '/scatto-v.mp4'] }), /Foto non valida/, 'niente video');
  await errore(() => g('salva_profilo', { ...base, p_foto: [id.giulia + '/arte-a.jpg', id.giulia + '/arte-b.jpg'] }), /una sola foto d.arte/, 'una sola foto d\'arte');
  io = await g('salva_profilo', { ...base, p_nome: '  Giulia ', p_foto: [id.giulia + '/arte-a1.jpg', id.giulia + '/scatto-a2.jpg', id.giulia + '/scatto-a3.jpg'] });
  vero(io.completo && io.nome === 'Giulia' && io.valori.join() === String(SIL) && io.eta >= 29 && io.foto.length === 3 && io.ruolo === 'b', 'profilo di Giulia salvato (una B, una foto d\'arte e due scatti)');
  await errore(() => g('salva_profilo', { ...base, p_ruolo: 'a' }), /una volta sola/, 'A o B non si cambia');
  vero((await g('salva_profilo', { ...base, p_ruolo: null })).ruolo === 'b', 'senza dirlo di nuovo il ruolo resta quello');
  vero(!('valutazione' in io) && !('valutazioni' in io), 'il proprio profilo non contiene valutazioni');
  await m('salva_profilo', { p_nome: 'Marco', p_anno: 1996, p_descrizione: 'Cuoco', p_valori: [ANT], p_ruolo: 'a' });
  await errore(() => m('salva_profilo', { p_nome: 'GIULIA', p_anno: 1996, p_valori: [ANT] }), /già usato/, 'due persone non possono avere lo stesso nome d\'arte');
  await s('salva_profilo', { p_nome: 'Sam', p_anno: 2000, p_valori: [AND], p_ruolo: 'b', p_visibile: false });
  await f('salva_profilo', { p_nome: 'Fede', p_anno: 1988, p_valori: [ANT], p_ruolo: 'a' });
  await l('salva_profilo', { p_nome: 'Luca', p_anno: 1998, p_valori: [ANT], p_ruolo: 'a' });

  // ---------- ricerca: le A cercano, si trovano solo le B ----------
  let r = await m('cerca_profili', { p_valori: [SIL] });
  vero(ids(r) === id.giulia, 'Marco cerca «Femmina» e trova Giulia');
  r = await m('cerca_profili', { p_valori: [] });
  vero(ids(r) === id.giulia, 'senza filtri: solo le B, non le altre A (Fede, Luca), non sé stessi e non chi è in pausa (Sam)');
  vero(await m('conta_profili', { p_valori: [AND] }) === 0, 'conta: nessuna «Altro» visibile (Sam è in pausa)');
  await s('salva_profilo', { p_nome: 'Sam', p_anno: 2000, p_valori: [AND], p_visibile: true });
  r = await m('cerca_profili', { p_valori: [SIL, AND] });
  vero(ids(r) === [id.giulia, id.sam].sort().join(), 'Femmina oppure Altro: Giulia e Sam');
  vero(r.every((x) => x.ruolo === 'b' && x.valutazione && x.valutazione.numero === 0 && x.valutazione.media === null), 'le schede dicono che sono B e portano la valutazione (ancora nessuna)');
  vero((await g('cerca_profili', { p_valori: [] })).length === 0 && (await g('conta_profili', { p_valori: [] })) === 0, 'le B non cercano: per loro Scopri è vuoto');
  r = await m('cerca_profili', { p_valori: [], p_escludi: [id.giulia] });
  vero(!r.some((x) => x.id === id.giulia), 'chi è già nel mazzo non torna due volte');
  r = await m('cerca_profili', { p_valori: [], p_limite: 1 });
  vero(r.length === 1, 'si caricano a blocchi');
  await m('salva_ricerca', { p_valori: [SIL, AND, SIL] });
  vero((await m('io_profilo')).ricerca.join() === [SIL, AND].sort((x, y) => x - y).join(), 'i filtri di ricerca restano salvati');
  await f('salva_ricerca', { p_valori: [SIL] });
  const genere = (await g('elenco_filtri'))[0];
  vero(genere.valori.find((v) => v.id === SIL).uso === 2 && genere.valori.find((v) => v.id === AND).uso === 1 && genere.valori.find((v) => v.id === ANT).uso === 0 && genere.uso === 3,
    'si conta quante volte ogni voce viene usata nelle ricerche (per poter ordinare i filtri dal più usato)');
  vero((await a('admin_filtri'))[0].valori.find((v) => v.id === SIL).uso === 2, 'e l\'amministratore lo vede');

  // ---------- valutazioni: solo dopo un contatto ----------
  await errore(() => m('valuta', { p_id: id.giulia, p_voto: 8, p_contatto: 'chat' }), /solo chi hai conosciuto/, 'senza un contatto non si vota');
  vero((await m('vedi_profilo', { p_id: id.giulia })).posso_votare === false, 'e il profilo lo dice');
  for (const [x, y] of [['marco', 'giulia'], ['sam', 'giulia'], ['fede', 'giulia'], ['giulia', 'fede'], ['sam', 'fede'], ['luca', 'fede']]) await X.conosci(id[x], id[y]);
  vero((await m('vedi_profilo', { p_id: id.giulia })).posso_votare === true, 'dopo il contatto si può votare');
  vero((await g('vedi_profilo', { p_id: id.marco })).posso_votare === true, 'in tutte e due le direzioni');
  await errore(() => m('valuta', { p_id: id.giulia, p_voto: 8 }), /solo scritti o anche visti/, 'bisogna dire se vi siete solo scritti o anche visti');
  await errore(() => m('valuta', { p_id: id.giulia, p_voto: 8, p_contatto: 'telefono' }), /solo scritti o anche visti/, 'solo «chat» o «dal vivo»');
  await errore(() => g('valuta', { p_id: id.giulia, p_voto: 10, p_contatto: 'chat' }), /tuo profilo/, 'nessuno si valuta da solo');
  await errore(() => m('valuta', { p_id: id.giulia, p_voto: 11 }), /da 1 a 10/, 'voto oltre 10 rifiutato');
  await errore(() => m('valuta', { p_id: id.giulia, p_voto: 0 }), /da 1 a 10/, 'voto sotto 1 rifiutato');
  await m('valuta', { p_id: id.giulia, p_voto: 8, p_commento: 'Simpatica', p_contatto: 'chat' });
  await s('valuta', { p_id: id.giulia, p_voto: 9, p_contatto: 'dal_vivo' });
  await f('valuta', { p_id: id.giulia, p_voto: 6, p_commento: 'Così così', p_contatto: 'chat' });
  await m('valuta', { p_id: id.giulia, p_voto: 7, p_commento: '  Puntuale e gentile  ', p_contatto: 'dal_vivo' });
  let vp = await l('vedi_profilo', { p_id: id.giulia });
  vero(vp.valutazioni.numero === 3, 'una valutazione per persona: Marco ha cambiato la sua, non ne ha aggiunta una');
  vero(vp.valutazioni.media === 7.3 && vp.valutazione.media === 7.3, 'Luca vede la media di Giulia: (7+9+6)/3 = 7,3');
  vero(vp.valutazioni.fasce.join() === '1,1,1,0,0', 'e come si distribuiscono i voti');
  vero(vp.valutazioni.dal_vivo === 2, 'e quanti voti vengono da chi l\'ha vista dal vivo (Marco ha cambiato in «dal vivo»)');
  vero(vp.valutazioni.ultimi.map((c) => c.contatto).join() === 'dal_vivo,chat', 'ogni commento dice se vi siete visti o solo scritti');
  vero(vp.valutazioni.commenti === 2 && vp.valutazioni.ultimi[0].commento === 'Puntuale e gentile', 'e i commenti, il più recente per primo');
  vero(stabile(vp).indexOf(id.marco) < 0 && stabile(vp).indexOf(id.fede) < 0 && stabile(vp).indexOf(id.sam) < 0, 'senza sapere chi li ha scritti');
  vp = await m('vedi_profilo', { p_id: id.giulia });
  vero(vp.mia_valutazione && vp.mia_valutazione.voto === 7 && vp.mia_valutazione.contatto === 'dal_vivo', 'Marco rivede il voto che ha dato');
  vero(vp.valutazioni.ultimi.filter((c) => c.mio).length === 1, 'e riconosce il suo commento');
  vp = await g('vedi_profilo', { p_id: id.giulia });
  vero(vp.e_me === true && vp.valutazioni === null && vp.valutazione === null && vp.mia_valutazione === null, 'Giulia guarda il suo profilo: nessuna valutazione');
  await errore(() => g('commenti_profilo', { p_id: id.giulia }), /solo gli altri/, 'e non può leggere i commenti su di sé');
  r = await g('cerca_profili', { p_valori: [] });
  vero(!r.some((x) => x.id === id.giulia), 'e non compare nelle sue ricerche');
  let cm = await l('commenti_profilo', { p_id: id.giulia, p_limite: 1 });
  vero(cm.length === 1 && cm[0].commento === 'Puntuale e gentile' && cm[0].mio === false, 'i commenti si leggono a pagine');
  cm = await l('commenti_profilo', { p_id: id.giulia, p_offset: 1 });
  vero(cm.length === 1 && cm[0].commento === 'Così così', 'seconda pagina');
  await f('togli_valutazione', { p_id: id.giulia });
  vp = await l('vedi_profilo', { p_id: id.giulia });
  vero(vp.valutazioni.numero === 2 && vp.valutazioni.media === 8, 'tolta una valutazione: (7+9)/2 = 8');
  for (const [chi, voto, testo] of [[g, 2, 'Insistente'], [s, 1, ''], [l, 3, 'Maleducato dopo il primo no']]) {
    await chi('valuta', { p_id: id.fede, p_voto: voto, p_commento: testo, p_contatto: 'chat' });
  }

  // ---------- swipe ----------
  await errore(() => m('scegli', { p_id: id.giulia, p_tipo: 'forse' }), /Scelta non valida/, 'solo preferito o scartato');
  await m('scegli', { p_id: id.giulia, p_tipo: 'preferito' });
  await m('scegli', { p_id: id.sam, p_tipo: 'scartato' });
  r = await m('cerca_profili', { p_valori: [] });
  vero(!r.some((x) => x.id === id.giulia || x.id === id.sam), 'chi è già stato scelto non si rivede');
  const pref = await m('i_miei_preferiti');
  vero(pref.length === 1 && pref[0].id === id.giulia && pref[0].valutazione.media === 8, 'Giulia è tra i preferiti di Marco, con la sua valutazione');
  vero((await m('i_miei_scartati'))[0].id === id.sam, 'Sam tra gli scartati');
  await m('blocca', { p_id: id.giulia });
  vero((await m('i_miei_preferiti')).length === 0, 'chi blocchi sparisce anche dai preferiti');
  await m('sblocca', { p_id: id.giulia });
  vero((await m('i_miei_preferiti')).length === 1, 'sbloccata, torna tra i preferiti');
  await m('annulla_scelta', { p_id: id.sam });
  vero((await m('cerca_profili', { p_valori: [] })).some((x) => x.id === id.sam), 'annullato lo scarto, Sam torna nel mazzo');

  // ---------- le regole di A e B ----------
  await errore(() => g('scegli', { p_id: id.marco, p_tipo: 'preferito' }), /Le B non scelgono/, 'le B non sfogliano e non scelgono');
  await errore(() => m('scegli', { p_id: id.fede, p_tipo: 'preferito' }), /solo tra le B/, 'una A sceglie solo tra le B');
  await errore(() => g('richiedi_chat', { p_id: id.marco, p_testo: 'Ciao' }), /Scrivono per prime solo le A/, 'una B non contatta mai per prima');
  await errore(() => m('richiedi_chat', { p_id: id.fede, p_testo: 'Ciao' }), /solo alle B/, 'una A scrive solo alle B');
  await errore(() => m('la_mia_vetrina'), /vetrina è per le B/, 'la vetrina è delle B');
  const vt = await g('la_mia_vetrina');
  vero(vt.preferiti === 1 && vt.richieste === 0, 'nella vetrina Giulia vede che una A l\'ha messa tra i preferiti (senza sapere chi)');
  vero(vt.cercano === 2 && vt.piu_cercate.map((x) => x.id + ':' + x.volte + ':' + x.mio).join() === [SIL + ':2:true', AND + ':1:false'].join(),
    'e cosa cercano le A: «Femmina» ce l\'ha, «Altro» no');
  vero(stabile(vt).indexOf(id.marco) < 0, 'senza sapere chi cerca');

  // ---------- richiesta di chat: chi riceve vede la valutazione di chi scrive ----------
  const rq = await f('richiedi_chat', { p_id: id.giulia, p_testo: 'Ciao bella' });
  let chats = await g('le_mie_chat');
  const ric = chats.find((c) => c.id === rq.chat_id);
  vero(ric && ric.direzione === 'ricevuta' && ric.stato === 'in_attesa' && ric.puo_scrivere === true, 'Giulia riceve la richiesta di Fede');
  vero(ric.altro.valutazione.media === 2 && ric.altro.valutazione.numero === 3, 'e vede subito che Fede ha 2 su 10 (3 valutazioni)');
  vero(ric.ultimo.testo === 'Ciao bella' && ric.non_letti === 1, 'con il suo messaggio, ancora da leggere');
  vp = await g('vedi_profilo', { p_id: id.fede });
  vero(vp.valutazioni.ultimi.length === 2 && vp.chat.stato === 'in_attesa', 'dal suo profilo legge anche i commenti');
  const listaFede = stabile(await f('le_mie_chat'));
  const chatFede = stabile(await f('apri_chat', { p_chat: rq.chat_id }));
  const giuliaPerFede = stabile(await f('vedi_profilo', { p_id: id.giulia }));
  const vistaFede = JSON.parse(listaFede)[0];
  vero(vistaFede.stato === 'in_attesa' && vistaFede.direzione === 'inviata' && vistaFede.puo_scrivere === false, 'per Fede la richiesta è in attesa');
  vero(listaFede.indexOf('"media":2') < 0, 'Fede non vede la propria valutazione da nessuna parte');
  await errore(() => f('scrivi', { p_chat: rq.chat_id, p_testo: 'ci sei?' }), /Aspetta la risposta/, 'prima della risposta non si può insistere');

  // ---------- blocco: chi è bloccato non se ne accorge ----------
  await g('blocca', { p_id: id.fede });
  chats = await g('le_mie_chat');
  vero(!chats.some((c) => c.id === rq.chat_id), 'Giulia blocca Fede: la richiesta sparisce');
  vero((await g('i_miei_bloccati')).map((x) => x.id).join() === id.fede, 'Fede è tra i bloccati di Giulia');
  vero(stabile(await f('le_mie_chat')) === listaFede, 'per Fede la lista delle chat è identica a prima');
  vero(stabile(await f('apri_chat', { p_chat: rq.chat_id })) === chatFede, 'la chat è identica a prima');
  vero(stabile(await f('vedi_profilo', { p_id: id.giulia })) === giuliaPerFede, 'il profilo di Giulia è identico a prima');
  await errore(() => f('scrivi', { p_chat: rq.chat_id, p_testo: 'ci sei?' }), /Aspetta la risposta/, 'e riceve lo stesso messaggio di prima');
  vero(!(await g('cerca_profili', { p_valori: [] })).some((x) => x.id === id.fede), 'Giulia non vede più Fede nelle ricerche');
  await errore(() => g('richiedi_chat', { p_id: id.fede }), /sbloccala/, 'per scrivergli deve prima sbloccarlo');
  await f('annulla_richiesta', { p_chat: rq.chat_id });
  const rq1 = await f('richiedi_chat', { p_id: id.giulia, p_testo: 'Scusa, riprovo' });
  vero(!(await g('le_mie_chat')).some((c) => c.id === rq1.chat_id), 'Fede riprova: a Giulia non arriva niente');
  vero((await f('le_mie_chat'))[0].stato === 'in_attesa', 'e per lui è di nuovo «in attesa»');

  // ---------- chat accettata, poi bloccata ----------
  const rq2 = await m('richiedi_chat', { p_id: id.giulia, p_testo: 'Ciao Giulia!' });
  const r2 = (await g('le_mie_chat')).find((c) => c.id === rq2.chat_id);
  vero(r2.altro.valutazione.numero === 0, 'Giulia vede che Marco non ha ancora valutazioni');
  await g('segna_letta', { p_chat: rq2.chat_id });
  let am = await m('apri_chat', { p_chat: rq2.chat_id });
  vero(am.messaggi[0].letto === false, 'finché è una richiesta Marco non sa se Giulia l\'ha letta');
  await g('accetta_chat', { p_chat: rq2.chat_id });
  am = await m('apri_chat', { p_chat: rq2.chat_id });
  vero(am.stato === 'attiva' && am.puo_scrivere === true && am.messaggi[0].letto === true, 'accettata: si scrive e compare la spunta di lettura');
  await g('scrivi', { p_chat: rq2.chat_id, p_testo: 'Ciao Marco' });
  await m('scrivi', { p_chat: rq2.chat_id, p_testo: 'Come va?' });
  vero((await g('le_mie_chat')).find((c) => c.id === rq2.chat_id).non_letti === 1, 'un messaggio nuovo da leggere');
  await g('segna_letta', { p_chat: rq2.chat_id });
  vero((await g('le_mie_chat')).find((c) => c.id === rq2.chat_id).non_letti === 0, 'letto');
  await g('blocca', { p_id: id.marco });
  const mandato = await m('scrivi', { p_chat: rq2.chat_id, p_testo: 'Ci sei?' });
  vero(mandato.testo === 'Ci sei?' && mandato.letto === false, 'Marco, bloccato, scrive come sempre');
  am = await m('apri_chat', { p_chat: rq2.chat_id });
  vero(am.stato === 'attiva' && am.puo_scrivere === true && am.messaggi[am.messaggi.length - 1].testo === 'Ci sei?', 'e per lui la chat è normale');
  await g('sblocca', { p_id: id.marco });
  const ag = await g('apri_chat', { p_chat: rq2.chat_id });
  vero(!ag.messaggi.some((x) => x.testo === 'Ci sei?'), 'Giulia non vedrà mai quello che Marco ha scritto mentre era bloccato');
  await g('segna_letta', { p_chat: rq2.chat_id });
  am = await m('apri_chat', { p_chat: rq2.chat_id });
  vero(am.messaggi.find((x) => x.testo === 'Ci sei?').letto === false, 'e Marco non vedrà mai la spunta di lettura su quel messaggio');

  // ---------- contattare chi ti ha già scritto = accettare ----------
  const rq3 = await l('richiedi_chat', { p_id: id.sam, p_testo: 'Ehi' });
  const rs3 = await s('richiedi_chat', { p_id: id.luca, p_testo: 'Ciao Luca' });
  vero(rs3.chat_id === rq3.chat_id, 'Sam scrive a Luca che le aveva già scritto: stessa chat');
  const al = await l('apri_chat', { p_chat: rq3.chat_id });
  vero(al.stato === 'attiva' && al.messaggi.length === 2, 'e la chat diventa attiva');
  vero((await l('vedi_profilo', { p_id: id.sam })).posso_votare === true && (await s('vedi_profilo', { p_id: id.luca })).posso_votare === true,
    'una chat accettata è un contatto: ora Luca e Sam possono votarsi');
  vero((await m('vedi_profilo', { p_id: id.sam })).posso_votare === false, 'una richiesta che nessuno ha accettato invece no');
  const rq4 = await l('richiedi_chat', { p_id: id.giulia });
  await l('annulla_richiesta', { p_chat: rq4.chat_id });
  await errore(() => l('apri_chat', { p_chat: rq4.chat_id }), /Chat non trovata/, 'una richiesta annullata non esiste più');
  await errore(() => s('apri_chat', { p_chat: rq2.chat_id }), /Chat non trovata/, 'le chat degli altri non si aprono');
  await errore(() => s('scrivi', { p_chat: rq2.chat_id, p_testo: 'intruso' }), /Chat non trovata/, 'né ci si scrive');

  // ---------- amministratore ----------
  await errore(() => g('admin_riepilogo'), /Non autorizzato/, 'chi non è amministratore non entra nel pannello');
  await errore(() => g('le_mie_chat', { p_come: id.marco }), /Non autorizzato/, 'né guarda con gli occhi degli altri');
  const rie = await a('admin_riepilogo');
  vero(rie.utenti === 6 && rie.profili === 5 && rie.valutazioni === 5 && rie.blocchi === 1 && rie.nascosti === 2,
    'l\'amministratore vede i numeri di tutto, compresi i messaggi nascosti');
  const ug = await a('admin_utente', { p_id: id.giulia });
  vero(ug.ricevute.length === 2 && ug.ricevute.every((v) => v.autore && v.autore.nome) && ug.valutazione.media === 8,
    'vede chi ha valutato Giulia e la sua media');
  vero(ug.date.length === 1 && ug.date[0].destinatario.nome === 'Fede', 'e le valutazioni che ha dato');
  vero(ug.blocchi_fatti.map((x) => x.nome).join() === 'Fede', 'e chi ha bloccato');
  const cf = await a('admin_chat', { p_chat: rq1.chat_id });
  vero(cf.bloccata_da.join() === id.giulia && cf.nascosti === 1, 'vede che la chat di Fede è bloccata da Giulia');
  const cm2 = await a('admin_chat', { p_chat: rq2.chat_id });
  vero(cm2.messaggi.some((x) => x.nascosto && x.testo === 'Ci sei?'), 'e legge anche i messaggi nascosti');
  vero((await a('admin_elenco_chat', { p_stato: 'bloccata' })).map((x) => x.id).join() === String(rq1.chat_id), 'filtra le chat bloccate');
  const tutte = await a('admin_elenco_valutazioni', { p_limite: 2 });
  vero(tutte.totale === 5 && tutte.elenco.length === 2 && tutte.elenco[0].autore.nome === 'Luca', 'elenco di tutte le valutazioni con autore');
  const ut = await a('admin_utenti', { p_cerca: 'giu' });
  vero(ut.totale === 1 && ut.elenco[0].email === 'giulia@prova.it' && ut.elenco[0].valutazione.media === 8, 'cerca le persone per nome o email');

  // ---------- anteprima: l'app con gli occhi di un altro ----------
  const comeSe = await a('vedi_profilo', { p_id: id.giulia, p_come: id.giulia });
  vero(comeSe.e_me && comeSe.valutazioni === null, 'anteprima: come Giulia vede se stessa (senza valutazioni)');
  vero((await a('vedi_profilo', { p_id: id.giulia })).valutazioni.numero === 2, 'e come la vedono gli altri (con le valutazioni)');
  vero(stabile(await a('le_mie_chat', { p_come: id.fede })) === stabile(await f('le_mie_chat')), 'le chat di Fede viste dall\'amministratore sono identiche a quelle che vede Fede');
  vero(stabile(await a('cerca_profili', { p_valori: [], p_come: id.marco })) === stabile(await m('cerca_profili', { p_valori: [] })), 'il mazzo di Marco è identico');
  vero(stabile(await a('io_profilo', { p_come: id.sam })) === stabile(await s('io_profilo')), 'il profilo di Sam è identico');

  // ---------- sospensione ----------
  await errore(() => a('admin_sospendi', { p_id: id.admin, p_sospeso: true }), /tuo account/, 'l\'amministratore non sospende se stesso');
  await a('admin_sospendi', { p_id: id.fede, p_sospeso: true, p_motivo: 'Messaggi insistenti e offensivi dopo un rifiuto (punto «Regole della comunità»)' });
  await errore(() => f('io_profilo'), /sospeso/, 'chi è sospeso non entra');
  const dec = await f('le_mie_comunicazioni');
  vero(dec.length === 1 && dec[0].tipo === 'sospensione' && /insistenti/.test(dec[0].motivo) && dec[0].base === 'termini' && dec[0].letta === false,
    'ma legge la decisione motivata: cosa, perché e su quale base');
  vero((await f('le_mie_comunicazioni'))[0].letta === true, 'che poi risulta letta');
  await errore(() => f('contesta_comunicazione', { p_id: dec[0].id, p_testo: 'no' }), /da 5 a 1000/, 'per contestare servono due parole');
  await f('contesta_comunicazione', { p_id: dec[0].id, p_testo: 'Non ho insultato nessuno, rileggete la chat' });
  await errore(() => f('contesta_comunicazione', { p_id: dec[0].id, p_testo: 'Di nuovo' }), /già contestato/, 'si contesta una volta');
  await errore(() => g('contesta_comunicazione', { p_id: dec[0].id, p_testo: 'Non è mia' }), /non trovata/, 'solo le proprie decisioni');
  vero((await a('admin_segnalazioni')).contestazioni.some((x) => x.id === dec[0].id && /rileggete/.test(x.contestazione)), 'l\'amministratore vede la contestazione');
  vero(!(await l('cerca_profili', { p_valori: [] })).some((x) => x.id === id.fede), 'e sparisce dalle ricerche');
  await errore(() => l('vedi_profilo', { p_id: id.fede }), /non trovato/, 'e dai profili');
  vero((await a('vedi_profilo', { p_id: id.fede })).id === id.fede, 'l\'amministratore lo vede ancora');
  await a('admin_sospendi', { p_id: id.fede, p_sospeso: false });
  vero((await f('io_profilo')).completo === true, 'riattivato');

  // ---------- filtri gestiti dall'amministratore ----------
  const fid = await a('admin_salva_filtro', { p_nome: 'Sport', p_domanda: 'Fai sport?' });
  const SI = await a('admin_salva_valore', { p_filtro: fid, p_nome: 'Sport' });
  const NO = await a('admin_salva_valore', { p_filtro: fid, p_nome: 'Niente sport' });
  await errore(() => a('admin_salva_filtro', { p_nome: 'X', p_tipo: 'boh' }), /Tipo di filtro/, 'tipo di filtro sconosciuto rifiutato');
  await errore(() => g('admin_salva_filtro', { p_nome: 'X' }), /Non autorizzato/, 'solo l\'amministratore crea filtri');
  filtri = await g('elenco_filtri');
  vero(filtri.length === 11 && filtri[10].nome === 'Sport' && filtri[10].valori.length === 2, 'il nuovo filtro arriva a tutti');
  await a('admin_salva_valore', { p_id: ANT, p_nome: 'Maschio', p_descrizione: 'uomo' });
  await g('salva_profilo', { ...base, p_foto: [id.giulia + '/scatto-a1.jpg'], p_valori: [SIL, NO] });
  vero(ids(await l('cerca_profili', { p_valori: [SIL, NO] })) === id.giulia, 'Femmina e niente sport: Giulia');
  vero((await l('cerca_profili', { p_valori: [SIL, SI] })).length === 0, 'Femmina e sport: nessuno');
  vero((await l('conta_profili', { p_valori: [NO, SI] })) === 1, 'nello stesso filtro basta una voce');
  await a('admin_ordina_filtri', { p_ids: [fid, filtri[0].id] });
  vero((await g('elenco_filtri'))[0].nome === 'Sport', 'i filtri si riordinano');
  await a('admin_salva_filtro', { p_id: fid, p_nome: 'Sport', p_domanda: 'Fai sport?', p_attivo: false });
  vero((await g('elenco_filtri')).length === 10, 'un filtro spento sparisce per tutti');
  vero(ids(await l('cerca_profili', { p_valori: [SIL, SI] })) === id.giulia, 'e non conta più nelle ricerche');
  const af = await a('admin_filtri');
  vero(af.length === 11 && af[0].valori.find((v) => v.id === NO).persone === 1, 'l\'amministratore vede quante persone hanno ogni voce');
  await a('admin_elimina_valore', { p_id: NO });
  await a('admin_elimina_filtro', { p_id: fid });
  vero((await a('admin_filtri')).length === 10, 'filtro eliminato');

  // ---------- pulizia ----------
  const prima = (await a('admin_utente', { p_id: id.fede })).ricevute;
  await a('admin_elimina_valutazione', { p_id: prima[0].id });
  vero((await a('admin_utente', { p_id: id.fede })).ricevute.length === 2, 'l\'amministratore cancella una valutazione');
  await a('admin_imposta_admin', { p_id: id.sam, p_admin: true });
  vero((await s('io_profilo')).admin === true, 'Sam ottiene l\'amministrazione');
  await errore(() => a('admin_imposta_admin', { p_id: id.admin, p_admin: false }), /tuo account/, 'nessuno si toglie da solo l\'amministrazione');
  await a('admin_imposta_admin', { p_id: id.sam, p_admin: false });
  await l('elimina_account');
  vero((await a('admin_riepilogo')).utenti === 5, 'Luca elimina il suo account');
  await errore(() => a('admin_utente', { p_id: id.luca }), /non trovato/, 'e di lui non resta niente');
  vero(!(await s('le_mie_chat')).some((c) => c.id === rq3.chat_id), 'neanche le sue chat');

  // ---------- al massimo 10 richieste di chat al giorno ----------
  const tanti = [];
  for (let i = 0; i < 12; i++) {
    const t = await X.nuovo('persona' + i + '@prova.it');
    await X.chiama(t, 'salva_profilo', { p_nome: 'Persona ' + i, p_anno: 1995, p_valori: [AND], p_visibile: true, p_ruolo: i === 11 ? 'a' : 'b' });
    tanti.push(t);
  }
  const sp = tanti.pop(); // una A che scrive a 11 B
  const q = (fn, p) => X.chiama(sp, fn, p || {});
  vero((await q('vedi_profilo', { p_id: tanti[0] })).richieste_rimaste === 10, 'all\'inizio ognuno ha 10 richieste al giorno');
  let primaRichiesta = null;
  for (let i = 0; i < 10; i++) { const x = await q('richiedi_chat', { p_id: tanti[i], p_testo: 'Ciao ' + i }); if (!i) primaRichiesta = x; }
  vero((await q('vedi_profilo', { p_id: tanti[10] })).richieste_rimaste === 0, 'dopo 10 richieste non ne restano');
  await errore(() => q('richiedi_chat', { p_id: tanti[10], p_testo: 'Ciao 10' }), /al massimo 10 richieste al giorno/, 'l\'undicesima è rifiutata');
  await q('annulla_richiesta', { p_chat: primaRichiesta.chat_id });
  await errore(() => q('richiedi_chat', { p_id: tanti[10] }), /al massimo 10/, 'ritirarne una non ridà la richiesta: conta lo stesso');
  await errore(() => X.chiama(tanti[10], 'richiedi_chat', { p_id: sp, p_testo: 'Ciao!' }), /Scrivono per prime solo le A/, 'e la B non può scriverle per prima');
  const risposta = await X.chiama(tanti[1], 'richiedi_chat', { p_id: sp, p_testo: 'Ti rispondo' });
  vero(risposta.chat_id > 0 && (await X.chiama(tanti[1], 'apri_chat', { p_chat: risposta.chat_id })).stato === 'attiva', 'la B risponde a chi le ha scritto: la chat si apre');

  // ---------- GIF (al massimo 2 ogni 5 minuti) ----------
  const ch = risposta.chat_id, bb = (fn, p) => X.chiama(tanti[1], fn, p || {});
  const GIF = 'https://media.giphy.com/media/abc123XYZ/200.gif';
  await errore(() => q('scrivi', { p_chat: ch, p_testo: 'https://esempio.it/x.gif', p_tipo: 'gif' }), /GIF non valida/, 'si mandano solo GIF di GIPHY');
  await errore(() => q('scrivi', { p_chat: ch, p_testo: 'ciao', p_tipo: 'video' }), /Tipo di messaggio/, 'niente video o altro');
  const g1 = await q('scrivi', { p_chat: ch, p_testo: GIF, p_tipo: 'gif' });
  vero(g1.tipo === 'gif' && g1.testo === GIF, 'una GIF di GIPHY parte');
  await q('scrivi', { p_chat: ch, p_testo: 'gen:gif:festa', p_tipo: 'gif' });
  await errore(() => q('scrivi', { p_chat: ch, p_testo: GIF, p_tipo: 'gif' }), /2 GIF ogni 5 minuti/, 'la terza GIF in 5 minuti è rifiutata');
  vero((await q('scrivi', { p_chat: ch, p_testo: 'Allora scrivo' })).tipo === 'testo', 'il testo invece si manda sempre');
  vero((await bb('scrivi', { p_chat: ch, p_testo: GIF, p_tipo: 'gif' })).tipo === 'gif', 'il limite è per persona: l\'altra può mandarne');
  await X.passa(301);
  vero((await q('scrivi', { p_chat: ch, p_testo: GIF, p_tipo: 'gif' })).tipo === 'gif', 'passati 5 minuti se ne può mandare un\'altra');

  // ---------- messaggi a tempo: spariscono N secondi dopo che chi li riceve li ha aperti ----------
  await errore(() => q('scrivi', { p_chat: ch, p_testo: 'segreto', p_tipo: 'effimero', p_secondi: 7 }), /5, 10, 30 o 60/, 'i secondi si scelgono tra 5, 10, 30 e 60');
  const e1 = await q('scrivi', { p_chat: ch, p_testo: 'Il mio segreto', p_tipo: 'effimero', p_secondi: 10 });
  vero(e1.tipo === 'effimero' && e1.testo === 'Il mio segreto' && e1.secondi === 10 && e1.visto === false, 'chi scrive un messaggio a tempo lo vede, non ancora aperto');
  let vb = (await bb('apri_chat', { p_chat: ch })).messaggi.find((x) => x.id === e1.id);
  vero(vb.testo === null && vb.visto === false && vb.svanito === false, 'chi lo riceve non ha il testo finché non lo apre');
  const ub = (await bb('le_mie_chat')).find((x) => x.id === ch).ultimo;
  vero(ub.tipo === 'effimero' && ub.testo === null, 'neanche nell\'elenco delle chat');
  await errore(() => q('vedi_effimero', { p_messaggio: e1.id }), /non trovato/, 'chi l\'ha scritto non lo «apre»');
  const ap = await bb('vedi_effimero', { p_messaggio: e1.id });
  const resta = new Date(ap.scade_il) - Date.now();
  vero(ap.testo === 'Il mio segreto' && ap.visto === true && resta > 0 && resta <= 10500, 'aperto: si legge, e parte il conto alla rovescia di 10 secondi');
  vero((await q('apri_chat', { p_chat: ch })).messaggi.find((x) => x.id === e1.id).visto === true, 'chi l\'ha scritto vede che è stato aperto');
  await X.passa(11);
  vb = (await bb('apri_chat', { p_chat: ch })).messaggi.find((x) => x.id === e1.id);
  const va = (await q('apri_chat', { p_chat: ch })).messaggi.find((x) => x.id === e1.id);
  vero(vb.svanito && vb.testo === null && va.svanito && va.testo === null, 'passati i secondi sparisce per tutti e due');
  await errore(() => bb('vedi_effimero', { p_messaggio: e1.id }), /sparito/, 'e non si riapre');
  await q('scrivi', { p_chat: ch, p_testo: 'Ok' });
  const ac = (await a('admin_chat', { p_chat: ch })).messaggi.find((x) => x.id === e1.id);
  vero(ac.testo === 'Il mio segreto' && ac.svanito === true, 'sparito dalla chat, ma l\'amministratore lo legge ancora (serve per le segnalazioni)');

  // ---------- segnalazioni ----------
  await errore(() => bb('segnala', { p_id: sp, p_motivo: 'boh' }), /motivo/, 'per segnalare si sceglie un motivo');
  await errore(() => bb('segnala', { p_id: tanti[1], p_motivo: 'spam' }), /te stesso/, 'nessuno segnala se stesso');
  await errore(() => bb('segnala', { p_id: sp, p_motivo: 'offensivo', p_chat: rq2.chat_id }), /Chat non trovata/, 'si segnala solo una chat in cui si è');
  const sg = await bb('segnala', { p_id: sp, p_motivo: 'offensivo', p_testo: 'Mi ha scritto cose pesanti', p_chat: ch });
  vero(sg.id > 0 && sg.stato === 'aperta', 'la B segnala la A, con la chat');
  const vfede = (await a('admin_utente', { p_id: id.fede })).ricevute.find((x) => x.commento);
  const sc = await m('segnala', { p_valutazione: vfede.id, p_motivo: 'falso', p_testo: 'Commento inventato' });
  vero(sc.id > 0 && !JSON.stringify(sc).includes(vfede.autore.id), 'si segnala anche un commento, senza sapere chi l\'ha scritto');
  await errore(() => g('admin_segnalazioni'), /Non autorizzato/, 'le segnalazioni le legge solo l\'amministratore');
  let sl = await a('admin_segnalazioni');
  const s1 = sl.elenco.find((x) => x.id === sg.id), s2 = sl.elenco.find((x) => x.id === sc.id);
  vero(sl.aperte === 2 && s1.autore.id === tanti[1] && s1.segnalato.id === sp && s1.chat_id === ch && s1.testo === 'Mi ha scritto cose pesanti',
    'l\'amministratore vede chi segnala chi, il motivo e la chat');
  vero(s2.segnalato.id === vfede.autore.id && s2.valutazione.commento === vfede.commento, 'e per un commento, chi l\'ha scritto');
  vero((await a('admin_chat', { p_chat: s1.chat_id })).messaggi.some((x) => x.testo === 'Il mio segreto'), 'dalla segnalazione ritrova anche i messaggi a tempo già spariti');
  vero((await a('admin_controllo')).segnalazioni_aperte === 2, 'il pannello di controllo conta le segnalazioni aperte');
  await errore(() => a('admin_chiudi_segnalazione', { p_id: sg.id, p_esito: 'boh' }), /Esito/, 'l\'esito è uno di quelli previsti');
  await a('admin_chiudi_segnalazione', { p_id: sg.id, p_nota: 'Avvisato', p_esito: 'avvisato' });
  const esito = (await bb('le_mie_comunicazioni')).find((x) => x.tipo === 'esito_segnalazione');
  vero(esito && /richiamato/.test(esito.motivo), 'chi ha segnalato viene informato dell\'esito');
  // segnalazione di contenuti illegali dal modulo pubblico, anche senza account (regole europee)
  await errore(() => X.chiama(null, 'segnala_esterno', { p_contenuto: 'Persona 3', p_spiegazione: 'Vende cose illegali in chat', p_buona_fede: false, p_nome: 'Mario', p_email: 'm@esempio.it' }), /buona fede/, 'serve la dichiarazione di buona fede');
  await errore(() => X.chiama(null, 'segnala_esterno', { p_contenuto: 'Persona 3', p_spiegazione: 'Vende cose illegali in chat', p_buona_fede: true }), /nome ed email/, 'e nome ed email per rispondere');
  const est = await X.chiama(null, 'segnala_esterno', { p_contenuto: 'persona 3', p_spiegazione: 'Vende cose illegali in chat', p_buona_fede: true, p_nome: 'Mario', p_email: 'M@Esempio.it' });
  vero(est.ricevuta === true, 'chiunque può segnalare un contenuto illegale, anche senza account');
  const min = await X.chiama(null, 'segnala_esterno', { p_contenuto: 'https://heyu.example/persona-x', p_spiegazione: 'Foto di una persona che sembra minorenne', p_buona_fede: true, p_motivo: 'minorenne' });
  vero(min.ricevuta === true, 'per i minori non servono nome ed email');
  const se = (await a('admin_segnalazioni')).elenco;
  const se1 = se.find((x) => x.id === est.id), se2 = se.find((x) => x.id === min.id);
  vero(se1.esterna && se1.segnalato && se1.segnalato.id === tanti[3] && se1.segnalante_email === 'm@esempio.it' && se2.segnalato === null && se2.contenuto.startsWith('https://'),
    'l\'amministratore vede le segnalazioni da fuori, con a chi si riferiscono quando si trova');
  sl = await a('admin_segnalazioni', { p_stato: 'chiusa' });
  vero(sl.aperte === 3 && sl.chiuse === 1 && sl.elenco[0].nota === 'Avvisato' && sl.elenco[0].esito === 'avvisato', 'la segnalazione si chiude, con una nota e l\'esito');

  // ---------- chat protetta da un codice di 4 numeri ----------
  await errore(() => q('imposta_codice_chat', { p_chat: ch, p_codice: '12a4' }), /4 numeri/, 'il codice è fatto di 4 numeri');
  await errore(() => X.chiama(tanti[2], 'imposta_codice_chat', { p_chat: ch, p_codice: '1234' }), /Chat non trovata/, 'solo chi è nella chat la protegge');
  vero((await q('imposta_codice_chat', { p_chat: ch, p_codice: '1234' })).esito === 'ok', 'chat protetta con un codice');
  let pr = await q('apri_chat', { p_chat: ch });
  vero(pr.protetta === true && pr.esito === 'serve' && !pr.messaggi, 'senza codice non si vede niente');
  const lc = (await q('le_mie_chat')).find((x) => x.id === ch);
  vero(lc.protetta === true && lc.ultimo === null, 'nell\'elenco: chat protetta, senza anteprima del messaggio');
  vero((await q('apri_chat', { p_chat: ch, p_codice: '0000' })).esito === 'sbagliato', 'codice sbagliato: niente');
  pr = await q('apri_chat', { p_chat: ch, p_codice: '1234' });
  vero(pr.esito === 'ok' && pr.protetta === true && pr.messaggi.length > 0, 'con il codice giusto si entra');
  vero((await bb('apri_chat', { p_chat: ch })).protetta === false, 'il codice vale solo per chi l\'ha messo');
  vero((await a('apri_chat', { p_chat: ch, p_come: sp })).esito === 'ok', 'l\'amministratore in anteprima entra lo stesso');
  for (let i = 0; i < 4; i++) await q('apri_chat', { p_chat: ch, p_codice: '9999' });
  vero((await q('apri_chat', { p_chat: ch, p_codice: '9999' })).esito === 'attendi', 'al quinto errore di fila bisogna aspettare');
  vero((await q('apri_chat', { p_chat: ch, p_codice: '1234' })).esito === 'attendi', 'anche con il codice giusto, per 5 minuti');
  await X.passa(301);
  vero((await q('apri_chat', { p_chat: ch, p_codice: '1234' })).esito === 'ok', 'passati 5 minuti si riprova');
  vero((await q('imposta_codice_chat', { p_chat: ch, p_codice: null, p_vecchio: '0000' })).esito === 'sbagliato', 'per toglierlo serve il codice vecchio');
  vero((await q('imposta_codice_chat', { p_chat: ch, p_codice: null, p_vecchio: '1234' })).protetta === false, 'tolto');
  pr = await q('apri_chat', { p_chat: ch });
  vero(pr.esito === 'ok' && pr.protetta === false, 'la chat torna libera');

  // ---------- lingua ----------
  vero((await g('io_profilo')).lingua === 'it', 'la lingua di base è l\'italiano');
  await errore(() => g('imposta_lingua', { p_lingua: 'fr' }), /Lingua non disponibile/, 'solo italiano, inglese, russo e spagnolo');
  vero((await g('imposta_lingua', { p_lingua: 'ru' })) === 'ru' && (await g('io_profilo')).lingua === 'ru', 'la lingua si cambia dal profilo e resta salvata');

  // ---------- il codice 0000 su tutte le chat ----------
  await errore(() => a('admin_codice_chat', { p_codice: '00' }), /4 numeri/, 'anche quello per tutti è di 4 numeri');
  vero((await a('admin_codice_chat', { p_codice: '0000' })).codice_chat === true, 'acceso il codice 0000 per tutte le chat');
  vero((await q('le_mie_chat')).every((x) => x.protetta === true && x.ultimo === null), 'tutte le chat sono protette, senza anteprima');
  vero((await bb('apri_chat', { p_chat: ch })).esito === 'serve', 'anche per l\'altra persona serve il codice');
  vero((await bb('apri_chat', { p_chat: ch, p_codice: '1234' })).esito === 'sbagliato', 'un codice diverso no');
  vero((await bb('apri_chat', { p_chat: ch, p_codice: '0000' })).esito === 'ok', 'con 0000 si entra');
  vero((await q('imposta_codice_chat', { p_chat: ch, p_codice: '4321', p_vecchio: '0000' })).esito === 'ok', 'chi vuole se ne sceglie uno suo');
  vero((await q('apri_chat', { p_chat: ch, p_codice: '0000' })).esito === 'sbagliato' && (await q('apri_chat', { p_chat: ch, p_codice: '4321' })).esito === 'ok',
    'e da lì vale il suo');
  await a('admin_codice_chat', { p_codice: null });
  vero((await bb('apri_chat', { p_chat: ch })).esito === 'ok' && (await q('apri_chat', { p_chat: ch })).esito === 'serve',
    'spento il codice per tutti, la chat torna libera, tranne per chi ne ha scelto uno suo');

  // ---------- al massimo 5 iscrizioni ogni 2 minuti ----------
  await errore(() => a('admin_limite_iscrizioni', { p_quante: 0 }), /da 1 a 1000/, 'il limite va da 1 a 1000');
  await errore(() => g('admin_limite_iscrizioni', { p_quante: 5 }), /Non autorizzato/, 'solo l\'amministratore cambia il limite');
  vero((await a('admin_limite_iscrizioni', { p_quante: 5 })).limite === 5, 'limite: 5 iscrizioni ogni 2 minuti');
  await X.passa(121);
  for (let i = 0; i < 5; i++) await X.nuovo('ondata' + i + '@prova.it');
  await errore(() => X.nuovo('sesta@prova.it'), /Troppe iscrizioni/, 'cinque passano, la sesta in 2 minuti no');
  const ctl = await a('admin_controllo');
  vero(ctl.iscrizioni.due_minuti === 5 && ctl.iscrizioni.limite === 5 && ctl.ultime.length === 20 && ctl.ruoli.a >= 3 && ctl.ruoli.b >= 2,
    'il pannello di controllo conta le iscrizioni e mostra le ultime');
  vero(ctl.lingue.ru === 1 && ctl.a_tempo.totale >= 1 && ctl.a_tempo.spariti >= 1 && ctl.gif_giorno >= 4 && ctl.filtri_piu_usati[0].id === SIL,
    'e tiene d\'occhio lingue, messaggi a tempo, GIF e filtri più usati');
  await errore(() => g('admin_controllo'), /Non autorizzato/, 'il pannello di controllo è solo per l\'amministratore');
  await X.passa(121);
  await a('admin_limite_iscrizioni', { p_quante: null });
  vero((await a('vedi_profilo', { p_id: tanti[1], p_come: sp })).richieste_rimaste === 0, 'l\'amministratore vede quante richieste restano');
  return id;
}
