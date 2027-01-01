import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from './counts-support.mjs';

test('the bounded activation SQL exercises all installed Counts migrations and rolls fixtures back',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema private;
      grant usage on schema auth to service_role;
      create table auth.users(id uuid primary key,is_anonymous boolean);
      create function auth.uid() returns uuid language sql as $$
        select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
      $$;
    `);
    await db.exec(`
      create table private.guest_transfer_grants(token_hash text,guest_user_id uuid,claimed_by_user_id uuid,consumed_at timestamptz);
      create table public.projects(id uuid primary key,owner_user_id uuid,environment text,deleted_at timestamptz);
      create table public.project_fields(project_id uuid,owner_user_id uuid,client_field_id text,deleted_at timestamptz);
      insert into auth.users values ('00000000-0000-4000-8000-000000000010',false),('00000000-0000-4000-8000-000000000011',true);
    `);
    const root=new URL('../',import.meta.url);
    const migrations=(await readdir(new URL('supabase/migrations/',root))).filter(name=>/_(?:counts_v1|counts_verified_guest_transfer|counts_reading_moves|counts_admin_owner_kind)\.sql$/.test(name)).sort();
    assert.equal(migrations.length,4);
    for(const name of migrations)await db.exec(await readFile(new URL('supabase/migrations/'+name,root),'utf8'));
    assert.equal((await db.query("select has_table_privilege('service_role','auth.users','SELECT') as allowed")).rows[0].allowed,false);
    const guestResult=await db.exec("set role service_role; select private.counts_owner_kind('00000000-0000-4000-8000-000000000011') as kind; reset role;");
    assert.equal(guestResult[1].rows[0].kind,'guest');
    const script=await readFile(new URL('scripts/verify-counts-activation.sql',root),'utf8');
    assert.match(script,/statement_timeout='12s'/);
    const results=await db.exec(script);
    assert.match(results.at(-1).rows[0].verification,/^PASS:/);
    for(const table of ['counts_lists','counts_entries','counts_operations','counts_notice_receipts','counts_submissions','counts_deliveries']){
      assert.equal((await db.query('select count(*)::int as n from public.'+table)).rows[0].n,0,table+' fixtures rolled back');
    }
    assert.equal((await db.query('select count(*)::int as n from auth.users')).rows[0].n,2);
  }finally{await db.close();}
});
