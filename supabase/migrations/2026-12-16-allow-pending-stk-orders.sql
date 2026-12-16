-- Allow checkout to create an unpaid order before requesting an STK push.
-- The sentinel is never persisted as a payment receipt; the order pay_code remains NULL.
do $$
declare d text; olddef text;
begin
 olddef:=pg_get_functiondef('public.create_guest_order(text,text,text,text,text,text,text,text,jsonb,text,numeric,text)'::regprocedure);
 d:=olddef;
 if position('STK_PENDING' in d)>0 then return; end if;
 d:=replace(d,
  'if char_length(pay_code_clean)<4 or char_length(pay_code_clean)>120 or coalesce(p_pay_amount,0)<=0 then',
  'if (pay_code_clean <> ''STK_PENDING'' and (char_length(pay_code_clean)<4 or char_length(pay_code_clean)>120)) or coalesce(p_pay_amount,0)<=0 then');
 d:=replace(d,
  'if exists (select 1 from public.orders o where upper(o.pay_code)=pay_code_clean) then',
  'if pay_code_clean <> ''STK_PENDING'' and exists (select 1 from public.orders o where upper(o.pay_code)=pay_code_clean and o.pay_verified=true) then');
 d:=replace(d,
  'pay_code_clean,p_pay_amount,false,null,0);',
  'nullif(pay_code_clean,''STK_PENDING''),p_pay_amount,false,null,0);');
 if d=olddef then raise exception 'Could not patch create_guest_order safely'; end if;
 execute d;
end $$;
