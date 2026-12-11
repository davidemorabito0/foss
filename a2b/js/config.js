/* Hey U! · impostazioni
 * Lasciando vuoti supabaseUrl e supabaseChiave l'app parte in MODALITÀ PROVA:
 * persone inventate, tutto salvato solo nel browser.
 * Per andare online: incolla qui l'indirizzo del progetto Supabase e la chiave pubblica
 * (quella «publishable» / anon: è fatta per stare nel sito). MAI la chiave segreta (service_role). */
window.A2B_CONFIG = {
  nome: 'Hey U!',
  versione: '0.10.0',
  supabaseUrl: '',
  supabaseChiave: '',
  // ordine dei filtri in Scopri e nel profilo: 'alfabetico' oppure 'uso' (dal più usato nelle ricerche: gli usi si contano già)
  ordineFiltri: 'alfabetico',
  // dopo l'accesso tutto il sito resta oscurato finché non si scrive questo codice (per ora uguale per tutti)
  codiceApp: '0000',
  // l'indirizzo email dei contatti (privacy, segnalazioni, autorità): obbligatorio per le regole europee prima del lancio
  contattoEmail: '',
  // chiave di GIPHY per cercare le GIF in chat (gratuita su developers.giphy.com). Vuota = nella prova solo GIF di prova
  giphyChiave: ''
};
