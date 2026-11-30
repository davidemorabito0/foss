/* ---------- 2.9.22: «LAVORO FINITO» ----------
   Chi amministra il gruppo chiude la chat quando il lavoro è finito: accanto al nome compare l'etichetta
   verde, al posto della casella una riga che lo dice, e il database non accetta più messaggi
   (chat_lavoro_finito, sviluppo/sql/lavoro_finito.sql). Ognuno sceglie se tenerla tra le chat o spostarla
   nei «Lavori completati» (è l'archivio personale: chat_membri.archiviata). Si può riaprire. */
function lavoroFinito(c, finito){
  if(!puoFinireLavoro(c)) return;
  const vai = async () => {
    const {error} = await sb.rpc('chat_lavoro_finito', {p_conv: c.id, p_finito: finito});
    if(error){ errore(error, finito ? 'Non sono riuscito a chiudere la chat' : 'Non sono riuscito a riaprire la chat'); return; }
    c.finito_il = finito ? new Date().toISOString() : null; c.finito_da = finito ? S.io : null;
    if(S.aperta === c.id){ aggiornaTestaConv(); disegnaScrivi(); }
    disegnaLista();
    if(finito){
      foglio('Dove la tengo?', 'Puoi lasciarla tra le chat, con l’etichetta verde «LAVORO FINITO», oppure spostarla nei «Lavori completati». La trovi sempre lì, in cima all’elenco.',
        [['Lasciala tra le chat'], ['Sposta nei lavori completati', () => { impostaMembro(c, {archiviata: true}); if(S.aperta === c.id && typeof chiudiConv === 'function') chiudiConv(); }, 'pieno']]);
    } else if(c.archiviata) impostaMembro(c, {archiviata: false});
  };
  if(finito) conferma('Segnare il lavoro come finito?', 'La chat si chiude: nessuno potrà più scriverci. I messaggi restano da leggere e puoi riaprirla quando vuoi.', 'Lavoro finito', vai);
  else conferma('Riaprire la chat?', 'Tutti potranno di nuovo scriverci. Sparisce l’etichetta «LAVORO FINITO».', 'Riapri', vai);
}
