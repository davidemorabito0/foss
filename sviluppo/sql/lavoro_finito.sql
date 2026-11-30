-- FOSS.chat 2.9.22 — «LAVORO FINITO»: un gruppo si chiude quando il lavoro è finito.
-- Nessuno ci scrive più (lo blocca il database); si può riaprire. Ognuno decide se tenerla tra le chat
-- o spostarla tra i «Lavori completati» (usa chat_membri.archiviata, la stessa dell'archivio).

alter table public.chat_conversazioni add column if not exists finito_il timestamptz;
alter table public.chat_conversazioni add column if not exists finito_da uuid references auth.users(id) on delete set null;

-- chiude o riapre: solo gli amministratori del gruppo (o l'amministratore di FOSS che ne fa parte)
create or replace function public.chat_lavoro_finito(p_conv uuid, p_finito boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_io uuid := auth.uid(); v_c record; v_chi text;
begin
  if v_io is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into v_c from chat_conversazioni where id = p_conv;
  if v_c is null or v_c.tipo <> 'gruppo' or v_c.solo_avvisi then raise exception 'non si può' using errcode = '42501'; end if;
  if not exists (select 1 from chat_membri where conv_id = p_conv and utente_id = v_io and (ruolo = 'admin' or e_admin_foss())) then
    raise exception 'solo chi amministra il gruppo' using errcode = '42501';
  end if;
  if p_finito = (v_c.finito_il is not null) then return; end if;
  update chat_conversazioni set finito_il = case when p_finito then now() end, finito_da = case when p_finito then v_io end where id = p_conv;
  v_chi := coalesce(nome_di(v_io), 'Qualcuno');
  perform set_config('chat.interno', '1', true);
  insert into chat_messaggi (conv_id, autore, tipo, testo)
    values (p_conv, v_io, 'sistema', case when p_finito then '✅ ' || v_chi || ' ha segnato il lavoro come finito: la chat è chiusa'
                                          else v_chi || ' ha riaperto la chat' end);
  perform set_config('chat.interno', '', true);
end $$;
revoke execute on function public.chat_lavoro_finito(uuid, boolean) from public, anon;
grant execute on function public.chat_lavoro_finito(uuid, boolean) to authenticated;

do $$ declare d text; n text; begin
  -- in una chat finita non scrive più nessuno (nemmeno messaggi di sistema dal telefono)
  d := pg_get_functiondef('public.chat_prima_del_messaggio'::regproc);
  n := replace(d, E'  if new.tipo = ''sistema'' then return new; end if;\n',
    E'  -- 2.9.22: lavoro finito, la chat è chiusa\n' ||
    E'  if auth.uid() is not null and not v_interno and exists (select 1 from chat_conversazioni where id = new.conv_id and finito_il is not null) then\n' ||
    E'    raise exception ''il lavoro è finito: la chat è chiusa'' using errcode = ''42501'';\n' ||
    E'  end if;\n' ||
    E'  if new.tipo = ''sistema'' then return new; end if;\n');
  if n = d then raise exception 'chat_prima_del_messaggio: punto non trovato'; end if;
  execute n;

  -- l'elenco delle chat dice quali sono finite
  d := pg_get_functiondef('public.chat_elenco'::regproc);
  n := replace(d, E'''solo_avvisi'', c.solo_avvisi,', E'''solo_avvisi'', c.solo_avvisi, ''finito_il'', c.finito_il,');
  if n = d then raise exception 'chat_elenco: punto non trovato'; end if;
  execute n;
end $$;
