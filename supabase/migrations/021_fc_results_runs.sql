-- Football Charts: además de 03:08 y 15:08 UTC, vueltas a las 19:08 y 22:08 UTC (12:08 y
-- 15:08 Mazatlán) para traer pronto los resultados de partidos publicados. En esas horas el
-- job solo actualiza ligas con selecciones ya terminadas sin liquidar (las demás siguen con
-- la regla de 10 h); sin ninguna termina sin consultar la API. Sin pg_cron no hace nada.
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('momios-fc', '8,11,14,17 3,15,19,22 * * *', $cmd$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'buenos_momios_api_url') || '/api/jobs/fc',
        headers := jsonb_build_object('Content-Type','application/json','Authorization',
          'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'buenos_momios_cron_secret')),
        body := '{}'::jsonb, timeout_milliseconds := 60000
      );
    $cmd$);
  end if;
end
$do$;
