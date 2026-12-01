-- FOSS.chat 2.9.23
-- 1. Quante volte è stato scaricato un file: chat_messaggi.scaricato, che cresce con chat_scaricato().
-- 2. Cambiare o togliere l'immagine di un gruppo non scrive più il messaggio nella chat.
-- 3. chat_sistema() scrive con chat.interno = 1: i messaggi del server (nome del gruppo cambiato, persone
--    aggiunte...) passano anche nelle chat con il lavoro finito (2.9.22), dove gli utenti non possono scrivere.

alter table public.chat_messaggi add column if not exists scaricato integer not null default 0;

create or replace function public.chat_scaricato(p_msg uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_conv uuid; v_n integer;
begin
  if auth.uid() is null then return null; end if;
  select conv_id into v_conv from chat_messaggi where id = p_msg and not eliminato and tipo in ('file', 'foto', 'video', 'vocale');
  if v_conv is null or not chat_membro(v_conv) then return null; end if;
  update chat_messaggi set scaricato = scaricato + 1 where id = p_msg returning scaricato into v_n;
  return v_n;
end $$;
revoke execute on function public.chat_scaricato(uuid) from public, anon;
grant execute on function public.chat_scaricato(uuid) to authenticated;

create or replace function public.chat_sistema(p_conv uuid, p_testo text)
returns void language plpgsql security definer set search_path = public as $$
declare v_prima text := coalesce(current_setting('chat.interno', true), '');
begin
  perform set_config('chat.interno', '1', true);
  insert into chat_messaggi (conv_id, autore, tipo, testo) values (p_conv, auth.uid(), 'sistema', left(p_testo, 300));
  perform set_config('chat.interno', v_prima, true);
end $$;
revoke execute on function public.chat_sistema(uuid, text) from public, anon, authenticated;

do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.chat_modifica_gruppo'::regproc);
  n := replace(d, E'    perform chat_sistema(p_conv, v_chi || '' ha tolto l''''immagine del gruppo'');\n', '');
  n := replace(n, E'    perform chat_sistema(p_conv, v_chi || '' ha cambiato l''''immagine del gruppo'');\n', '');
  if n = d or position('immagine del gruppo' in n) > 0 then raise exception 'chat_modifica_gruppo: punto non trovato'; end if;
  execute n;
end $$;
