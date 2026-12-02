/* FOSS: i link di foss.team aperti nel browser restano nel browser (v93).
   Prima (v1.0 dell'app per computer) un browser «collegato» passava ogni link all'app FOSS sul computer
   (foss://apri?u=...). Davide ha chiesto di toglierlo: il sito si usa sempre anche senza app.
   Questo file resta solo per pulire: toglie il vecchio segno foss_app_pc e, se l'app apre ancora il sito
   con #app-collega o #app-scollega, lo toglie dall'indirizzo senza fare altro.
   Lo caricano index.html e chat.html (sviluppo/chat/head.html). */
(function(){
  try{ localStorage.removeItem('foss_app_pc'); }catch(e){}
  try{
    if(location.hash === '#app-collega' || location.hash === '#app-scollega')
      history.replaceState(null, '', location.pathname + location.search);
  }catch(e){}
})();
