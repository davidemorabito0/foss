/* A2B · impostazioni
 * Lasciando vuoti supabaseUrl e supabaseChiave l'app parte in MODALITÀ PROVA:
 * persone inventate, tutto salvato solo nel browser.
 * Per andare online: incolla qui l'indirizzo del progetto Supabase e la chiave pubblica
 * (quella «publishable» / anon: è fatta per stare nel sito). MAI la chiave segreta (service_role). */
window.A2B_CONFIG = {
  nome: 'A2B',
  versione: '0.6.0',
  supabaseUrl: '',
  supabaseChiave: '',
  // ordine dei filtri in Scopri e nel profilo: 'alfabetico' oppure 'uso' (dal più usato nelle ricerche: gli usi si contano già)
  ordineFiltri: 'alfabetico',
  // chiave di GIPHY per cercare le GIF in chat (gratuita su developers.giphy.com). Vuota = nella prova solo GIF di prova
  giphyChiave: ''
};
