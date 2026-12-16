-- Prevent a new STK prompt from being started for an order already paid or closed.
do $$
declare d text; olddef text;
begin
 olddef:=pg_get_functiondef('public.mpesa_worker_authorize(text,text,text,integer)'::regprocedure);
 d:=replace(olddef,
  'select o.ref,o.phone,o.subtotal,o.status into v_order',
  'select o.ref,o.phone,o.subtotal,o.status,o.pay_verified into v_order');
 d:=replace(d,
  'if v_order.status in (''declined'',''cancelled'') then return jsonb_build_object(''ok'',false,''reason'',''This order is no longer payable.''); end if;',
  'if coalesce(v_order.pay_verified,false) or v_order.status in (''paid'',''declined'',''cancelled'') then return jsonb_build_object(''ok'',false,''reason'',''This order is already paid or no longer payable.''); end if;');
 if d=olddef then raise exception 'Could not harden worker order authorization'; end if;
 execute d;
end $$;
