"use client";

import { useEffect, useRef } from "react";
import type { TenantDisplayStatus } from "@/lib/tenant-status";

interface Props {
  tenantName: string;
  status: TenantDisplayStatus;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function TenantStatusConfirmation({ tenantName, status, busy, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const suspending = status === "SUSPENDED";
  const label = suspending ? "Suspend tenant" : "Activate tenant";

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="tenant-status-title" aria-describedby="tenant-status-description"
      onCancel={(event) => { event.preventDefault(); if (!busy && !submitting.current) onCancel(); }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-6 text-foreground shadow-xl backdrop:bg-black/40">
      <h2 id="tenant-status-title" className="text-lg font-semibold">{label}?</h2>
      <p id="tenant-status-description" className="mt-3 text-sm text-muted">
        {suspending ? <>Suspend access for <strong>{tenantName}</strong>?</> : <>Reactivate access for <strong>{tenantName}</strong>?</>}
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <button autoFocus type="button" disabled={busy} onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-surface-hover disabled:opacity-40">Cancel</button>
        <button type="button" disabled={busy} onClick={() => { if (submitting.current) return; submitting.current = true; onConfirm(); }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${suspending ? "bg-danger" : "bg-success"}`}>
          {busy ? "Saving..." : label}
        </button>
      </div>
    </dialog>
  );
}
