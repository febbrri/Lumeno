# Lumeno Client

Jalankan dari folder `client`:

```sh
npm install
npm run dev
```

Frontend: http://localhost:3000. Backend harus sudah berjalan terpisah.
Isi `.env.local` sesuai alamat backend:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000/api
```

Restart frontend setelah mengubah environment variable.

## Detail tenant

Route yang digunakan:

- `/superadmin/dashboard/tenant/detailTenant?tenantId=<UUID>`
- `/superadmin/dashboard/tenant/detailTenant/plan?tenantId=<UUID>`
- `/superadmin/dashboard/tenant/detailTenant/pembayaran?tenantId=<UUID>`

Ketiganya memerlukan sesi login. Profil mengambil data dari
`GET /api/tenants/:tenantId/profile`. Error API ditampilkan di dalam halaman;
halaman Next.js `404` perlu diperiksa sebagai masalah routing frontend.

## Pemulihan route development

Jika file route tersedia tetapi halaman tetap `404`, hentikan `npm run dev`
terlebih dahulu. Dari folder `client`, simpan cache lama dengan PowerShell:

```powershell
Rename-Item -LiteralPath .next -NewName ('.next-audit-' + (Get-Date -Format 'yyyyMMddHHmmss'))
npm run dev
```

Jangan memindahkan cache ketika frontend masih berjalan. Folder cadangan
diabaikan Git dan dapat dihapus manual setelah tidak diperlukan.
`next.config.ts` menetapkan root Turbopack ke folder client dan menonaktifkan
cache filesystem development agar sesi berikutnya tidak memulihkan artefak
route lama. Kompilasi awal dapat lebih lambat; cache production tidak diubah.

## Batas integrasi backend

API profil saat ini hanya mengembalikan nama, logo, dan deskripsi. Slug dicari
melalui API daftar tenant. Nama dan email admin berasal dari hasil pendaftaran
yang tersimpan di browser, sehingga dapat kosong pada sesi Incognito baru.
Backend perlu menyediakan detail berdasarkan ID yang mencakup slug dan
identitas admin dengan otorisasi yang sesuai; jangan kirim password atau hash
password. Perubahan backend tidak termasuk perbaikan client ini.

## Validasi

```sh
npx tsc --noEmit
npm run build
```
