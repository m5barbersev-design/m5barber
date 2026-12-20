create or replace function public.salon_dashboard()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'customers', (select count(*) from customers),
    'new_30', (select count(*) from customers where created_at >= now() - interval '30 days'),
    'visits_30', (select count(*) from visits where kind = 'visit' and created_at >= now() - interval '30 days'),
    'visits_month', (select count(*) from visits where kind = 'visit' and created_at >= date_trunc('month', now())),
    'visits_total', (select count(*) from visits where kind = 'visit'),
    'rewards_pending', (select coalesce(sum(rewards), 0) from customers),
    'rewards_used', (select count(*) from visits where kind = 'reward'),
    'referrals', (select count(*) from customers where referred_by is not null),
    'referrals_validated', (
      select count(*) from customers c
      where c.referred_by is not null
        and exists (select 1 from visits v where v.customer_id = c.id and v.kind = 'visit')
    ),
    'weeks', (
      select jsonb_agg(jsonb_build_object('start', w.start, 'visits', (
        select count(*) from visits v
        where v.kind = 'visit' and v.created_at >= w.start and v.created_at < w.start + interval '7 days'
      )) order by w.start)
      from generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '7 days') as w(start)
    ),
    'referrers', coalesce((
      select jsonb_agg(x.obj order by x.n desc, x.first_name, x.id)
      from (
        select p.id, p.first_name, count(*) as n,
          jsonb_build_object(
            'id', p.id,
            'first_name', p.first_name,
            'card_code', p.card_code,
            'count', count(*),
            'validated', count(*) filter (where f.came),
            'referees', jsonb_agg(jsonb_build_object(
              'id', f.id, 'first_name', f.first_name, 'card_code', f.card_code,
              'created_at', f.created_at, 'validated', f.came
            ) order by f.created_at desc)
          ) as obj
        from (
          select c.*, exists (select 1 from visits v where v.customer_id = c.id and v.kind = 'visit') as came
          from customers c where c.referred_by is not null
        ) f
        join customers p on p.id = f.referred_by
        group by p.id
        order by count(*) desc, p.first_name, p.id
        limit 100
      ) x
    ), '[]'::jsonb),
    'loyal', coalesce((
      select jsonb_agg(y.obj order by y.n desc, y.first_name, y.id)
      from (
        select c.id, c.first_name, count(*) as n,
          jsonb_build_object('id', c.id, 'first_name', c.first_name, 'card_code', c.card_code, 'visits', count(*)) as obj
        from visits v join customers c on c.id = v.customer_id
        where v.kind = 'visit'
        group by c.id
        order by count(*) desc, c.first_name, c.id
        limit 5
      ) y
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.salon_dashboard() from public, anon;
grant execute on function public.salon_dashboard() to authenticated, service_role;