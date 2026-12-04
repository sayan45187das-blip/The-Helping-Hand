-- Row level security for The Helping Hand.
--
-- The API server authenticates every request itself (JWT) and talks to PostgREST
-- with the project's publishable key, which is public (it ships to the browser).
-- To make sure that key cannot read or write app data directly, every table is
-- protected by an RLS policy that only opens for requests carrying the server's
-- gateway header. Replace <<GATEWAY_SECRET>> with the value of DB_GATEWAY_SECRET
-- from server/.env, then run this file in the Supabase SQL editor.

do $do$
declare
  t text;
  sec text := '<<GATEWAY_SECRET>>';
  tables text[] := array[
    'users', 'user_settings', 'help_requests', 'help_offers', 'volunteers',
    'resources', 'resource_bookmarks', 'community_posts', 'community_likes',
    'community_replies', 'ai_conversations', 'ai_messages', 'chat_messages'
  ];
begin
  foreach t in array tables
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists api_gateway on public.%I', t);
    execute format(
      'create policy api_gateway on public.%I for all to anon, authenticated '
      'using (coalesce(current_setting(''request.headers'', true), ''{}'')::json->>''x-app-gateway'' = %L) '
      'with check (coalesce(current_setting(''request.headers'', true), ''{}'')::json->>''x-app-gateway'' = %L)',
      t, sec, sec
    );
  end loop;
end
$do$;

-- Belt and braces: no table access for the browser-facing roles beyond what the
-- policy above allows (PostgREST still needs the base grants).
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- Verify with the publishable key (should return an empty array):
--   curl "$SUPABASE_URL/rest/v1/users?select=id" -H "apikey: $SUPABASE_KEY"
