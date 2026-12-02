"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Cpu, Loader2, LogIn } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { BRANDING } from "@/lib/branding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!email.trim() || !password) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }

    setIsLoading(true);

    let supabase: SupabaseClient;
    try {
      supabase = createClient();
    } catch {
      setErrorMsg(
        "Supabase belum dikonfigurasi. Isi .env.local lalu restart server."
      );
      setIsLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMsg(
        error.message === "Invalid login credentials"
          ? "Email atau password salah."
          : error.message
      );
      setIsLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f0f8ff] px-4">
      <Card className="w-full max-w-sm border-slate-200 shadow-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto h-11 w-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Cpu className="h-6 w-6" />
          </div>
          <CardTitle className="text-lg font-bold text-slate-800">
            Masuk ke {BRANDING.appName}
          </CardTitle>
          <p className="text-xs text-slate-500">{BRANDING.scopeName}</p>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-xs font-semibold text-slate-700"
              >
                Email
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nama@labmanage.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {isLoading ? "Memproses..." : "Masuk"}
            </Button>
          </form>

          <p className="mt-4 text-center text-[11px] text-slate-400">
            Akun dibuat oleh admin laboratorium.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
