"use client";

import React from "react";
import StatusBadge from "@/components/ui/StatusBadge";
import type { InvoiceStatus } from "@/components/ui/Invoice";

export interface PaymentHistoryItem {
  id?: string;
  receipt: string;
  plan: string;
  period: string;
  amount: number | string;
  status: InvoiceStatus | "PENDING" | "PAID" | "SUCCESS" | "FAILED" | "REJECTED" | string;
}

export interface PaymentHistoryProps {
  payments: PaymentHistoryItem[];
}

export default function PaymentHistory({ payments }: PaymentHistoryProps) {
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
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-background border-b border-border text-xs font-semibold text-muted">
                <th className="px-6 py-3.5">Receipt</th>
                <th className="px-6 py-3.5">Plan</th>
                <th className="px-6 py-3.5">Period</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-muted text-sm">
                    Belum ada riwayat pembayaran.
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
