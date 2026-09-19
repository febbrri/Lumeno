# Audit client Lumeno per 18 September 2026

Client belum memenuhi keseluruhan MVP pada dokumen perancangan. Implementasi terhubung paling jauh berada di login dan operasional Super Admin untuk tenant, subscription, dan pembayaran. Dashboard Tenant Admin masih placeholder; modul pembelajaran belum tersedia di client.

Audit dilakukan setelah revisi yang diminta pengguna. Metode: inventaris seluruh route dan source client, penelusuran komponen/auth/API yang dipakai, pembandingan delapan sumber pada `docs/LUMENO_PROJECT_GUIDE.md`, pembacaan kontrak backend terkait, build, tes logika dan browser dengan API tiruan. Ini bukan pengujian keamanan backend menyeluruh atau bukti zero-leak produksi. Tidak ada perubahan database atau pengiriman email selama tes browser.

## Perubahan yang diselesaikan

- Kelola Tenant: status akses menjadi badge ACTIVE/SUSPENDED. Kolom Aksi menyediakan Suspend, Aktif, Edit. Aksi sesuai status saat ini dinonaktifkan. Edit membawa tenantId ke detail tenant. Tidak ada lagi request subscription per baris hanya untuk menentukan status tenant.
- Aksi status hanya mengubah akses tenant. Subscription trial/canceled tidak diam-diam diaktifkan oleh tombol Aktif. Aktivasi subscription tersedia secara eksplisit di tab Plan.
- Statistik: Total Tenant → Tenant Aktif → Tenant Suspended → Total Pengguna. Jumlah pengguna berasal dari statistik global API, bukan jumlah admin tenant. Kegagalan statistik ditampilkan sebagai tidak tersedia, bukan angka nol palsu.
- Pembayaran: panel Faktur / Invoice Pembayaran dan tautan Kembali ke Kelola Tenant untuk aktivasi dihapus. Riwayat memiliki kolom Aksi dan tombol Mark as Paid pada setiap invoice unpaid.
- Status pembayaran UI hanya UNPAID/PAID. Invoice lama yang paid tidak direset. Backend memang membuat invoice baru dengan default unpaid. Overdue ditampilkan unpaid; canceled/status lain dikecualikan dari daftar pembayaran aktif dengan pemberitahuan jumlahnya, tanpa mengubah data asal.
- Tiga card pembayaran: rekening penerima, total tagihan belum dibayar, instruksi verifikasi manual. Dokumen tidak menentukan jumlah card; susunan ini merupakan keputusan desain untuk memenuhi permintaan pengguna dan konteks Super Admin. Rekening tidak diisi dengan data contoh.
- Tanggal invoice diformat dalam bahasa Indonesia. Kolom tanggal diberi label Terbit / Jatuh Tempo karena API tidak menyediakan periode layanan invoice; tanggal tersebut tidak diklaim sebagai periode subscription.
- Plan & Subscription: paket tersimpan, status, periode, pilihan paket, fitur, simpan perubahan, aktivasi subscription dan pembatalan dengan konfirmasi lokal. Tombol ellipsis tanpa fungsi diganti Pilih Paket. Pilihan belum disimpan tidak lagi disebut Active Plan. Fitur boolean false ditampilkan Tidak termasuk.
- Responsivitas halaman terkait diperbaiki melalui sidebar ringkas di layar kecil, topbar lebih ringkas, tab yang dapat digeser, dan padding konten adaptif.

Menu master Plans berbeda dari tab Plan & Subscription tenant dalam Superadmin Interfaces #1. Revisi ini menangani tab tenant yang ditunjuk pengguna. Tidak dibuat nama/harga paket Basic/Premium/Custom/Trial palsu; daftar mengikuti server. Plan dengan nama sama tetapi ID berbeda tetap dipertahankan, karena menghapus atau menggabungkannya akan mengubah data bisnis.

## Temuan prioritas

### P1 — Dashboard Tenant Admin belum memenuhi milestone pertama

Source: `src/app/(tenant)/[tenantSlug]/dashboard/page.tsx`.

Halaman hanya menampilkan nama/email/role user dan logout. Tidak mengambil profil lembaga untuk logo/nama dinamis, tidak memiliki dashboard operasional, metrik siswa/kelas, atau recent activities. Branding tenant sudah muncul di detail Super Admin tetapi bukan pada dashboard pengguna lembaga yang diminta PRD Milestone 1.

Tindak lanjut: hubungkan profil tenant dari identitas autentikasi, sediakan layout dan dashboard tenant, lalu uji dua tenant berbeda.

### P1 — Mark as Paid belum memperpanjang subscription

Source integrasi: `src/lib/tenant-invoices.ts`; kontrak backend: `server/src/application/use-cases/MarkInvoiceAsPaidUseCase.ts` dan `server/src/infrastructure/repositories/InvoiceRepository.ts`.

Endpoint mengubah status/paidAt dan mengirim email. Tidak memperbarui tanggal akhir subscription atau status langganan seperti Superadmin Interfaces #2. Client sekarang berhasil memanggil aksi yang tersedia, tetapi tidak mengklaim perpanjangan sudah terjadi. Backend juga belum membatasi mark-paid hanya pada unpaid/overdue selain menolak paid, dan pengecekan paid lalu update belum atomik untuk request bersamaan.

Tindak lanjut backend: transaksi/idempotensi pembayaran dan renewal, larangan pembayaran canceled, aturan kalender bulanan/tahunan, serta retry email yang tidak mengulang transaksi. Penetapan durasi tahunan masih perlu menyelaraskan konflik sumber.

### P1 — Guard client bukan bukti otorisasi

Source: `src/middleware.ts`, `src/lib/auth.ts`, `src/features/auth/components/FormLogin.tsx`.

Middleware hanya mengecek keberadaan token dan role/slug pada cookie user yang dapat ditulis browser, tanpa memverifikasi signature token. Ketika token ada tetapi cookie user tidak ada, pemeriksaan role dan tenant dilewati sehingga shell halaman terlindungi bisa dirender. Hal ini bukan bukti API bocor: backend terkait mempunyai pemeriksaan JWT/role/tenant sendiri. Namun guard navigasi belum tegas dan tidak dapat membuktikan target isolasi data.

Role teacher/student juga menuju dashboard tenant umum; Curriculum tidak ada dalam tipe UserRole. Perlu sesi tervalidasi, penanganan cookie tidak lengkap, dan routing/guard role yang sesuai. Pengujian lintas tenant pada API tetap diperlukan. Token aktif setelah tenant disuspend perlu diuji di backend, karena middleware autentikasi yang ditelusuri membaca JWT tanpa memuat ulang status tenant.

### P2 — Dashboard Super Admin menampilkan aktivitas contoh sebagai aktivitas nyata

Source: `src/app/(superadmin)/superadmin/dashboard/page.tsx`.

Tiga aktivitas dan waktu relatif di-hardcode. Tombol Lihat Semua menuju `#`. Metrik suspended belum ditampilkan pada dashboard utama, meskipun sudah ada di Kelola Tenant. Pendapatan diberi label Total Pendapatan (MRR), padahal estimasi pendapatan berulang berbeda dari pembayaran yang diterima.

Tindak lanjut: log nyata dengan filter tenant/role/status sesuai Execution Plan, empty state bila belum ada data, dan label estimasi MRR yang tepat.

### P2 — Sidebar menawarkan halaman yang belum ada

Source: `src/components/layouts/superadmin/Sidebar.tsx`.

Link Admin Tenant dan Settings tidak mempunyai route implementasi. Tombol notifikasi pada TopBar belum mempunyai handler; titik merah bukan indikator notifikasi dari server. Menu Plans, Feature Flags, Invoices global, dan Log Activity belum tersedia.

### P2 — Registrasi belum memiliki validasi slug real-time

Source: `src/components/ui/AddTenantDrawer.tsx`.

Form memiliki validasi format, akun admin, upload logo 2MB, pemilihan plan, dan POST tenant. Belum memanggil CheckTenantSlug saat mengetik. Label Slug / Subdomain serta akhiran .lumeno.com menyiratkan subdomain, sementara navigasi sebenarnya memakai path. Ini tidak selaras dengan pengecualian custom domain/subdomain pada Phase 1. Penyediaan plan saat create merupakan implementasi tambahan yang sudah ada, bukan perubahan pada audit ini.

### P2 — Identitas admin dan kuota detail tenant belum lengkap

Source: `src/app/(superadmin)/superadmin/dashboard/tenant/detailTenant/page.tsx`, `src/lib/tenant-onboarding.ts`.

Nama/email admin mengandalkan cache hasil registrasi pada browser yang sama. Tenant lama, perangkat lain, atau cache yang dihapus tidak mendapatkan identitas admin. Data bisa usang setelah admin berubah. Kuota terpakai/limit dan Custom Overrides belum tersedia pada UI. Edit profil baru mencakup nama/deskripsi, belum penggantian logo dari detail.

### P2 — Proteksi alur pembayaran masih sebagian di client

Source: halaman pembayaran dan plan, `src/lib/tenant-invoices.ts`.

Client membaca seluruh invoice sebelum membuat invoice baru atau mengganti plan dan menahan perubahan jika ada unpaid/overdue. Ini tidak mencegah duplikasi atau race antartab/operator. POST invoice dan mark-paid dapat sudah tersimpan saat pengiriman email gagal; client memuat ulang untuk menampilkan keadaan server. Belum ada bukti transfer tersimpan, identitas verifikator, atau audit trail approval. Rekening pembayaran memerlukan konfigurasi environment. Backend mensyaratkan subscription active untuk membuat invoice; aktifkan secara eksplisit dari tab Plan untuk subscription trial/canceled.

### P2 — Layar kecil, aksesibilitas, dan kualitas umum masih perlu audit lanjutan

Layout halaman yang direvisi diuji pada desktop dan layar kecil serta diperbaiki. Bagian lain masih memiliki label input tanpa hubungan htmlFor/id, drawer tanpa focus trap/dialog semantics, warna muted yang perlu uji kontras, serta placeholder interaksi. Theme store tersedia tetapi layout Super Admin memakai state lokal, sehingga preferensi tema belum konsisten setelah reload. Metadata root masih Create Next App dan html lang=en.

## Cakupan 27 layar Execution Plan

Status berikut adalah hasil audit source, bukan status To Do dalam workbook dan bukan persentase penyelesaian.

| Baris Sheet1 | Layar | Hasil audit setelah revisi |
| --- | --- | --- |
| 3 | Main Dashboard | Sebagian: statistik API ada; suspended belum ditampilkan; aktivitas masih contoh. |
| 4 | Log Activity | Belum tersedia sebagai log nyata/filter. |
| 5 | Master Tenants | Tersedia: daftar, pencarian, pagination, filter, create, suspend/aktif, edit menuju detail. Sorting masih disabled. |
| 6 | Detail Tenant | Sebagian: profil/slug/edit ada; admin berbasis cache; kuota belum ada. |
| 7 | Plan & Subscription | Tersedia untuk baca/ganti paket, status/periode, aktivasi dan cancel; renewal pembayaran belum di backend. |
| 8 | Custom Overrides | Belum ada UI, walaupun endpoint backend tersedia. |
| 9 | Master Plans | Belum ada halaman master/create plan. Tabel pemilihan paket per tenant bukan pengganti master. |
| 10 | Plan Configuration | Belum ada edit harga/cycle/deskripsi atau Inactive/Archive; kontrak backend edit/archive juga belum tersedia. Tidak ada Delete plan di UI. |
| 11 | Master Feature Flags | Belum ada UI master fitur. |
| 12 | Plan-Feature Mapping | Belum ada matriks edit; fitur terpilih hanya ditampilkan read-only pada tab tenant. |
| 13 | Master Invoices | Ada riwayat per tenant; daftar global lintas tenant belum ada. |
| 14 | Manual Payment Approval | Aksi per baris sudah tersambung; renewal, bukti transfer dan audit trail belum lengkap. |
| 15 | Security & Profile | Belum ada halaman penggantian nama/password Super Admin. |
| 16 | Tenant Summary Metrics | Placeholder; belum branding tenant atau metrik operasional. |
| 17 | User Directory | Belum ada. |
| 18 | Invite / Create New User | Belum ada untuk pengguna tenant; registrasi admin pertama adalah alur berbeda. |
| 19 | User Profile | Belum ada. |
| 20 | Course Directory | Belum ada. Konflik hak edit Tenant Admin/Curriculum masih terbuka. |
| 21 | Course Overview | Belum ada. |
| 22 | Active & Past Classes | Belum ada. |
| 23 | Create New Class | Belum ada. |
| 24 | Class Workspace | Belum ada. |
| 25 | Master Enrollment Data | Belum ada. |
| 26 | New Enrollment | Belum ada. |
| 27 | Enrollment Record | Belum ada. |
| 28 | Tenant Identity & Profile | Belum ada untuk Tenant Admin; detail profil Super Admin adalah layar berbeda. |
| 29 | Tenant Billing & Quota Usage | Belum ada untuk Tenant Admin. |

## Cakupan Master PRD di luar spreadsheet

- Login universal terhubung ke `/auth/login` dan mengarahkan super_admin ke dashboard Super Admin, role tenant berdasarkan slug.
- Routing saat ini `/:tenantSlug/dashboard`; contoh Master `/academy/:slug` dan checkout publik belum tersedia.
- Materi Course/Module/Lesson dari Strapi, rich text/media/iframe, checkout siswa, upload bukti 5MB, auto enrollment, dan submission URL belum mempunyai UI client.
- Notifikasi Telegram adalah kebutuhan backend; tidak dapat dinyatakan selesai dari audit client.
- Tidak ditemukan UI code executor, auto-grading, payment gateway atau cart lintas tenant. Ketiadaan tersebut sesuai out-of-scope Phase 1.
- Waktu akses <1 menit, uptime 24/7 dan zero-leak tidak bisa dinyatakan lulus dari build atau tes UI tiruan.

## Verifikasi

- `npx tsc --noEmit`: lulus pada revisi inti.
- `node --test tests/tenant-flow.test.mjs`: 17 tes lulus, termasuk isolasi perubahan status tenant, pembayaran terpilih, penolakan paid/canceled, pemetaan overdue, pagination invoice dan cache identitas.
- `npm run build`: lulus. Next.js memberi peringatan multiple lockfiles/root serta konvensi middleware yang deprecated.
- Tes browser memakai build produksi pada port 3101 dan seluruh request API diintersep dengan data tiruan. Tidak memakai akun/database nyata. Sepuluh alur lulus: suspend/aktif tidak menyentuh subscription, navigasi Edit, tiga card pembayaran, penghapusan panel, error pembayaran, paid setelah reload, simpan paket, cancel/reactivate, invoice baru unpaid, dan load error tanpa aksi pembayaran.
- Review visual desktop dilakukan untuk tenant, pembayaran, dan plan. Pemeriksaan layar kecil awal menemukan sidebar terlalu lebar; layout kemudian diperbaiki dan diuji ulang.
- ESLint pada seluruh file yang diubah dalam revisi ini: lulus.
- `npm run lint` seluruh client masih menemukan dua error lama: setState sinkron di effect dashboard tenant, dan explicit any pada FormLogin. Satu warning img di detail tenant. Temuan di luar revisi ini dicatat, tidak dinyatakan lint bersih.

## Urutan tindak lanjut yang disarankan

1. Tegaskan otorisasi/sesi dan uji isolasi dua tenant; selesaikan branding dashboard tenant serta validasi slug.
2. Lengkapi transaksi approval dan renewal di backend, identitas admin dari server, serta kontrak edit/archive plan.
3. Selesaikan master Plans, Feature Flags/mapping, Overrides, log nyata, billing global, dan security/profile Super Admin.
4. Implementasikan 14 layar Tenant Admin dengan keputusan eksplisit tentang Curriculum dan hak edit course.
5. Kerjakan alur siswa pada Master PRD setelah keputusan scope milestone onboarding vs MVP keseluruhan disepakati.
