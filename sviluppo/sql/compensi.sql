-- FOSS v85 — «Guadagnato lavorando insieme» (v87: anche le fatture fatte dal collaboratore al cliente, conti.dati.dirette).
-- In una spesa di un lavoro si può indicare il collaboratore pagato (campo "a" dentro conti.dati.spese).
-- I conti li legge solo chi ha il permesso dei soldi: questa funzione restituisce a ognuno SOLO le spese
-- pagate a lui (giorno, importo, nome del lavoro, chi ha pagato), mai le note né gli altri soldi del lavoro.

create or replace function public.miei_compensi()
returns table(d date, importo numeric, lavoro text, da text)
language sql stable security definer set search_path = public as $$
  select (s->>'d')::date,
         (s->>'importo')::numeric,
         coalesce(nullif(p.dati->>'nome', ''), 'Lavoro'),
         coalesce((select nome_di(m.utente_id) from membri_org m where m.org_id = c.org_id and m.ruolo = 'titolare' limit 1), '')
  from conti c
  -- v87: anche il lavoro che il collaboratore ha fatturato lui al cliente («dirette»)
  cross join lateral jsonb_array_elements(
    (case when jsonb_typeof(c.dati->'spese') = 'array' then c.dati->'spese' else '[]'::jsonb end) ||
    (case when jsonb_typeof(c.dati->'dirette') = 'array' then c.dati->'dirette' else '[]'::jsonb end)) s
  left join progetti p on p.org_id = c.org_id and p.id = c.progetto_id
  where auth.uid() is not null
    and s->>'a' = auth.uid()::text
    and (s->>'d') ~ '^\d{4}-\d{2}-\d{2}$'
    and (s->>'importo') ~ '^[0-9]+(\.[0-9]+)?$'
    and (s->>'d')::date >= current_date - interval '4 years 1 month'
  order by 1
$$;
revoke execute on function public.miei_compensi() from public, anon;
grant execute on function public.miei_compensi() to authenticated;
