"use client";

import React from "react";

export type StatusType = "tenant" | "payment" | "general";

interface StatusBadgeProps {
  status: string;
  type?: StatusType;
  className?: string;
}

export function StatusBadge({ status, type = "general", className = "" }: StatusBadgeProps) {
  const normalizedStatus = status.trim().toUpperCase();

  let badgeStyle = "bg-muted/15 text-muted border-muted/30";
  let displayLabel = status;

  if (type === "tenant" || type === "general") {
    switch (normalizedStatus) {
      case "AKTIF":
      case "ACTIVE":
        badgeStyle = "bg-success/15 text-success border-success/30";
        displayLabel = "Aktif";
        break;
      case "MASA PERCOBAAN":
      case "TRIAL":
      case "PERCOBAAN":
        badgeStyle = "bg-warning/15 text-warning border-warning/30";
        displayLabel = "Masa Percobaan";
        break;
      case "BERAKHIR":
      case "EXPIRED":
      case "INACTIVE":
      case "NON-AKTIF":
        badgeStyle = "bg-danger/15 text-danger border-danger/30";
        displayLabel = "Berakhir";
        break;
      case "SUSPENDED":
        badgeStyle = "bg-danger/15 text-danger border-danger/30";
        displayLabel = "Suspended";
        break;
    }
  }

  if (type === "payment" || (type === "general" && badgeStyle.includes("muted"))) {
    switch (normalizedStatus) {
      case "PENDING":
      case "MENUNGGU":
      case "UNPAID":
      case "BELUM DIBAYAR":
        badgeStyle = "bg-warning/15 text-warning border-warning/30";
        displayLabel = "UNPAID";
        break;
      case "PAID":
      case "SUCCESS":
      case "LUNAS":
      case "SUKSES":
        badgeStyle = "bg-success/15 text-success border-success/30";
        displayLabel = "PAID";
        break;
      case "OVERDUE":
      case "JATUH TEMPO":
      case "TERLAMBAT":
        badgeStyle = "bg-danger/15 text-danger border-danger/30";
        displayLabel = "OVERDUE";
        break;
      case "FAILED":
      case "REJECTED":
      case "GAGAL":
      case "DITOLAK":
        badgeStyle = "bg-danger/15 text-danger border-danger/30";
        displayLabel = "FAILED";
        break;
      case "CANCELED":
      case "CANCELLED":
      case "BATAL":
      case "DIBATALKAN":
        badgeStyle = "bg-muted/15 text-muted border-muted/30";
        displayLabel = "CANCELED";
        break;
    }
  }

  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${badgeStyle} ${className}`}
    >
      {displayLabel}
    </span>
  );
}

export default StatusBadge;
