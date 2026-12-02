"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { User, UserRole } from "@/types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ErrorState } from "@/components/common/error-state";

interface RoleContextType {
  role: UserRole;
  currentUser: User;
  signOut: () => Promise<void>;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

interface KelompokRef {
  id: string;
  nama: string;
  jenis: "tim_riset" | "ukm";
  target_jam_mingguan: number | null;
}

interface ProfileRow {
  id: string;
  nama: string;
  nim: string;
  role: UserRole;
  avatar_url: string | null;
  email: string;
  kelompok_id: string;
  // PostgREST mengembalikan objek untuk relasi to-one, tetapi tipe
  // hasil inferensi supabase-js membacanya sebagai array. Tangani keduanya.
  kelompok: KelompokRef | KelompokRef[] | null;
}

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80";

const PROFILE_SELECT =
  "id, nama, nim, role, avatar_url, email, kelompok_id, kelompok (id, nama, jenis, target_jam_mingguan)";

function mapProfile(p: ProfileRow): User {
  const kelompok = Array.isArray(p.kelompok) ? p.kelompok[0] ?? null : p.kelompok;

  return {
    id: p.id,
    name: p.nama,
    nimOrNip: p.nim,
    role: p.role,
    avatar: p.avatar_url || DEFAULT_AVATAR,
    email: p.email,
    team: kelompok?.nama || "Umum",
    teamId: kelompok?.id,
    teamType: kelompok?.jenis,
    weeklyTargetHours: kelompok?.target_jam_mingguan ?? null,
  };
}

function Splash({ text }: { text: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f0f8ff] text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
      <p className="text-xs font-medium">{text}</p>
    </div>
  );
}

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const supabase = createClient();
    let active = true;

    async function loadProfile(userId: string | undefined) {
      if (!active) return;

      if (!userId) {
        setCurrentUser(null);
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select(PROFILE_SELECT)
        .eq("id", userId)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        setCurrentUser(null);
        setErrorMsg(
          "Akun ini belum memiliki profil lab. Hubungi admin laboratorium."
        );
      } else {
        setCurrentUser(mapProfile(data as ProfileRow));
        setErrorMsg("");
      }
      setIsLoading(false);
    }

    supabase.auth.getUser().then(({ data }) => loadProfile(data.user?.id));

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "INITIAL_SESSION") return;
        setTimeout(() => loadProfile(session?.user?.id), 0);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isLoading && !currentUser && !errorMsg) {
      router.replace("/login");
    }
  }, [isLoading, currentUser, errorMsg, router]);

  const signOut = async () => {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0f8ff] px-4">
        <ErrorState
          title="Supabase Belum Dikonfigurasi"
          message="Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local, lalu restart server."
          className="max-w-md"
        />
      </div>
    );
  }

  if (isLoading) {
    return <Splash text="Memuat sesi..." />;
  }

  if (errorMsg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0f8ff] px-4">
        <ErrorState
          title="Tidak Dapat Masuk"
          message={errorMsg}
          className="max-w-md"
        />
      </div>
    );
  }

  if (!currentUser) {
    return <Splash text="Mengalihkan ke halaman masuk..." />;
  }

  return (
    <RoleContext.Provider
      value={{ role: currentUser.role, currentUser, signOut }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within a RoleProvider");
  }
  return context;
}
