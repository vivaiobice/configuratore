-- Counts admin reads need owner classification, without granting auth.users SELECT
-- to service_role. Only the service role may invoke this private classification lookup.
create schema if not exists private;
grant usage on schema private to service_role;
create function private.counts_owner_kind(p_owner uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when u.is_anonymous is true then 'guest' else 'user' end
 from auth.users u where u.id=p_owner
$$;
revoke all on function private.counts_owner_kind(uuid) from public,anon,authenticated,service_role;
grant execute on function private.counts_owner_kind(uuid) to service_role;

-- Keep the full admin RPC an invoker with its existing service-only grant.
create or replace function public.counts_admin_read(p_environment text,p_action text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;selected uuid;page_size integer:=least(100,greatest(1,coalesce((p_input->>'limit')::integer,50)));rows jsonb;next_cursor text;
begin
 if p_environment not in ('TEST','LIVE') then raise exception 'VALIDATION_ERROR';end if;
 if p_action='getUserList' then
 selected:=(p_input->>'listId')::uuid;
 select jsonb_build_object('owner',jsonb_build_object('technicalId',l.owner_user_id,'kind',u.owner_kind),'list',l.data||jsonb_build_object('revision',l.revision,'updatedAt',l.updated_at),'counts',coalesce((select jsonb_agg(e.data||jsonb_build_object('revision',e.revision,'updatedAt',e.updated_at)) from public.counts_entries e where e.list_id=l.id and e.deleted_at is null),'[]'::jsonb)) into result from public.counts_lists l join lateral private.counts_owner_kind(l.owner_user_id) u(owner_kind) on u.owner_kind is not null where l.id=selected and l.environment=p_environment and l.deleted_at is null;
 elsif p_action='getSubmission' then
 select jsonb_build_object('submissionId',s.id,'snapshot',s.snapshot,'contact',s.contact,'message',s.message,'acceptedAt',s.accepted_at,'emailState',d.state,'providerAcceptedAt',d.provider_accepted_at) into result from public.counts_submissions s join public.counts_deliveries d on d.submission_id=s.id where s.id=(p_input->>'submissionId')::uuid and s.environment=p_environment;
 elsif p_action='listUserLists' then
 with candidates as (select l.*,u.owner_kind as owner_kind,exists(select 1 from public.counts_submissions s where s.environment=l.environment and s.owner_user_id=l.owner_user_id and s.snapshot->>'listId'=l.id::text) as submitted from public.counts_lists l join lateral private.counts_owner_kind(l.owner_user_id) u(owner_kind) on u.owner_kind is not null where l.environment=p_environment and l.deleted_at is null),page as (select * from candidates where (not p_input?'ownerKind' or owner_kind=p_input->>'ownerKind') and (not p_input?'listStatus' or data->>'status'=p_input->>'listStatus') and (not p_input?'hasSubmission' or submitted=(p_input->>'hasSubmission')::boolean) and (not p_input?'from' or updated_at>=(p_input->>'from')::timestamptz) and (not p_input?'to' or updated_at<=(p_input->>'to')::timestamptz) and (not p_input?'cursor' or id>(p_input->>'cursor')::uuid) order by id limit page_size+1)
 select coalesce(jsonb_agg(jsonb_build_object('listId',id,'title',data->>'title','status',data->>'status','updatedAt',updated_at,'owner',jsonb_build_object('technicalId',owner_user_id,'kind',owner_kind),'hasSubmission',submitted) order by id),'[]'::jsonb) into rows from page;
 elsif p_action='listSubmissions' then
 with page as (select s.*,d.state,d.provider_accepted_at,u.owner_kind as owner_kind from public.counts_submissions s join public.counts_deliveries d on d.submission_id=s.id join lateral private.counts_owner_kind(s.owner_user_id) u(owner_kind) on u.owner_kind is not null where s.environment=p_environment and (not p_input?'ownerKind' or (u.owner_kind)=p_input->>'ownerKind') and (not p_input?'emailState' or d.state=p_input->>'emailState') and (not p_input?'from' or s.accepted_at>=(p_input->>'from')::timestamptz) and (not p_input?'to' or s.accepted_at<=(p_input->>'to')::timestamptz) and (not p_input?'cursor' or s.id>(p_input->>'cursor')::uuid) order by s.id limit page_size+1)
 select coalesce(jsonb_agg(jsonb_build_object('submissionId',id,'listTitle',snapshot->>'listTitle','acceptedAt',accepted_at,'emailState',state,'providerAcceptedAt',provider_accepted_at,'owner',jsonb_build_object('technicalId',owner_user_id,'kind',owner_kind)) order by id),'[]'::jsonb) into rows from page;
 else raise exception 'VALIDATION_ERROR';end if;
 if rows is not null then
 if jsonb_array_length(rows)>page_size then next_cursor:=coalesce(rows->(page_size-1)->>'listId',rows->(page_size-1)->>'submissionId');rows:=rows-page_size;end if;return jsonb_build_object('items',rows,'nextCursor',next_cursor);
 end if;
 if result is null then raise exception 'NOT_FOUND_OR_FORBIDDEN';end if;return result;
end $$;
revoke all on function public.counts_admin_read(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.counts_admin_read(text,text,jsonb) to service_role;
