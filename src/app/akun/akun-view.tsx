"use client";

import React, { useEffect, useState } from "react";
import { UserPlus, Users, Loader2 } from "lucide-react";
import { useRole } from "@/contexts/role-context";
import { createClient } from "@/lib/supabase/client";
import { BRANDING } from "@/lib/branding";
import { Banner } from "@/components/common/banner";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AddUserDialog } from "@/components/overlays/add-user-dialog";
import type { UserRole } from "@/types";

interface AkunRow {
  id: string;
  nama: string;
  email: string;
  nim: string;
  role: UserRole;
  kelompok: { nama: string } | { nama: string }[] | null;
}

const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  anggota: "Anggota",
  advisor: "Advisor",
};

function namaKelompok(k: AkunRow["kelompok"]) {
  if (!k) return "-";
  return Array.isArray(k) ? k[0]?.nama ?? "-" : k.nama;
}

export function AkunView() {
  const { role } = useRole();
  const [akun, setAkun] = useState<AkunRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);

  // Naikkan angka ini untuk memuat ulang daftar akun
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (role !== "admin") return;
    let active = true;

    async function loadAkun() {
      const { data, error } = await createClient()
        .from("profiles")
        .select("id, nama, email, nim, role, kelompok (nama)")
        .order("nama");
      if (!active) return;
      if (error) {
        setLoadError("Gagal memuat daftar akun. Coba muat ulang halaman.");
      } else {
        setLoadError("");
        setAkun((data as AkunRow[] | null) ?? []);
      }
      setIsLoading(false);
    }

    loadAkun();
    return () => {
      active = false;
    };
  }, [role, refreshKey]);

  // Proteksi tampilan: hanya admin
  if (role !== "admin") {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState
          title="Akses Terbatas: Khusus Admin"
          message="Halaman Kelola Akun hanya dapat diakses oleh Kepala Laboratorium (Admin)."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Banner
        title={BRANDING.titles.accounts}
        description="Tambahkan akun login untuk anggota Tim Riset, UKM, advisor, atau admin laboratorium."
        badgeText="Khusus Admin Lab"
        action={
          <Button
            onClick={() => setShowAddDialog(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs gap-1.5"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Akun</span>
          </Button>
        }
        icon={<Users className="h-28 w-28" />}
      />

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          <span>Memuat daftar akun...</span>
        </div>
      ) : loadError ? (
        <ErrorState
          title="Gagal Memuat Akun"
          message={loadError}
          onRetry={() => {
            setIsLoading(true);
            setLoadError("");
            setRefreshKey((n) => n + 1);
          }}
        />
      ) : akun.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum Ada Akun"
          description="Klik Tambah Akun untuk membuat akun pertama."
        />
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-bold">Nama</th>
                  <th className="px-4 py-3 font-bold">Email</th>
                  <th className="px-4 py-3 font-bold">NIM / NIP</th>
                  <th className="px-4 py-3 font-bold">Peran</th>
                  <th className="px-4 py-3 font-bold">Kelompok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {akun.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {a.nama}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.email}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {a.nim}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        {ROLE_LABEL[a.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {namaKelompok(a.kelompok)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <AddUserDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onCreated={() => setRefreshKey((n) => n + 1)}
      />
    </div>
  );
}
