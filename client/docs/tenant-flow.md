# Alur kelola tenant — perbaikan client

Scope: client saja, memakai kontrak pada `server/api-docs/Lumeno API - Lengkap` dan source backend. Backend tidak diubah.

## Alur yang terhubung

1. Tambah tenant memvalidasi input, upload logo maksimal 2 MB jika ada, lalu POST `/tenants`.
2. `data.tenant.id` mengarahkan pengguna ke detail tenant baru. Tab serta tombol navigasi membawa `tenantId`.
3. Nama/email admin dari respons POST disimpan di `localStorage` agar tersedia saat tab/browser dibuka kembali pada origin dan profil browser yang sama. `sessionStorage` menjadi fallback, dan data sesi versi sebelumnya dimigrasikan saat dibaca. Password tidak disimpan. Nama/logo/deskripsi tetap dibaca dari GET `/tenants/:tenantId/profile`; slug dibaca dari GET `/tenants?search=...` dengan pencocokan ID, termasuk pagination. Ubah Data memakai PATCH `/tenants/:tenantId` untuk nama/deskripsi.
4. Plan membaca subscription tersimpan. Selanjutnya menyimpan perubahan plan sebelum membuka pembayaran. Kegagalan menyimpan mempertahankan halaman dan pilihan. Tab diblokir selama perubahan belum tersimpan. Perubahan plan ditahan ketika ada invoice unpaid/overdue agar nominal invoice lama tidak berbeda dengan pilihan baru.
5. Pembayaran membaca seluruh halaman invoice dan mengurutkan tanggal terbit. Tiga card menampilkan rekening penerima, total unpaid, dan instruksi verifikasi manual. Buat Tagihan memakai POST `/invoices` dengan `{ tenantId }`; invoice baru berstatus unpaid dari backend.
6. Kolom Aksi di Riwayat Pembayaran menyediakan Mark as Paid per invoice unpaid. Operator memeriksa mutasi/bukti transfer lalu PATCH `/invoices/:invoiceId/mark-paid`. Status di-refresh dari server. Invoice paid tidak direset; overdue ditampilkan unpaid; canceled dikecualikan dengan pemberitahuan. Panel faktur dan tautan aktivasi dihapus.
7. Kelola Tenant memiliki badge status akses dan tiga tombol Suspend, Aktif, Edit. Suspend/Aktif hanya PATCH `/tenants/:tenantId/status`; tidak mengubah subscription atau invoice. Edit menuju detail tenant dengan tenantId. Status subscription dikelola eksplisit di tab Plan melalui Aktifkan Langganan atau Batalkan Langganan.
8. Daftar mendukung pagination, pencarian dan filter ACTIVE/SUSPENDED tanpa mengambil subscription per baris. Card berurutan Total Tenant, Tenant Aktif, Tenant Suspended, Total Pengguna. Pengurutan masih dinonaktifkan karena belum ada kontrak API.
9. Tab Plan menunjukkan paket saat ini, status, periode, fitur dan pilihan yang belum tersimpan. Pembatalan memakai konfirmasi lokal dan PATCH subscription status canceled. Tidak ada aksi hapus paket. Konfigurasi master Plans merupakan menu terpisah yang belum dibuat.

## Konfigurasi rekening

Isi nilai rekening yang benar di `client/.env.local`, kemudian restart dev server atau build ulang:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_PAYMENT_BANK_NAME=
NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER=
NEXT_PUBLIC_PAYMENT_ACCOUNT_HOLDER=
```

Ketiga nilai rekening adalah informasi publik yang ditampilkan di browser. Jangan isi dengan kredensial bank. Saat belum diisi, client menampilkan “Belum dikonfigurasi” dan menonaktifkan tombol salin; nomor contoh sebelumnya tidak digunakan.

## Keterbatasan backend yang masih berlaku

- Tenant baru tetap ACTIVE dan subscription tetap active sejak pendaftaran. Client tidak mengubah status menjadi SUSPENDED sesudah create karena dua request terpisah tidak menjamin tenant tidak sempat aktif. Jadi alur tunggu pembayaran lalu aktivasi belum dapat ditegakkan untuk tenant baru.
- GET profile belum menyediakan identitas admin atau slug. Slug dapat dibaca melalui API daftar tenant. Nama/email admin hanya tersedia di respons pendaftaran; cache browser mempertahankan respons ini untuk kunjungan berikutnya tetapi tidak dapat memulihkan tenant lama yang tidak memiliki cache, browser lain, atau data setelah storage dihapus. Cache bukan sumber otoritatif untuk otorisasi atau pembayaran. `/profile` berisi akun yang sedang login, bukan admin tenant yang sedang dilihat; client tidak memakainya untuk mengisi akun admin perdana.
- Tidak ada endpoint penyimpanan bukti transfer. Instruksi verifikasi dan tombol pembayaran belum menggantikan evidence tersimpan atau audit trail.
- Endpoint aktivasi belum memverifikasi pembayaran di server. Tombol status mengikuti kontrol manual superadmin; verifikasi invoice dan perubahan akses adalah aksi terpisah.
- POST invoice belum idempotent dan menyimpan invoice sebelum mengirim email. Client membaca ulang invoice setelah kegagalan dan menghalangi create jika masih ada invoice unpaid/overdue. Duplikasi dari permintaan bersamaan di luar halaman ini masih memerlukan penanganan backend.
- Backend memerlukan subscription active untuk menerbitkan invoice. Mengubah status awal subscription menjadi pending secara sepihak akan memutus kontrak ini.
- Nominal invoice dan aktivasi belum memiliki kontrak pengikatan pembayaran ke revisi plan/periode tertentu. Pemeriksaan client saat ini memakai invoice yang dimiliki tenant, bukan bukti pembayaran untuk revisi plan tertentu.
- Urutan pagination invoice belum dijamin server. Client membaca semua halaman; konsistensi saat data berubah bersamaan memerlukan dukungan server.

## Pemeriksaan

Jalankan dari folder client:

```sh
node --test tests/tenant-flow.test.mjs
npm run build
```

Tes mencakup invoice terbaru pada halaman berikutnya, deteksi tagihan tertunggak sebelum penerbitan tagihan baru, kegagalan membaca halaman berikutnya, identitas setelah reload/buka tab baru, migrasi sesi lama, isolasi tenant, pencarian slug lintas halaman, serta storage tidak tersedia tanpa menyimpan password.

Untuk cek manual dengan data uji: tambah tenant → refresh detail → ubah nama/deskripsi → pilih plan → simpan → Pembayaran → Buat Tagihan (unpaid) → periksa transfer → Mark as Paid → reload dan periksa paid. Uji Suspend/Aktif dari Kelola Tenant, serta cancel/reactivate subscription dari tab Plan. Pembuatan/penandaan invoice pada backend nyata dapat mengirim email.

Audit menyeluruh dan keterbatasan tersisa tercatat pada `client-audit-2026-09-18.md`.
