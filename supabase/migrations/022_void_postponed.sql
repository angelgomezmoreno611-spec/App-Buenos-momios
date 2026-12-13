-- Partidos aplazados/cancelados/suspendidos que siguen sin jugarse 48 h después de su hora:
-- la API los manda como 'void' (anulado, como en las casas de apuestas) y el ticket se decide
-- con los demás: perdido si alguno falló, ganado si todos los demás se cumplieron (al menos
-- uno). Un anulado es definitivo. Todos anulados → revisión.
begin;

alter table public.selections drop constraint selections_result_check;
alter table public.selections add constraint selections_result_check
  check (result in ('pending','won','lost','review','void'));

create or replace function public.apply_results(p_results jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  r jsonb;
  tid uuid;
  next_status text;
begin
  for r in select value from jsonb_array_elements(p_results) loop
    update public.selections set result = r->>'result', score = r->>'score', checked_at = now()
      where match_id = r->>'matchId' and result in ('pending','review');
  end loop;
  -- Actualizar resultados y crear avisos ocurre en una sola transacción.
  for tid in select id from public.tickets where status in ('pending','review') order by id for update loop
    select case
      when count(*) <> (select legs from public.tickets where id = tid) then 'review'
      when bool_or(result = 'lost') then 'lost'
      when bool_and(result in ('won','void')) and bool_or(result = 'won') then 'won'
      when bool_or(result = 'review') or bool_and(result = 'void') then 'review'
      else 'pending' end
      into next_status from public.selections where ticket_id = tid;
    update public.tickets set status = next_status where id = tid;
    if next_status = 'won' then
      insert into public.notification_outbox(user_id, batch_id, ticket_id, token)
        select d.user_id, t.batch_id, tid, d.token
        from public.tickets t cross join public.devices d
        where t.id = tid
        on conflict (ticket_id, token) do nothing;
    end if;
  end loop;
end;
$$;

commit;
