-- Run as the database administrator after all four Counts migrations.
-- No Auth/profile/project changes or provider calls. Every Counts fixture rolls back.
-- An existing permanent Auth identity is needed only to satisfy foreign keys.
begin;
set local lock_timeout='2s';
set local statement_timeout='12s';
set local idle_in_transaction_session_timeout='15s';

do $$
declare
  owner_id uuid; list_id uuid:=gen_random_uuid(); entry_id uuid:=gen_random_uuid();
  operation_id uuid:=gen_random_uuid(); submission_id uuid:=gen_random_uuid();
  list_value jsonb; entry_value jsonb; first_result jsonb; accepted jsonb;
  snapshot jsonb; contact jsonb:='{"firstName":"Fixture","lastName":"Verification","phone":"000","email":"fixture@example.invalid","companyName":""}';
  table_name text; function_name text; denied boolean;
begin
  select id into owner_id from auth.users where is_anonymous is false order by id limit 1;
  if owner_id is null then raise exception 'verification prerequisite: permanent Auth owner required'; end if;
  foreach table_name in array array['counts_lists','counts_entries','counts_operations','counts_notice_receipts','counts_submissions','counts_deliveries'] loop
    if not exists(select 1 from pg_class where oid=to_regclass('public.'||table_name) and relrowsecurity) then raise exception 'FAIL: RLS missing on %',table_name; end if;
    if has_table_privilege('anon','public.'||table_name,'SELECT') or has_table_privilege('authenticated','public.'||table_name,'INSERT,UPDATE,DELETE') then raise exception 'FAIL: exposed table privileges on %',table_name; end if;
  end loop;
  foreach function_name in array array['counts_apply(uuid,text,uuid,text,bigint,jsonb)','counts_accept_submission(uuid,text,uuid,jsonb,jsonb,text,text,text)','counts_claim_delivery(uuid,text,uuid,jsonb)','counts_finish_delivery(uuid,text,uuid,text,text)','counts_admin_read(text,text,jsonb)'] loop
    if has_function_privilege('authenticated','public.'||function_name,'EXECUTE') or has_function_privilege('anon','public.'||function_name,'EXECUTE') then raise exception 'FAIL: exposed service routine %',function_name; end if;
  end loop;
  if has_function_privilege('authenticated','private.counts_owner_kind(uuid)','EXECUTE') or has_function_privilege('anon','private.counts_owner_kind(uuid)','EXECUTE') then raise exception 'FAIL: exposed private owner classification'; end if;
  list_value:=jsonb_build_object('listId',list_id,'title','Counts rollback verification','status','open','deleted',false);
  first_result:=public.counts_apply(owner_id,'TEST',operation_id,'list',0,list_value);
  if public.counts_apply(owner_id,'TEST',operation_id,'list',0,list_value)<>first_result then raise exception 'FAIL: operation replay'; end if;
  denied:=false;
  begin perform public.counts_apply(owner_id,'TEST',operation_id,'list',0,list_value||'{"title":"Changed"}'::jsonb);
  exception when others then if sqlerrm='VALIDATION_ERROR' then denied:=true; else raise; end if; end;
  if not denied then raise exception 'FAIL: operation payload substitution'; end if;
  entry_value:=jsonb_build_object('countId',entry_id,'listId',list_id,'category','plants','title','Standalone reading','quantity',7,'notes','Rollback fixture','field',null,'deleted',false);
  first_result:=public.counts_apply(owner_id,'TEST',gen_random_uuid(),'count',0,entry_value);
  if first_result->'value'->'field' is distinct from 'null'::jsonb then raise exception 'FAIL: standalone field'; end if;
  snapshot:=jsonb_build_object('listId',list_id,'listTitle',list_value->>'title','entries',jsonb_build_array((first_result->'value')-'deleted'));
  accepted:=public.counts_accept_submission(owner_id,'TEST',submission_id,snapshot,contact,'','verification-v1','verification-v1');
  if public.counts_accept_submission(owner_id,'TEST',submission_id,snapshot,contact,'','verification-v1','verification-v1')<>accepted then raise exception 'FAIL: submission replay'; end if;
  if not (public.counts_claim_delivery(owner_id,'TEST',submission_id,'{"text":"No provider is invoked"}') ->>'send')::boolean then raise exception 'FAIL: first delivery lease'; end if;
  if (public.counts_claim_delivery(owner_id,'TEST',submission_id,'{"text":"Different retry body"}') ->>'send')::boolean then raise exception 'FAIL: duplicate concurrent delivery'; end if;
  perform public.counts_finish_delivery(owner_id,'TEST',submission_id,'provider_accepted','fixture-only-no-real-provider');
  if (public.counts_claim_delivery(owner_id,'TEST',submission_id,'{}') ->>'send')::boolean then raise exception 'FAIL: accepted delivery replay'; end if;
  perform set_config('counts_verify.fixture',jsonb_build_object('owner',owner_id,'other',gen_random_uuid(),'list',list_id,'entry',entry_id,'submission',submission_id)::text,true);
end $$;

set local role authenticated;
do $$
declare v jsonb:=current_setting('counts_verify.fixture')::jsonb; n integer;
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v->>'owner','role','authenticated','is_anonymous',false)::text,true);
  select count(*) into n from public.counts_entries where id=(v->>'entry')::uuid and data->'field'='null'::jsonb;
  if n<>1 then raise exception 'FAIL: owner standalone read'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',v->>'other','role','authenticated','is_anonymous',false,'app_metadata',jsonb_build_object('role','admin'),'user_metadata',jsonb_build_object('role','admin'))::text,true);
  select count(*) into n from public.counts_lists where id=(v->>'list')::uuid;
  if n<>0 then raise exception 'FAIL: cross-owner read, including forged admin claims'; end if;
end $$;
reset role;

set local role service_role;
do $$
declare v jsonb:=current_setting('counts_verify.fixture')::jsonb; result jsonb; denied boolean:=false;
begin
  if private.counts_owner_kind((v->>'other')::uuid) is not null then raise exception 'FAIL: nonexistent Auth owner classification'; end if;
  result:=public.counts_admin_read('TEST','getUserList',jsonb_build_object('listId',v->>'list'));
  if (result->'owner'->>'technicalId') is distinct from (v->>'owner') or jsonb_array_length(result->'counts') is distinct from 1 then raise exception 'FAIL: scoped admin snapshot'; end if;
  result:=public.counts_admin_read('TEST','listUserLists',jsonb_build_object('from',now(),'to',now(),'ownerKind','user','limit',1));
  if (result->'items'->0->>'listId') is distinct from (v->>'list') then raise exception 'FAIL: service-role list scan'; end if;
  result:=public.counts_admin_read('TEST','listSubmissions',jsonb_build_object('from',now(),'to',now(),'ownerKind','user','limit',1));
  if (result->'items'->0->>'submissionId') is distinct from (v->>'submission') then raise exception 'FAIL: service-role submission scan'; end if;
  result:=public.counts_admin_read('TEST','getSubmission',jsonb_build_object('submissionId',v->>'submission'));
  if (result->>'submissionId') is distinct from (v->>'submission') then raise exception 'FAIL: service-role submission snapshot'; end if;
  begin perform public.counts_admin_read('LIVE','getUserList',jsonb_build_object('listId',v->>'list'));
  exception when others then if sqlerrm='NOT_FOUND_OR_FORBIDDEN' then denied:=true; else raise; end if; end;
  if not denied then raise exception 'FAIL: admin environment isolation'; end if;
  if (select count(*) from public.counts_submissions where id=(v->>'submission')::uuid)<>1 or (select attempts from public.counts_deliveries where submission_id=(v->>'submission')::uuid)<>1 then raise exception 'FAIL: submission/delivery cardinality'; end if;
end $$;
reset role;
rollback;
select 'PASS: service ACLs, RLS, standalone storage, immutable replay, delivery lease and admin scope; fixtures rolled back; no email sent' as verification;
