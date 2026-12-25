-- Public social-proof feed: disclose only opted-in, verified paid orders.
create or replace function public.recent_purchases()
returns table(buyer text, area text, item text, created_at timestamptz)
language sql
stable
security definer
set search_path to ''
as $function$
  select
    case
      when nullif(trim(o.customer_name), '') is null then 'A customer'
      when position(' ' in trim(o.customer_name)) > 0
        then initcap(split_part(trim(o.customer_name), ' ', 1)) || ' ' ||
             upper(left(split_part(trim(o.customer_name), ' ', 2), 1)) || '.'
      else initcap(split_part(trim(o.customer_name), ' ', 1))
    end,
    o.county,
    i.v->>'name',
    o.created_at
  from public.orders o
  cross join lateral (
    select e.v
    from jsonb_array_elements(o.items) with ordinality e(v, n)
    where e.v ? 'product_id'
      and coalesce(e.v->>'custom_payment', 'false') <> 'true'
    order by e.n
    limit 1
  ) i
  where o.status = 'paid'
    and o.pay_verified is true
    and o.social_proof_consent is true
    and o.created_at > now() - interval '60 days'
  order by o.created_at desc
  limit 15
$function$;
