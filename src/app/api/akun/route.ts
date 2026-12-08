import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ROLE_VALID = ["admin", "anggota", "advisor"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status });
}

/**
 * POST /api/akun — membuat akun baru (login + profil lab).
 * Hanya boleh dipanggil oleh admin. Service role key hanya dipakai di sini
 * (di server), tidak pernah dikirim ke browser.
 */
export async function POST(request: Request) {
  // 1. Pastikan pemanggil sudah login
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return gagal("Sesi login tidak ditemukan. Silakan masuk kembali.", 401);
  }

  // 2. Pastikan pemanggil adalah admin
  const { data: caller } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (caller?.role !== "admin") {
    return gagal("Akses ditolak: hanya admin yang dapat menambah akun.", 403);
  }

  // 3. Baca & validasi data dari form
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return gagal("Format data tidak valid.", 400);
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return gagal("Format data tidak valid.", 400);
  }

  const body = rawBody as Record<string, unknown>;

  const nama = String(body.nama ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const nim = String(body.nim ?? "").trim();
  const password = String(body.password ?? "");
  const role = String(body.role ?? "");
  const kelompokId = String(body.kelompokId ?? "");

  if (!nama) return gagal("Nama lengkap wajib diisi.", 400);
  if (!EMAIL_REGEX.test(email)) return gagal("Format email tidak valid.", 400);
  if (!nim) return gagal("NIM / NIP wajib diisi.", 400);
  if (password.length < 8) {
    return gagal("Password minimal 8 karakter.", 400);
  }
  if (!ROLE_VALID.includes(role)) return gagal("Peran tidak valid.", 400);
  if (!kelompokId) return gagal("Kelompok wajib dipilih.", 400);

  // 4. Buat akun login, lalu profilnya
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return gagal(
      "Server belum dikonfigurasi: SUPABASE_SECRET_KEY belum diisi.",
      500
    );
  }

  const { data: created, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // langsung aktif, tanpa verifikasi email
      user_metadata: { nama },
    });

  if (authError || !created.user) {
    console.error("[POST /api/akun] createUser gagal:", {
      status: authError?.status,
      code: authError?.code,
      message: authError?.message,
    });
    const msg = authError?.message ?? "";
    const sudahAda =
      authError?.code === "email_exists" ||
      /already|registered|exists/i.test(msg);
    if (sudahAda) {
      return gagal("Email sudah terdaftar.", 409);
    }
    if (authError?.status === 401 || authError?.status === 403) {
      return gagal(
        "Konfigurasi kunci admin Supabase tidak valid (pastikan SUPABASE_SERVICE_ROLE_KEY terpasang).",
        500
      );
    }
    if (authError?.code === "weak_password" || /password/i.test(msg)) {
      return gagal("Password tidak memenuhi syarat keamanan Supabase.", 400);
    }
    return gagal("Gagal membuat akun login.", 400);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    nama,
    nim,
    role,
    kelompok_id: kelompokId,
    email,
  });

  if (profileError) {
    console.error("[POST /api/akun] insert profiles gagal:", {
      code: profileError.code,
      message: profileError.message,
    });
    // Batalkan akun login agar tidak ada akun "setengah jadi"
    await admin.auth.admin.deleteUser(created.user.id);

    if (profileError.code === "23505") {
      return gagal("NIM / NIP sudah dipakai akun lain.", 409);
    }
    if (profileError.code === "23503" || profileError.code === "22P02") {
      return gagal("Kelompok yang dipilih tidak ditemukan.", 400);
    }
    return gagal("Gagal menyimpan profil.", 400);
  }

  return NextResponse.json({ id: created.user.id, email }, { status: 201 });
}
