-- FOSS v94: GIF e sticker nei commenti delle subtask. Un commento con solo una GIF o uno sticker non ha testo:
-- la notifica dice «🎞️ GIF» o «✨ Sticker» invece di restare vuota.
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.notifiche_elementi'::regproc);
  n := replace(d,
    E'      v_testo := ''📎 '' || left(coalesce(new.dati->''file''->>''nome'', ''file''), 120);\n    end if;\n',
    E'      v_testo := ''📎 '' || left(coalesce(new.dati->''file''->>''nome'', ''file''), 120);\n    end if;\n' ||
    E'    if coalesce(v_testo, '''') = '''' and jsonb_typeof(new.dati->''gif'') = ''object'' then v_testo := ''🎞️ GIF''; end if;\n' ||
    E'    if coalesce(v_testo, '''') = '''' and jsonb_typeof(new.dati->''stk'') = ''object'' then v_testo := ''✨ Sticker''; end if;\n');
  if n = d then raise exception 'notifiche_elementi: punto non trovato'; end if;
  execute n;
end $$;
