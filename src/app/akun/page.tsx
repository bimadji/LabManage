import { AkunView } from "./akun-view";

// isi halaman baru tampil setelah sesi login dibaca 
// (RoleProvider), sehingga tidak bisa divalidasi sebagai navigasi instan.
export const instant = false;

export default function AkunPage() {
  return <AkunView />;
}
