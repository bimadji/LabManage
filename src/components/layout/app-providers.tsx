"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RoleProvider } from "@/contexts/role-context";
import { DataProvider } from "@/contexts/data-context";
import { AttendanceProvider } from "@/contexts/attendance-context";
import { OverlayProvider } from "@/contexts/overlay-context";
import { AppShell } from "@/components/layout/app-shell";
import { OverlayContainer } from "@/components/overlays/overlay-container";

/**
 * Halaman /login dirender tanpa provider maupun AppShell, sehingga tidak
 * membutuhkan sesi. Rute lain baru memasang seluruh provider aplikasi.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <RoleProvider>
      <DataProvider>
        <AttendanceProvider>
          <OverlayProvider>
            <AppShell>{children}</AppShell>
            <OverlayContainer />
          </OverlayProvider>
        </AttendanceProvider>
      </DataProvider>
    </RoleProvider>
  );
}
