-- Migration: 20261208_grant_service_role.sql
-- Memberi izin tabel ke peran service_role (dipakai SUPABASE_SECRET_KEY).
-- Dibutuhkan oleh: skrip seed dan route POST /api/akun (tambah akun).
-- Pada project Supabase baru, izin ini tidak diberikan otomatis.

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
