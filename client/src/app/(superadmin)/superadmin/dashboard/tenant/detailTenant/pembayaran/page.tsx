"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import { Copy, Check, CloudUpload, FileText, CheckCircle2, X } from "lucide-react";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf", "image/jpg"];

export default function PembayaranPage() {
  const [copied, setCopied] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const accountNumber = "1234567890";

  const handleCopy = () => {
    navigator.clipboard.writeText(accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const validateAndSetFile = (file: File) => {
    setErrorMessage(null);

    const fileType = file.type.toLowerCase();
    const fileName = file.name.toLowerCase();
    const isExtensionValid =
      fileName.endsWith(".jpg") ||
      fileName.endsWith(".jpeg") ||
      fileName.endsWith(".png") ||
      fileName.endsWith(".pdf");

    if (!ALLOWED_TYPES.includes(fileType) && !isExtensionValid) {
      setErrorMessage("Format file tidak didukung. Gunakan JPG, PNG, atau PDF.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage("Ukuran file melebihi batas maksimal 5MB.");
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="flex w-full flex-col">
      {/* SubMenu Navigation */}
      <SubMenu />

      <div className="space-y-8">
        {/* Desktop 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kolom Kiri: Informasi Rekening & Instruksi Pembayaran */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Card 1: Informasi Rekening Pembayaran */}
            <Card title="Informasi Rekening Pembayaran">
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Bank</span>
                  <span className="font-bold text-slate-900">BCA</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">No Rekening</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="text-blue-600 hover:text-blue-700 cursor-pointer p-0.5 inline-flex items-center"
                      title="Salin Nomor Rekening"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-blue-600" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Atas Nama</span>
                  <span className="font-bold text-slate-900">PT Lumeno Indonesia</span>
                </div>
              </div>
            </Card>

            {/* Card 2: Instruksi Pembayaran */}
            <Card title="Instruksi Pembayaran">
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>1. Lakukan transfer manual ke rekening yang tertera di atas.</p>
                <p>2. Pastikan nominal transfer sesuai dengan total tagihan.</p>
                <p>3. Simpan bukti transfer dalam format JPG, PNG, atau PDF.</p>
                <p>4. Unggah bukti transfer pada form &quot;Bukti Pembayaran&quot; di bawah ini.</p>
                <p>5. Klik tombol &quot;Kirim Bukti Pembayaran&quot;.</p>
                <p>6. Tunggu verifikasi admin maksimal 1×24 jam untuk aktivasi tenant.</p>
              </div>
            </Card>
          </div>

          {/* Kolom Kanan: Ringkasan Pembayaran */}
          <div className="lg:col-span-5">
            <Card title="Ringkasan Pembayaran">
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Plan</span>
                  <span className="font-bold text-slate-900">Pro (Bulanan)</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Nominal</span>
                  <span className="text-slate-800">Rp 500.000</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Pajak (11%)</span>
                  <span className="text-slate-800">Rp 55.000</span>
                </div>

                <div className="my-4 border-t border-dashed border-slate-200" />

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-slate-600">TOTAL</span>
                  <span className="text-3xl font-extrabold text-[#0058BD]">
                    Rp 555.000
                  </span>
                </div>

                <div className="mt-8 rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">
                  Pembayaran Berikutnya: 24 Sep 2026
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Section: Bukti Pembayaran */}
        <div>
          <h3 className="text-lg font-bold text-slate-900 mb-3">Bukti Pembayaran</h3>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 bg-white transition-colors ${
              isDragging
                ? "border-blue-500 bg-blue-50/40"
                : selectedFile
                ? "border-emerald-400 bg-emerald-50/20"
                : "border-slate-300"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {!selectedFile ? (
              <>
                <CloudUpload className="w-10 h-10 text-[#0058BD] mb-3" />
                <p className="text-base font-bold text-slate-900">
                  Pilih atau seret file ke sini
                </p>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Format yang didukung: JPG, PNG, PDF. Maks ukuran 5MB.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="border border-slate-300 rounded-lg px-4 py-2 text-xs font-semibold bg-white text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Telusuri File
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between w-full max-w-md rounded-xl border border-emerald-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Siap
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Hapus file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {errorMessage && (
              <p className="mt-3 text-xs font-medium text-red-600">
                {errorMessage}
              </p>
            )}
          </div>
        </div>

        {/* Section: Riwayat Pembayaran */}
        <div>
          <h3 className="text-lg font-bold text-slate-900 mb-3">Riwayat Pembayaran</h3>
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="px-6 py-3.5">Receipt</th>
                    <th className="px-6 py-3.5">Plan</th>
                    <th className="px-6 py-3.5">Period</th>
                    <th className="px-6 py-3.5">Amount</th>
                    <th className="px-6 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-blue-600">
                      #INV-202309-001
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      Pro (Bulanan)
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      24 Sep 2023 - 24 Okt 2023
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      Rp 555.000
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold bg-[#E69100] text-white">
                        PENDING
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Pembayaran */}
        <div className="mt-8 border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/superadmin/dashboard/tenant/detailTenant/plan"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Kembali
          </Link>

          <button
            type="button"
            disabled={!selectedFile}
            className={`rounded-lg px-6 py-2.5 text-sm font-medium transition-colors ${
              selectedFile
                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                : "bg-[#E2E8F0] text-slate-500 cursor-not-allowed"
            }`}
          >
            Kirim Bukti Pembayaran
          </button>
        </div>
      </div>
    </div>
  );
}
