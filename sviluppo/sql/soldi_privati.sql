-- FOSS v100 — i soldi di un lavoro sono di chi l'ha creato.
-- 1) I conti (preventivo, incassi, spese, fatture dei collaboratori) li vedono e li scrivono solo il titolare
--    dell'archivio e chi ha creato il lavoro (progetti.dati.creatore, fissato dal database: nessuno lo cambia).
--    Il permesso «Vedere i soldi» non apre più niente.
-- 2) Chi li possiede li può condividere dal pannello: conti.dati.condivisi = {"<uuid>": "vede" | "scrive"}.
--    Vale solo per chi lavora al progetto. Chi li ha in condivisione non può cambiare a chi sono condivisi.
-- 3) Chi viene segnato in una spesa («Pagata a») o in una fattura al cliente («Fatturato da») riceve subito
--    una notifica (tipo 'compenso'); chi riceve i conti in condivisione riceve 'soldi_condivisi'.

-- chi ha creato il lavoro (null per i lavori di prima della v100: sono del titolare)
create or replace function public.creatore_progetto(o uuid, p text)
returns uuid language sql stable security definer set search_path = public as $$
  select case when (pr.dati->>'creatore') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then (pr.dati->>'creatore')::uuid end
    from progetti pr where pr.org_id = o and pr.id = p
$$;
-- possiedo i soldi di questo lavoro?
create or replace function public.padrone_soldi(o uuid, p text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (e_titolare(o) or creatore_progetto(o, p) = auth.uid())
$$;
-- come me li hanno condivisi ('vede', 'scrive' o null)
create or replace function public.condivisi_soldi(o uuid, p text, d jsonb)
returns text language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null and lavora_al_progetto(o, p)
                   and jsonb_typeof(d->'condivisi') = 'object'
                   and (d->'condivisi'->>auth.uid()::text) in ('vede','scrive')
              then d->'condivisi'->>auth.uid()::text end
$$;
revoke execute on function public.creatore_progetto(uuid, text) from public, anon;
revoke execute on function public.padrone_soldi(uuid, text) from public, anon;
revoke execute on function public.condivisi_soldi(uuid, text, jsonb) from public, anon;
grant execute on function public.creatore_progetto(uuid, text) to authenticated;
grant execute on function public.padrone_soldi(uuid, text) to authenticated;
grant execute on function public.condivisi_soldi(uuid, text, jsonb) to authenticated;

-- il creatore lo scrive il database: alla nascita è chi crea, poi non cambia più
create or replace function public.fissa_creatore()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.dati := coalesce(new.dati, '{}'::jsonb) || jsonb_build_object('creatore', auth.uid()::text);
    end if;
  else
    if old.dati ? 'creatore' then
      new.dati := coalesce(new.dati, '{}'::jsonb) || jsonb_build_object('creatore', old.dati->'creatore');
    elsif new.dati ? 'creatore' then
      new.dati := new.dati - 'creatore';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_fissa_creatore on public.progetti;
create trigger trg_fissa_creatore before insert or update on public.progetti
  for each row execute function public.fissa_creatore();

-- chi non possiede i soldi non cambia la condivisione
create or replace function public.difendi_condivisi()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or padrone_soldi(new.org_id, new.progetto_id) then return new; end if;
  if tg_op = 'INSERT' then
    new.dati := coalesce(new.dati, '{}'::jsonb) - 'condivisi';
  elsif old.dati ? 'condivisi' then
    new.dati := coalesce(new.dati, '{}'::jsonb) || jsonb_build_object('condivisi', old.dati->'condivisi');
  else
    new.dati := coalesce(new.dati, '{}'::jsonb) - 'condivisi';
  end if;
  return new;
end $$;
drop trigger if exists trg_difendi_condivisi on public.conti;
create trigger trg_difendi_condivisi before insert or update on public.conti
  for each row execute function public.difendi_condivisi();

-- chi può vedere e toccare i conti
drop policy if exists "conti: li vede chi puo' vedere i soldi" on public.conti;
drop policy if exists "conti: li scrive chi puo' toccare i soldi" on public.conti;
drop policy if exists "conti: li aggiorna chi puo' toccare i soldi" on public.conti;
drop policy if exists "conti: li toglie l'amministratore" on public.conti;
drop policy if exists "conti: li vede chi li possiede o li ha in condivisione" on public.conti;
drop policy if exists "conti: li crea chi possiede il lavoro" on public.conti;
drop policy if exists "conti: li aggiorna chi li possiede o li puo' scrivere" on public.conti;
drop policy if exists "conti: li toglie chi li possiede" on public.conti;
create policy "conti: li vede chi li possiede o li ha in condivisione" on public.conti for select
  using (padrone_soldi(org_id, progetto_id) or condivisi_soldi(org_id, progetto_id, dati) is not null);
create policy "conti: li crea chi possiede il lavoro" on public.conti for insert
  with check (padrone_soldi(org_id, progetto_id));
create policy "conti: li aggiorna chi li possiede o li puo' scrivere" on public.conti for update
  using (padrone_soldi(org_id, progetto_id) or condivisi_soldi(org_id, progetto_id, dati) = 'scrive')
  with check (padrone_soldi(org_id, progetto_id) or condivisi_soldi(org_id, progetto_id, dati) = 'scrive');
create policy "conti: li toglie chi li possiede" on public.conti for delete
  using (padrone_soldi(org_id, progetto_id));

-- le notifiche: chi viene segnato in una spesa o in una fattura, chi riceve i conti in condivisione
create or replace function public.notifiche_conti()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  RE constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_nome text; v_chi text; v_m record; v_u text;
begin
  if coalesce(current_setting('foss.silenzio', true), '') = '1' then return null; end if;
  select dati->>'nome' into v_nome from progetti where org_id = new.org_id and id = new.progetto_id;
  v_chi := coalesce(nome_di(auth.uid()), 'Qualcuno');
  for v_m in
    select x.k, s
      from (values ('spese'), ('dirette')) x(k)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(new.dati->x.k) = 'array' then new.dati->x.k else '[]'::jsonb end) s
     where coalesce(s->>'a','') ~ RE
       and (s->>'importo') ~ '^[0-9]+(\.[0-9]+)?$'
       and (tg_op = 'INSERT' or not exists (
             select 1 from jsonb_array_elements(case when jsonb_typeof(old.dati->x.k) = 'array' then old.dati->x.k else '[]'::jsonb end) o
              where o->>'id' = s->>'id' and o->>'a' = s->>'a'))
  loop
    if (v_m.s->>'a')::uuid is distinct from auth.uid()
       and exists (select 1 from membri_org m where m.org_id = new.org_id and m.utente_id = (v_m.s->>'a')::uuid) then
      insert into notifiche (org_id, utente_id, progetto_id, tipo, da, dati)
      values (new.org_id, (v_m.s->>'a')::uuid, null, 'compenso', auth.uid(),
        jsonb_build_object('chi', v_chi, 'progetto', coalesce(v_nome, ''), 'importo', (v_m.s->>'importo')::numeric,
                           'cosa', case when v_m.k = 'dirette' then 'fattura' else 'spesa' end, 'd', v_m.s->>'d', 'n', 1));
    end if;
  end loop;
  if jsonb_typeof(new.dati->'condivisi') = 'object' then
    for v_u in select key from jsonb_each_text(new.dati->'condivisi') where key ~ RE and value in ('vede','scrive')
                 and (tg_op = 'INSERT' or jsonb_typeof(old.dati->'condivisi') is distinct from 'object' or not (old.dati->'condivisi' ? key))
    loop
      perform notifica_a(new.org_id, v_u::uuid, new.progetto_id, 'soldi_condivisi',
        jsonb_build_object('chi', v_chi, 'progetto', coalesce(v_nome, ''), 'scrive', new.dati->'condivisi'->>v_u = 'scrive'));
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists trg_notifiche_conti on public.conti;
create trigger trg_notifiche_conti after insert or update on public.conti
  for each row execute function public.notifiche_conti();
