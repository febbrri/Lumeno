export interface DashboardStats {
  totalTenants: number;
  activeTenants: number;
  suspendedTenants: number;
  totalUsers: number;
  // Estimasi MRR dari langganan yang statusnya 'active' saat ini (snapshot,
  // bukan histori/tren). Harga plan 'yearly' dinormalisasi ke per-bulan
  // (price / 12) supaya bisa dijumlah bareng plan 'monthly'.
  mrr: number;
}
