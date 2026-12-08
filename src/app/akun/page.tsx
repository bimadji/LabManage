import { AkunView } from "./akun-view";

// Isi halaman ini baru tampil setelah sesi login dibaca di browser
// (RoleProvider), sehingga tidak bisa divalidasi sebagai navigasi instan.
export const instant = false;

export default function AkunPage() {
  return <AkunView />;
}
