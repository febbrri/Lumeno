"use client";

import React from "react";
import StatusBadge from "@/components/ui/StatusBadge";

export interface PaymentHistoryItem {
  id: string;
  receipt: string;
  plan: string;
  period: string;
  amount: number | string;
  status: 'unpaid' | 'paid';
}

export interface PaymentHistoryProps {
  payments: PaymentHistoryItem[];
  onMarkPaid: (id: string) => void;
  processingId?: string | null;
  disabled?: boolean;
  loading?: boolean;
  unavailable?: boolean;
}

export default function PaymentHistory({ payments, onMarkPaid, processingId, disabled, loading, unavailable }: PaymentHistoryProps) {
  const formatAmount = (amount: number | string) => {
    if (typeof amount === "number") {
      return `Rp ${amount.toLocaleString("id-ID")}`;
    }
    return amount;
  };

  return (
    <div>
      <h3 className="text-lg font-bold text-foreground mb-3">Riwayat Pembayaran</h3>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm border-collapse">
            <thead>
              <tr className="bg-background border-b border-border text-xs font-semibold text-muted">
                <th className="px-6 py-3.5">Nomor Tagihan</th>
                <th className="px-6 py-3.5">Layanan</th>
                <th className="px-6 py-3.5">Terbit / Jatuh Tempo</th>
                <th className="px-6 py-3.5">Nominal</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading || unavailable || payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-muted text-sm">
                    {loading ? 'Memuat pembayaran...' : unavailable ? 'Riwayat pembayaran belum dapat dimuat.' : 'Belum ada riwayat pembayaran.'}
                  </td>
                </tr>
              ) : (
                payments.map((item) => (
                  <tr
                    key={item.id || item.receipt}
                    className="hover:bg-surface-hover transition-colors"
                  >
                    <td className="px-6 py-4 font-semibold text-primary">
                      {item.receipt}
                    </td>
                    <td className="px-6 py-4 text-foreground">
                      {item.plan}
                    </td>
                    <td className="px-6 py-4 text-foreground">
                      {item.period}
                    </td>
                    <td className="px-6 py-4 font-bold text-foreground">
                      {formatAmount(item.amount)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={item.status} type="payment" />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {item.status === 'unpaid' ? (
                        <button type="button" aria-label={`Mark as Paid ${item.receipt}`} disabled={disabled || !!processingId} onClick={() => onMarkPaid(item.id)} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed">
                          {processingId === item.id ? 'Memproses...' : 'Mark as Paid'}
                        </button>
                      ) : <span className="text-xs text-muted">Sudah dibayar</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
