-- "La soñadora 1.5": 16 partidos over 1.5 (kind 'dreamer15'), además de La soñadora.
begin;

alter table public.tickets drop constraint tickets_kind_check;
alter table public.tickets add constraint tickets_kind_check check (kind in ('regular', 'risky', 'dreamer', 'dreamer15'));
alter table public.tickets drop constraint tickets_ordinal_check;
alter table public.tickets add constraint tickets_ordinal_check check (ordinal between 1 and 6);

create or replace function public.publish_batch(p_batch jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  bid uuid := (p_batch->>'id')::uuid;
  old_id uuid;
  t jsonb;
  s jsonb;
  n int;
  k text;
begin
  if p_batch->>'mode' <> 'live' or jsonb_typeof(p_batch->'tickets') <> 'array'
     or jsonb_array_length(p_batch->'tickets') > 6
     or (select count(*) from jsonb_array_elements(p_batch->'tickets') x where coalesce(x->>'kind', 'regular') = 'regular') > 4
     or (select count(*) from jsonb_array_elements(p_batch->'tickets') x where coalesce(x->>'kind', 'regular') not in ('regular', 'dreamer15')) > 1
     or (select count(*) from jsonb_array_elements(p_batch->'tickets') x where x->>'kind' = 'dreamer15') > 1 then
    raise exception 'Lote inválido';
  end if;
  insert into public.batches(id, day, payload) values (bid, (p_batch->>'day')::date, p_batch)
    on conflict (day) do nothing returning id into old_id;
  if old_id is null then
    select id into old_id from public.batches where day = (p_batch->>'day')::date;
    return old_id;
  end if;
  for t in select value from jsonb_array_elements(p_batch->'tickets') loop
    n := jsonb_array_length(t->'selections');
    k := coalesce(t->>'kind', 'regular');
    if k = 'risky' and n <> 4 then raise exception 'El ticket arriesgado necesita cuatro partidos'; end if;
    if k = 'dreamer' and n not between 6 and 16 then raise exception 'La soñadora necesita de seis a dieciséis partidos'; end if;
    if k = 'dreamer15' and n <> 16 then raise exception 'La soñadora 1.5 necesita dieciséis partidos'; end if;
    if k = 'regular' and n not between 3 and 8 then raise exception 'Cada ticket necesita de tres a ocho partidos'; end if;
    insert into public.tickets(id, batch_id, ordinal, probability, legs, kind)
      values ((t->>'id')::uuid, bid, (t->>'number')::smallint, (t->>'probability')::double precision, n, k);
    for s in select value from jsonb_array_elements(t->'selections') loop
      insert into public.selections(ticket_id, batch_id, match_id, kickoff, market, prediction)
        values ((t->>'id')::uuid, bid, s->'match'->>'id', (s->'match'->>'kickoff')::timestamptz,
          s->>'market', s->'prediction');
    end loop;
  end loop;
  return bid;
end;
$$;

-- Casas de apuestas (1xBet, Melbet) que ya tienen cada partido publicado. La escribe el job
-- /api/jobs/books con OddsPapi; /api/tickets la lee. books: {"1xbet": {"listed": true, "at": "…"}}.
create table if not exists public.book_listings (
  match_id text primary key,
  books jsonb not null default '{}'::jsonb check (jsonb_typeof(books) = 'object'),
  kickoff timestamptz not null
);
alter table public.book_listings enable row level security;
revoke all on public.book_listings from anon, authenticated;
grant all on public.book_listings to service_role;

commit;

-- 06:55 (tras la tanda nueva de las 23:45 de Mazatlán), 14:55 y 22:55 UTC. Dos consultas por
-- vuelta: ~186 al mes de las 250 gratis. Sin pg_cron no hace nada.
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('momios-books', '55 6,14,22 * * *', $cmd$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'buenos_momios_api_url') || '/api/jobs/books',
        headers := jsonb_build_object('Content-Type','application/json','Authorization',
          'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'buenos_momios_cron_secret')),
        body := '{}'::jsonb, timeout_milliseconds := 60000
      );
    $cmd$);
  end if;
end
$do$;
