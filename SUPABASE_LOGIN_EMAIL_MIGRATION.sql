-- Login dengan kode email (menggantikan link token secara bertahap).
-- Jalankan sekali di Supabase SQL Editor sebelum deploy.

-- Sesi login per perangkat. Yang disimpan hanya hash SHA-256 dari token sesi,
-- jadi isi tabel ini tidak bisa dipakai untuk masuk.
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  user_agent text
);
create index if not exists user_sessions_user_id_idx on public.user_sessions (user_id);

-- Catatan permintaan kode & percobaan salah, untuk membatasi spam dan tebak-tebakan kode.
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  kind text not null check (kind in ('request', 'verify_fail')),
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_email_kind_idx on public.login_attempts (email, kind, created_at desc);

-- Hanya server (service role) yang boleh membaca/menulis tabel ini.
alter table public.user_sessions enable row level security;
alter table public.login_attempts enable row level security;
