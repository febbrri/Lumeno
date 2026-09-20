"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import PaymentHistory, { PaymentHistoryItem } from "@/components/ui/PaymentHistory";
import { Copy, Check, Send, Loader2, CheckCircle2, X } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { getTenantInvoices, hasOutstandingInvoice, paymentStatus, formatPaymentDate, markTenantInvoicePaid, type TenantInvoice } from "@/lib/tenant-invoices";
import { recallTenant } from "@/lib/tenant-onboarding";

interface TenantProfile { name: string; }

function toPaymentHistory(invoice: TenantInvoice): PaymentHistoryItem[] {
  const status = paymentStatus(invoice.status);
  if (!status) return [];
  return [{
    id: invoice.id,
    receipt: `#${invoice.invoiceNumber}`,
    plan: "Langganan Lumeno",
    period: `${formatPaymentDate(invoice.issuedAt)} / ${formatPaymentDate(invoice.dueDate)}`,
    amount: Number(invoice.amount),
    status,
  }];
}

export default function PembayaranPage() {
  const tenantId = useSearchParams().get('tenantId');
  if (!tenantId) return <p role="alert">Tenant tidak dipilih. <Link href="/superadmin/dashboard/tenant">Kembali ke Kelola Tenant</Link></p>;
  return <PembayaranContent key={tenantId} tenantId={tenantId} />;
}

function PembayaranContent({ tenantId }: { tenantId: string }) {
  const [copied, setCopied] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tenantProfile, setTenantProfile] = useState<TenantProfile | null>(null);
  const [invoices, setInvoices] = useState<TenantInvoice[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const isVerifying = processingId !== null;
  const [recipientEmail, setRecipientEmail] = useState<string | undefined>();

  const accountNumber = process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER ?? '';
  const bankName = process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME ?? '';
  const accountHolder = process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_HOLDER ?? '';

  const fetchInvoices = useCallback((signal?: AbortSignal) => {
      return Promise.all([
        getTenantInvoices(tenantId, signal),
        fetchApi(`/tenants/${tenantId}/profile`, { signal }),
      ]).then(([invoiceResponse, profileResponse]) => {
      if (signal?.aborted) return;
      setInvoices(invoiceResponse);
      setTenantProfile(profileResponse.data);
      setRecipientEmail(recallTenant(tenantId)?.admin.email);
      setIsLoaded(true);
      setError(null);
    }).catch((requestError: unknown) => {
      if (signal?.aborted) return;
      setIsLoaded(false);
      setError(requestError instanceof Error ? requestError.message : "Gagal memuat data pembayaran");
    }).finally(() => {
      if (!signal?.aborted) setIsLoading(false);
    });
  }, [tenantId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchInvoices(controller.signal);
    return () => controller.abort();
  }, [fetchInvoices]);

  const hasUnpaid = hasOutstandingInvoice(invoices);
  const unpaidInvoices = invoices.filter((invoice) => paymentStatus(invoice.status) === 'unpaid');
  const totalUnpaid = unpaidInvoices.reduce((total, invoice) => total + Number(invoice.amount), 0);
  const excludedInvoices = invoices.filter((invoice) => paymentStatus(invoice.status) === null);
  const payments = useMemo(() => invoices.flatMap(toPaymentHistory), [invoices]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setError('Nomor rekening gagal disalin. Silakan salin secara manual.'); }
  };

  const handleKirimInvoice = async () => {
    if (!tenantId || isSending || isVerifying || !isLoaded || hasUnpaid) return;
    setIsSending(true);
    setFeedback(null);
    setError(null);

    try {
      if (hasOutstandingInvoice(await getTenantInvoices(tenantId))) {
        await fetchInvoices();
        setError('Masih ada invoice belum lunas. Selesaikan invoice tersebut terlebih dahulu.');
        return;
      }
      const response = await fetchApi("/invoices", {
        method: "POST",
        body: JSON.stringify({ tenantId }),
      });
      setFeedback(`Invoice #${response.data.invoiceNumber} berhasil dibuat dengan status UNPAID.`);
      await fetchInvoices();
    } catch (requestError) {
      await fetchInvoices();
      setError(`${requestError instanceof Error ? requestError.message : 'Gagal membuat invoice'}. Periksa daftar invoice sebelum mencoba lagi; invoice mungkin sudah tersimpan meskipun pengiriman email gagal.`);
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkPaid = async (invoiceId: string) => {
    const invoice = invoices.find((item) => item.id === invoiceId);
    if (!invoice || paymentStatus(invoice.status) !== 'unpaid' || isVerifying || isSending || !isLoaded) return;
    setProcessingId(invoiceId);
    setError(null);
    setFeedback(null);
    try {
      await markTenantInvoicePaid(invoice);
      setFeedback(`Tagihan #${invoice.invoiceNumber} berhasil ditandai PAID.`);
      await fetchInvoices();
    } catch (requestError) {
      await fetchInvoices();
      setError(`${requestError instanceof Error ? requestError.message : 'Gagal memverifikasi pembayaran'}. Periksa status tagihan sebelum mencoba lagi.`);
    } finally { setProcessingId(null); }
  };

  return (
    <div className="flex w-full flex-col">
      <SubMenu blocked={isSending || isVerifying} />

      <div className="space-y-8">
        {feedback && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 shadow-2xs text-foreground">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div>
                <h4 className="text-sm font-bold text-foreground">Status Invoice</h4>
                <p className="mt-1 text-xs leading-relaxed text-muted">{feedback}</p>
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

        {error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error} <button type="button" disabled={isSending || isVerifying} onClick={() => void fetchInvoices()} className="underline">Muat ulang</button>
          </p>
        )}

        {isLoading && <p className="text-sm text-muted">Memuat data pembayaran...</p>}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="flex flex-col gap-6">
            <Card title="Informasi Rekening Pembayaran">
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">Bank</span>
                  <span className="font-bold text-foreground">{bankName || 'Belum dikonfigurasi'}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">No Rekening</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">{accountNumber || 'Belum dikonfigurasi'}</span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={!accountNumber}
                      className="text-primary hover:text-primary-hover cursor-pointer p-0.5 inline-flex items-center"
                      title="Salin Nomor Rekening"
                    >
                      {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-3.5 h-3.5 text-primary" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">Atas Nama</span>
                  <span className="font-bold text-foreground">{accountHolder || 'Belum dikonfigurasi'}</span>
                </div>

                <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-muted">
                  Cocokkan pembayaran masuk dengan rekening penerima ini.
                </p>
              </div>
            </Card>
          </div>

          <div className="flex flex-col gap-6">
            <Card title="Ringkasan Tagihan">
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">Tenant</span>
                  <span className="font-bold text-foreground">{tenantProfile?.name ?? "-"}</span>
                </div>

                <div className="space-y-2">
                  <span className="text-sm font-medium text-muted">TOTAL BELUM DIBAYAR</span>
                  <span className="block break-words text-3xl font-extrabold text-primary">
                    {isLoaded ? `Rp ${totalUnpaid.toLocaleString('id-ID')}` : '—'}
                  </span>
                </div>

                <p className="text-xs text-muted">{isLoaded ? `${unpaidInvoices.length} tagihan belum dibayar` : 'Memuat ringkasan...'}</p>
                <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Penerima Tagihan</p>
                  <p className="text-xs text-muted">
                    {recipientEmail ?? 'Admin tenant terdaftar. Alamat email belum tersedia pada halaman ini.'}
                  </p>
                </div>
              </div>
            </Card>
          </div>
          <Card title="Instruksi Verifikasi">
            <ol className="list-decimal space-y-3 pl-4 text-sm text-muted">
              <li>Tagihan baru dimulai dengan status <strong className="text-foreground">UNPAID</strong>.</li>
              <li>Cocokkan bukti transfer, nominal tagihan, dan mutasi rekening tenant.</li>
              <li>Klik <strong className="text-foreground">Mark as Paid</strong> pada baris tagihan yang sudah diterima. Status berubah menjadi <strong className="text-foreground">PAID</strong>.</li>
            </ol>
          </Card>
        </div>

        {excludedInvoices.length > 0 && <p className="text-sm text-muted">{excludedInvoices.length} tagihan dibatalkan atau berstatus lain tidak termasuk daftar pembayaran aktif.</p>}
        <PaymentHistory payments={payments} onMarkPaid={handleMarkPaid} processingId={processingId} disabled={isSending || !isLoaded} loading={isLoading} unavailable={!isLoaded && !isLoading} />
        {hasUnpaid && <p className="text-sm text-muted">Selesaikan tagihan unpaid sebelum membuat tagihan baru.</p>}

        <div className="mt-8 border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/superadmin/dashboard/tenant/detailTenant/plan${tenantId ? `?tenantId=${tenantId}` : ""}`}
            className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
          >
            Kembali
          </Link>

          <button
            type="button"
            onClick={handleKirimInvoice}
            disabled={isSending || isVerifying || !tenantId || !isLoaded || hasUnpaid}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {isSending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Buat Tagihan</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
