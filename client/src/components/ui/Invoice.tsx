"use client";

import React from "react";
import {
  Receipt,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Mail,
} from "lucide-react";

export type InvoiceStatus = "unpaid" | "paid" | "overdue" | "canceled";

export interface InvoiceData {
  invoiceNumber: string;
  amount: number;
  status: InvoiceStatus;
  issuedAt: string;
  dueDate: string;
  paidAt: string | null;
}

export interface InvoiceProps {
  invoice: InvoiceData;
  recipientEmail?: string;
  className?: string;
}

/**
 * Format nominal amount ke format Rupiah
 */
export function formatCurrency(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

/**
 * Format string tanggal (YYYY-MM-DD atau ISO) ke format tanggal Indonesia (contoh: 6 Sep 2026)
 */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Helper untuk menghitung dueDate (issuedAt + 7 hari)
 */
export function calculateDueDate(issuedAtStr: string): string {
  const date = new Date(issuedAtStr);
  if (isNaN(date.getTime())) return issuedAtStr;
  date.setDate(date.getDate() + 7);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const statusConfig: Record<
  InvoiceStatus,
  {
    label: string;
    description: string;
    badgeStyle: string;
    icon: React.ReactNode;
  }
> = {
  unpaid: {
    label: "UNPAID",
    description: "Menunggu pembayaran dari Admin Tenant",
    badgeStyle: "bg-warning/15 text-warning border-warning/30",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  paid: {
    label: "PAID",
    description: "Pembayaran telah selesai dan diverifikasi",
    badgeStyle: "bg-success/15 text-success border-success/30",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  overdue: {
    label: "OVERDUE",
    description: "Melewati batas tanggal jatuh tempo pembayaran",
    badgeStyle: "bg-danger/15 text-danger border-danger/30",
    icon: <AlertCircle className="w-3.5 h-3.5" />,
  },
  canceled: {
    label: "CANCELED",
    description: "Invoice penagihan telah dibatalkan",
    badgeStyle: "bg-muted/15 text-muted border-muted/30",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

/**
 * Presentation Component: Invoice
 * Menampilkan rincian invoice secara terstruktur dengan badge status dinamis
 * Menggunakan semantic color token dan responsif terhadap tema (Light/Dark).
 */
export default function Invoice({
  invoice,
  recipientEmail,
  className = "",
}: InvoiceProps) {
  const currentStatus = statusConfig[invoice.status] || statusConfig.unpaid;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header Bar Invoice: Nomor Invoice, Recipient, & Badge Status */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Nomor Invoice
              </span>
            </div>
            <p className="text-lg font-bold text-foreground">
              #{invoice.invoiceNumber.replace(/^#/, "")}
            </p>
          </div>
        </div>

        {/* Dynamic Status Badge */}
        <div className="flex flex-col items-end gap-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${currentStatus.badgeStyle}`}
          >
            {currentStatus.icon}
            {currentStatus.label}
          </span>
          <span className="text-[11px] text-muted">
            {currentStatus.description}
          </span>
        </div>
      </div>

      {/* Grid Informasi Invoice: Amount, Issued Date, Due Date, Paid Date */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Tagihan (Amount) */}
        <div className="rounded-xl border border-border bg-background p-4">
          <span className="text-xs font-medium text-muted">Total Tagihan</span>
          <p className="mt-1 text-xl font-extrabold text-foreground">
            {formatCurrency(invoice.amount)}
          </p>
        </div>

        {/* Tanggal Terbit (Issued Date) */}
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Calendar className="h-3.5 w-3.5" />
            <span>Tanggal Terbit</span>
          </div>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {formatDate(invoice.issuedAt)}
          </p>
        </div>

        {/* Jatuh Tempo (Due Date: issuedAt + 7 hari) */}
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Clock className="h-3.5 w-3.5" />
            <span>Jatuh Tempo</span>
          </div>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {formatDate(invoice.dueDate)}
          </p>
          <span className="mt-0.5 block text-[11px] text-muted">
            (+7 hari dari tanggal terbit)
          </span>
        </div>

        {/* Tanggal Pembayaran (Paid Date jika ada) */}
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Tanggal Pembayaran</span>
          </div>
          {invoice.paidAt ? (
            <p className="mt-1 text-sm font-semibold text-success">
              {formatDate(invoice.paidAt)}
            </p>
          ) : (
            <p className="mt-1 text-sm font-medium text-muted italic">
              Belum dibayar
            </p>
          )}
        </div>
      </div>

      {/* Recipient Email Section (Data Admin Tenant) */}
      {recipientEmail && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-hover px-4 py-2.5 text-xs text-muted">
          <Mail className="h-4 w-4 shrink-0 text-primary" />
          <span>Tujuan Pengiriman Email:</span>
          <span className="font-semibold text-foreground">{recipientEmail}</span>
          <span className="rounded bg-primary/10 px-2 py-0.5 font-medium text-primary text-[10px]">
            Admin Tenant Terdaftar
          </span>
        </div>
      )}
    </div>
  );
}
