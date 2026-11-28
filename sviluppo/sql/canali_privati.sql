-- FOSS.chat 2.9.21 — «in linea» e «sta scrivendo» su canali privati.
-- Prima erano canali pubblici del tempo reale: chiunque avesse la chiave pubblica del sito poteva ascoltarli,
-- e ogni utente riceveva il «sta scrivendo» di tutte le chat, anche di quelle in cui non è.
-- Ora:
--   * «in linea» (presenza): canale privato 'fosschat-presenza', solo per chi ha un profilo FOSS;
--   * «sta scrivendo»: ognuno ascolta solo il proprio canale privato 'fosschat-scrive:<id>'; chi scrive chiama
--     chat_scrivo() e il database lo manda soltanto agli altri membri di quella chat.

-- 1. chi può ascoltare e farsi vedere
drop policy if exists "fosschat: presenza, la vede chi ha un profilo" on realtime.messages;
create policy "fosschat: presenza, la vede chi ha un profilo" on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'fosschat-presenza' and extension = 'presence'
         and exists (select 1 from public.profili where id = (select auth.uid())));

drop policy if exists "fosschat: presenza, si fa vedere chi ha un profilo" on realtime.messages;
create policy "fosschat: presenza, si fa vedere chi ha un profilo" on realtime.messages
  for insert to authenticated
  with check (realtime.topic() = 'fosschat-presenza' and extension = 'presence'
              and exists (select 1 from public.profili where id = (select auth.uid())));

drop policy if exists "fosschat: sta scrivendo, solo il proprio canale" on realtime.messages;
create policy "fosschat: sta scrivendo, solo il proprio canale" on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'fosschat-scrive:' || (select auth.uid())::text and extension = 'broadcast');

-- 2. «sto scrivendo» (o «sto registrando»): arriva solo agli altri membri della chat
create or replace function public.chat_scrivo(p_conv uuid, p_cosa text default 'scrive')
returns void language plpgsql security definer set search_path = public as $$
declare v_io uuid := auth.uid(); m record;
begin
  if v_io is null then return; end if;
  if not exists (select 1 from chat_membri where conv_id = p_conv and utente_id = v_io) then return; end if;
  if exists (select 1 from chat_conversazioni where id = p_conv and solo_avvisi) then return; end if;
  for m in select utente_id from chat_membri where conv_id = p_conv and utente_id <> v_io loop
    perform realtime.send(
      jsonb_build_object('conv', p_conv, 'chi', v_io, 'cosa', case when p_cosa in ('scrive', 'registra') then p_cosa else 'scrive' end),
      'scrive', 'fosschat-scrive:' || m.utente_id::text, true);
  end loop;
end $$;
revoke execute on function public.chat_scrivo(uuid, text) from public, anon;
grant execute on function public.chat_scrivo(uuid, text) to authenticated;
