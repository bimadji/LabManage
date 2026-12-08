"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import type { Kelompok, UserRole } from "@/types";
import { UserPlus, AlertCircle, CheckCircle2 } from "lucide-react";

interface AddUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

type KelompokOption = Pick<Kelompok, "id" | "nama" | "jenis">;

export function AddUserDialog({
  open,
  onOpenChange,
  onCreated,
}: AddUserDialogProps) {
  const [kelompokList, setKelompokList] = useState<KelompokOption[]>([]);

  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [nim, setNim] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("anggota");
  const [kelompokId, setKelompokId] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  // Bersihkan timer jika komponen unmount
  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  // Ambil daftar kelompok asli dari database setiap dialog dibuka
  useEffect(() => {
    if (!open) return;
    let active = true;

    async function loadKelompok() {
      const { data, error } = await createClient()
        .from("kelompok")
        .select("id, nama, jenis")
        .order("nama");

      if (!active) return;
      if (error) {
        setErrorMsg("Gagal memuat daftar kelompok. Coba buka ulang dialog.");
        return;
      }

      if (data) {
        setKelompokList(data as KelompokOption[]);
        setKelompokId((current) => current || data[0]?.id || "");
      }
    }

    loadKelompok();
    return () => {
      active = false;
    };
  }, [open]);

  const resetForm = () => {
    setNama("");
    setEmail("");
    setNim("");
    setPassword("");
    setRole("anggota");
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      clearCloseTimer();
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!nama.trim()) return setErrorMsg("Nama lengkap wajib diisi.");
    if (!email.trim()) return setErrorMsg("Email wajib diisi.");
    if (!nim.trim()) return setErrorMsg("NIM / NIP wajib diisi.");
    if (password.length < 8) {
      return setErrorMsg("Password minimal 8 karakter.");
    }
    if (!kelompokId) return setErrorMsg("Pilih kelompok terlebih dahulu.");

    setIsLoading(true);
    try {
      const res = await fetch("/api/akun", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: nama.trim(),
          email: email.trim(),
          nim: nim.trim(),
          password,
          role,
          kelompokId,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menambahkan akun.");
        setIsLoading(false);
        return;
      }

      setSuccessMsg(`Akun ${email.trim()} berhasil dibuat!`);
      setIsLoading(false);
      onCreated?.();
      clearCloseTimer();
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        resetForm();
        onOpenChange(false);
      }, 1200);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server. Coba lagi.");
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-2 text-emerald-700">
            <UserPlus className="h-5 w-5" />
            <DialogTitle>Tambah Akun Baru</DialogTitle>
          </div>
          <DialogDescription>
            Buat akun login untuk anggota, advisor, atau admin laboratorium.
          </DialogDescription>
        </DialogHeader>

        {successMsg ? (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-2">
            <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="text-base font-bold text-slate-800">
              {successMsg}
            </h4>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-2 border border-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Nama Lengkap *
              </label>
              <Input
                placeholder="Contoh: Siti Aisyah"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Email *
                </label>
                <Input
                  type="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  NIM / NIP *
                </label>
                <Input
                  placeholder="3121500050"
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Password Awal * (minimal 8 karakter)
              </label>
              <Input
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Peran *
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs shadow-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="anggota">Anggota</option>
                  <option value="advisor">Advisor (Dosen)</option>
                  <option value="admin">Admin Lab</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Kelompok *
                </label>
                <select
                  value={kelompokId}
                  onChange={(e) => setKelompokId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs shadow-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  {kelompokList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama} ({k.jenis === "tim_riset" ? "Tim Riset" : "UKM"})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleOpenChange(false)}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                {isLoading ? "Menyimpan..." : "Simpan Akun"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
