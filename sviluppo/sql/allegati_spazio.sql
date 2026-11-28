-- FOSS v83 — immagini e file nella scheda dello spazio.
-- Stanno nello stesso archivio «allegati» dei lavori, nella cartella <org>/spazi/<id spazio>/.
-- Li vede chi vede lo spazio; li carica chi può modificare gli spazi; li toglie chi li ha caricati o il titolare.

create or replace function public.vede_allegato(p_nome text)
 returns boolean
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare v_org text := split_part(coalesce(p_nome, ''), '/', 1); v_p text := split_part(coalesce(p_nome, ''), '/', 2);
        v_s text := split_part(coalesce(p_nome, ''), '/', 3);
begin
  if v_org !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or v_p !~ '^[A-Za-z0-9_-]{1,80}$' then
    return false;
  end if;
  -- i file di uno spazio
  if v_p = 'spazi' then
    if v_s !~ '^[A-Za-z0-9_-]{1,80}$' then return false; end if;
    return e_titolare(v_org::uuid) or exists (select 1 from spazi s where s.org_id = v_org::uuid and s.id = v_s and vede_spazio(s.org_id, s.id, s.dati));
  end if;
  return e_titolare(v_org::uuid) or lavora_al_progetto(v_org::uuid, v_p);
end $function$;

-- caricare un file in uno spazio: serve anche il permesso di modificare gli spazi
create or replace function public.carica_allegato_ok(p_nome text)
 returns boolean
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not vede_allegato(p_nome) then return false; end if;
  if split_part(p_nome, '/', 2) = 'spazi' then
    return e_titolare(split_part(p_nome, '/', 1)::uuid) or puo(split_part(p_nome, '/', 1)::uuid, 'spazi');
  end if;
  return true;
end $function$;
revoke execute on function public.carica_allegato_ok(text) from public, anon;
grant execute on function public.carica_allegato_ok(text) to authenticated;

drop policy if exists "allegati: li carica chi lavora al lavoro" on storage.objects;
create policy "allegati: li carica chi lavora al lavoro" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'allegati' and carica_allegato_ok(name) and allegato_sicuro(name));
