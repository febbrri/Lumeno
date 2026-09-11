"use client";

import React, { useState } from "react";
import Link from "next/link";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import Invoice, {
  InvoiceData,
  InvoiceStatus,
  calculateDueDate,
} from "@/components/ui/Invoice";
import PaymentHistory, {
  PaymentHistoryItem,
} from "@/components/ui/PaymentHistory";
import {
  Copy,
  Check,
  Send,
  Loader2,
  Info,
  CheckCircle2,
  X,
  Mail,
  User,
  Sparkles,
} from "lucide-react";

/**
 * Interface data Admin Tenant yang terdaftar.
 * Frontend memperlakukan email penerima sebagai data dinamis dari data Admin Tenant
 * sehingga siap diintegrasikan langsung ketika Backend API tersedia.
 */
interface AdminTenantData {
  name: string;
  email: string;
  role: string;
  institution: string;
}

// Dummy data Admin Tenant terdaftar (sesuai data pada halaman Detail Tenant)
const dummyAdminTenant: AdminTenantData = {
  name: "Shaka",
  email: "admin@smklumeno.sch.id",
  role: "Admin Tenant",
  institution: "Neo One Academy",
};

// Data dummy riwayat pembayaran (menggunakan tipe numeric amount dan status resmi)
const initialPayments: PaymentHistoryItem[] = [
  {
    id: "inv-prev-1",
    receipt: "#INV-202608-001",
    plan: "Pro (Bulanan)",
    period: "24 Ags 2026 - 24 Sep 2026",
    amount: 555000,
    status: "paid",
  },
];

export default function PembayaranPage() {
  const [copied, setCopied] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "info";
    title: string;
    message: string;
  } | null>(null);

  // Data Admin Tenant penerima invoice
  const [adminTenant] = useState<AdminTenantData>(dummyAdminTenant);

  // Riwayat pembayaran
  const [payments, setPayments] = useState<PaymentHistoryItem[]>(initialPayments);

  // Invoice aktif saat ini (dummy initial invoice dengan status "unpaid")
  const [currentInvoice, setCurrentInvoice] = useState<InvoiceData>({
    invoiceNumber: "INV-202609-001",
    amount: 555000,
    status: "unpaid",
    issuedAt: "2026-09-06",
    dueDate: "2026-09-13", // issuedAt + 7 hari
    paidAt: null,
  });

  const accountNumber = "1234567890";

  const handleCopy = () => {
    navigator.clipboard.writeText(accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  /**
   * Action Tunggal: "Kirim Invoice"
   * Secara konsep merepresentasikan:
   * 1. Create invoice di sistem (status: "unpaid", dueDate: issuedAt + 7 hari, paidAt: null)
   * 2. Send invoice email otomatis ke Admin Tenant yang terdaftar
   *
   * CATATAN: Untuk saat ini hanya simulasi UI (belum terhubung ke BE / email service).
   */
  const handleKirimInvoice = () => {
    setIsSending(true);
    setFeedback(null);

    // Simulasi responsivitas action tanpa request ke backend
    setTimeout(() => {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, "0");
      const day = String(today.getDate()).padStart(2, "0");
      const issuedAtStr = `${year}-${month}-${day}`; // e.g. "2026-09-06"
      const dueDateStr = calculateDueDate(issuedAtStr); // e.g. "2026-09-13" (+7 hari)

      const generatedNumber = `INV-${year}${month}-${String(
        payments.length + 1
      ).padStart(3, "0")}`;

      const newInvoice: InvoiceData = {
        invoiceNumber: generatedNumber,
        amount: 555000,
        status: "unpaid",
        issuedAt: issuedAtStr,
        dueDate: dueDateStr,
        paidAt: null,
      };

      // Perbarui invoice aktif
      setCurrentInvoice(newInvoice);

      // Tambahkan ke riwayat pembayaran
      const newHistoryItem: PaymentHistoryItem = {
        id: `inv-${Date.now()}`,
        receipt: `#${generatedNumber}`,
        plan: "Pro (Bulanan)",
        period: "24 Sep 2026 - 24 Okt 2026",
        amount: 555000,
        status: "unpaid",
      };

      setPayments((prev) => [newHistoryItem, ...prev]);
      setIsSending(false);

      setFeedback({
        type: "success",
        title: "Invoice Berhasil Dibuat & Dikirim (Simulasi)",
        message: `Invoice #${generatedNumber} telah dibuat dengan batas jatuh tempo 7 hari (${dueDateStr}) dan disiapkan untuk dikirim ke ${adminTenant.email}. (Mode Prototype: menunggu integrasi Backend).`,
      });
    }, 600);
  };

  /**
   * Kontrol status khusus untuk keperluan prototype / verifikasi tampilan UI:
   * Memungkinkan reviewer melihat rendering visual status unpaid, paid, overdue, dan canceled.
   */
  const handleSimulateStatusChange = (status: InvoiceStatus) => {
    setCurrentInvoice((prev) => ({
      ...prev,
      status,
      paidAt: status === "paid" ? "2026-09-07" : null,
    }));
  };

  return (
    <div className="flex w-full flex-col">
      {}
      <SubMenu />

      <div className="space-y-8">
        {/* Banner Feedback Simulasi Kirim Invoice */}
        {feedback && (
          <div
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 shadow-2xs transition-all ${
              feedback.type === "success"
                ? "border-success/30 bg-success/10 text-foreground"
                : "border-primary/30 bg-primary/10 text-foreground"
            }`}
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div>
                <h4 className="text-sm font-bold text-foreground">
                  {feedback.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {feedback.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 text-muted hover:text-foreground cursor-pointer transition-colors"
              title="Tutup pemberitahuan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Desktop 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {}
            <Card title="Informasi Rekening Pembayaran">
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Bank</span>
                  <span className="font-bold text-foreground">BCA</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">No Rekening</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">
                      {accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="text-primary hover:text-primary-hover cursor-pointer p-0.5 inline-flex items-center"
                      title="Salin Nomor Rekening"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-primary" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Atas Nama</span>
                  <span className="font-bold text-foreground">
                    PT Lumeno Indonesia
                  </span>
                </div>
              </div>
            </Card>

            {/* Card 2: Instruksi Pembayaran & Penagihan Baru */}
            <Card title="Instruksi Pengiriman Invoice">
              <div className="space-y-3 text-sm text-muted leading-relaxed">
                <p>
                  1. Periksa rincian paket subscription dan nomor rekening tujuan pembayaran.
                </p>
                <p>
                  2. Klik tombol <strong>&quot;Kirim Invoice&quot;</strong> di bawah untuk membuat invoice resmi sekaligus mengirimkannya secara otomatis ke email Admin Tenant.
                </p>
                <p>
                  3. Invoice diterbitkan dengan tenggat waktu jatuh tempo <strong>7 hari</strong> (due date: issuedAt + 7 hari).
                </p>
                <p>
                  4. Admin Tenant menerima invoice di email terdaftar dan melakukan pembayaran via transfer bank.
                </p>
                <p>
                  5. Status invoice akan diperbarui secara otomatis (<code>UNPAID</code> &rarr; <code>PAID</code> / <code>OVERDUE</code> / <code>CANCELED</code>).
                </p>
              </div>
            </Card>
          </div>

          {/* Kolom Kanan: Ringkasan Tagihan & Informasi Penerima */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <Card title="Ringkasan Tagihan">
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Plan</span>
                  <span className="font-bold text-foreground">Pro (Bulanan)</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Nominal</span>
                  <span className="text-foreground">Rp 500.000</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Pajak (11%)</span>
                  <span className="text-foreground">Rp 55.000</span>
                </div>

                <div className="my-4 border-t border-dashed border-border" />

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-muted">TOTAL TAGIHAN</span>
                  <span className="text-3xl font-extrabold text-primary">
                    Rp 555.000
                  </span>
                </div>

                {/* Target Penerima Email Admin Tenant */}
                <div className="mt-4 rounded-xl border border-border bg-background p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <User className="h-3.5 w-3.5 text-primary" />
                    <span>Penerima Tagihan:</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Admin Tenant:</span>
                      <span className="font-medium text-foreground">{adminTenant.name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Lembaga:</span>
                      <span className="font-medium text-foreground">{adminTenant.institution}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Email Terdaftar:</span>
                      <span className="font-semibold text-primary">{adminTenant.email}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-surface-hover p-3 text-center text-xs text-muted">
                  Jatuh tempo pembayaran otomatis dihitung 7 hari setelah invoice dikirim.
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Section: Reusable Invoice Component */}
        <Card title="Faktur / Invoice Pembayaran">
          <div className="space-y-5">
            {/* Reusable Presentation Component */}
            <Invoice
              invoice={currentInvoice}
              recipientEmail={adminTenant.email}
            />

            {/* Kontrol Uji Coba Status (Khusus Prototype) */}
            <div className="border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-1.5 text-muted">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Uji Coba Tampilan Status (Mode Prototype):</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(["unpaid", "paid", "overdue", "canceled"] as InvoiceStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleSimulateStatusChange(st)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium uppercase transition-colors cursor-pointer ${
                          currentInvoice.status === st
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-surface text-muted hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Section: Riwayat Pembayaran (Reusable Component) */}
        <PaymentHistory payments={payments} />

        {/* Footer Halaman Pembayaran: Navigasi & Action Tunggal "Kirim Invoice" */}
        <div className="mt-8 border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/superadmin/dashboard/tenant/detailTenant/plan"
            className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
          >
            Kembali
          </Link>

          {/* SATU TOMBOL: Kirim Invoice (Create Invoice + Send Email otomatis) */}
          <button
            type="button"
            onClick={handleKirimInvoice}
            disabled={isSending}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {isSending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memproses &amp; Mengirim...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Kirim Invoice</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}


