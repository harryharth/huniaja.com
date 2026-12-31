import { createContext, useContext } from "react";

/* Pilar 3 · izin peran anggota tim perusahaan developer, untuk menyembunyikan tombol yang tidak boleh dipakai perannya.
   Nilainya daftar izin anggota (dari /devco/me). Tanpa penyedia, atau untuk Company Owner/akun biasa, nilainya null
   sehingga semua tombol tampil seperti biasa. Server tetap memeriksa izin yang sama. */
export const DevAccess = createContext(null);

export function useDevCan() {
  const perms = useContext(DevAccess);
  return (perm) => !perms || perms.includes(perm);
}
