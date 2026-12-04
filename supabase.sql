-- ============================================================
-- Madriguera · tablas, permisos y almacenamiento en Supabase
-- Pega TODO esto en  SQL Editor → New query  y presiona  Run.
-- Se puede volver a ejecutar sin problema.
-- ============================================================

-- 1) Tus datos: una fila por sección (materias, tareas, docentes…)
create table if not exists public.docs (
  user_id    uuid        not null references auth.users(id) on delete cascade,
  key        text        not null check (key in ('cursos','docentes','tareas','grupos','recs','mats','cfg','hist')),
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.docs enable row level security;

drop policy if exists "docs_select_propias" on public.docs;
drop policy if exists "docs_insert_propias" on public.docs;
drop policy if exists "docs_update_propias" on public.docs;
drop policy if exists "docs_delete_propias" on public.docs;

-- Cada persona solo puede ver y cambiar SUS filas
create policy "docs_select_propias" on public.docs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "docs_insert_propias" on public.docs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "docs_update_propias" on public.docs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "docs_delete_propias" on public.docs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Cambios en vivo (lo que anotas en el celular aparece en la compu)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs'
  ) then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- 2) Tus archivos (Materiales): carpeta privada, hasta 20 MB por archivo
insert into storage.buckets (id, name, public, file_size_limit)
values ('materiales', 'materiales', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

drop policy if exists "materiales_ver_propios"    on storage.objects;
drop policy if exists "materiales_subir_propios"  on storage.objects;
drop policy if exists "materiales_cambiar_propios" on storage.objects;
drop policy if exists "materiales_borrar_propios" on storage.objects;

-- Cada archivo se guarda en una carpeta con el id de su dueño
create policy "materiales_ver_propios" on storage.objects for select to authenticated
  using (bucket_id = 'materiales' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiales_subir_propios" on storage.objects for insert to authenticated
  with check (bucket_id = 'materiales' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiales_cambiar_propios" on storage.objects for update to authenticated
  using (bucket_id = 'materiales' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiales_borrar_propios" on storage.objects for delete to authenticated
  using (bucket_id = 'materiales' and (storage.foldername(name))[1] = (select auth.uid())::text);
