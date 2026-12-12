-- FOSS v104: ci si registra solo su invito (migrazione foss_v104_solo_su_invito)
create or replace function public.solo_su_invito()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inv text := nullif(new.raw_user_meta_data->>'invito', '');
begin
  if exists (
    select 1 from public.inviti i
    where i.usato = false and i.org_id is not null and i.creato_il > now() - interval '90 days'
      and ( lower(i.email) = lower(new.email)
            or (i.email is null and inv is not null and i.id::text = inv) )
  ) then
    return new;
  end if;
  raise exception 'FOSS_SOLO_INVITO: ci si registra solo con un invito' using errcode = '42501';
end $$;
revoke execute on function public.solo_su_invito() from public, anon, authenticated;

drop trigger if exists prima_solo_su_invito on auth.users;
create trigger prima_solo_su_invito before insert on auth.users
  for each row execute function public.solo_su_invito();

revoke execute on function public.fissa_creatore() from public, anon, authenticated;
revoke execute on function public.difendi_condivisi() from public, anon, authenticated;
revoke execute on function public.notifiche_conti() from public, anon, authenticated;
