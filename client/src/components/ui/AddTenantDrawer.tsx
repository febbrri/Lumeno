'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { CloudUpload, X, Eye, EyeOff } from 'lucide-react';

interface AddTenantDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    onNext?: () => void;
    onSuccess?: () => void;
}

export default function AddTenantDrawer({ isOpen, onClose, onNext, onSuccess }: AddTenantDrawerProps) {
    const router = useRouter();
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (file: File) => {
        if (!file.type.startsWith('image/')) {
            alert('Harap pilih file gambar (PNG, JPG, SVG, atau WEBP)');
            return;
        }
        setLogoFile(file);
        const previewUrl = URL.createObjectURL(file);
        setLogoPreview(previewUrl);
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleRemoveLogo = (e: React.MouseEvent) => {
        e.stopPropagation();
        setLogoFile(null);
        if (logoPreview) {
            URL.revokeObjectURL(logoPreview);
            setLogoPreview(null);
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSaveAndNext = (e: React.FormEvent) => {
        e.preventDefault();
        onClose();
        if (onNext) {
            onNext();
        } else {
            router.push('/superadmin/dashboard/tenant/detailTenant');
        }
    };

    if (!isOpen) {
        return null;
    }

    return (
        <div className="relative min-h-screen bg-gray-100 p-8">
            {/*OVERLAY*/}
            <div
                className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                onClick={onClose}
            />

            {/*DRAWER*/}
            <div
                className={`fixed top-0 right-0 w-full max-w-[450px] h-full bg-slate-50 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'
                    }`}
            >
                {/* Header Drawer */}
                <div className="p-6 bg-white border-b border-gray-200 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Tambah Tenant Baru</h2>
                        <p className="text-xs text-gray-600 mt-1">Daftarkan lembaga baru beserta akun admin perdana.</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 text-2xl p-1 transition"
                    >
                        &times;
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">

                    {/*CARD 1*/}
                    <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                        <h3 className="text-sm font-bold text-gray-800">Informasi Lembaga</h3>

                        {/* Upload Logo */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-2">Logo Lembaga</label>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                                className="hidden"
                                onChange={handleFileInputChange}
                            />

                            <div className="flex justify-center my-2">
                                {!logoPreview ? (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        onDragOver={handleDragOver}
                                        onDragLeave={handleDragLeave}
                                        onDrop={handleDrop}
                                        className={`w-44 h-44 aspect-square border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition p-4 text-center ${isDragging
                                            ? 'border-blue-500 bg-blue-50/60 scale-[0.98]'
                                            : 'border-gray-300 hover:border-blue-400 bg-gray-50/50 hover:bg-blue-50/20'
                                            }`}
                                    >
                                        <div className="text-slate-500 mb-2">
                                            <CloudUpload className="w-8 h-8 stroke-[1.75]" />
                                        </div>
                                        <p className="text-xs text-slate-600 font-medium leading-relaxed">
                                            Klik atau seret logo<br />ke sini
                                        </p>
                                    </div>
                                ) : (
                                    <div className="relative w-44 h-44 aspect-square group">
                                        {/* Tombol X di sebelah kanan atas card */}
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            className="absolute -top-2 -right-2 z-10 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-110"
                                            title="Hapus Logo"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                        <div
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full h-full rounded-2xl border-2 border-gray-200 overflow-hidden bg-white p-2 flex items-center justify-center cursor-pointer relative group-hover:border-blue-400 transition shadow-xs"
                                            title="Klik untuk mengganti gambar"
                                        >
                                            <img
                                                src={logoPreview}
                                                alt="Preview Logo"
                                                className="w-full h-full object-contain rounded-xl"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Nama Lembaga */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Lembaga</label>
                            <input
                                type="text"
                                placeholder="Masukkan nama lembaga"
                                className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition placeholder:text-gray-400"
                            />
                        </div>

                        {/* Slug / Subdomain */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Slug / Subdomain</label>
                            <div className="flex rounded-lg border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                                <input
                                    type="text"
                                    placeholder="nama-slug"
                                    className="w-full text-sm px-3 py-2.5 text-gray-900 focus:outline-none placeholder:text-gray-400"
                                />
                                <span className="bg-gray-100 border-l border-gray-200 px-3 py-2.5 text-sm text-gray-500 font-medium flex items-center">
                                    .lumeno.com
                                </span>
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1">URL: lumeno.com/nama-slug</p>
                        </div>

                        {/* Deskripsi Lembaga */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Deskripsi Lembaga</label>
                            <textarea
                                rows={3}
                                placeholder="Masukkan deskripsi singkat lembaga"
                                className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition placeholder:text-gray-400 resize-none"
                            />
                        </div>
                    </div>

                    {/* CARD 2: Akun Admin Perdana & Paket */}
                    <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                        <h3 className="text-sm font-bold text-gray-800">Akun Admin Perdana & Paket</h3>

                        {/* Nama Lengkap Admin */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Lengkap Admin</label>
                            <input
                                type="text"
                                placeholder="Masukkan nama lengkap admin"
                                className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition placeholder:text-gray-400"
                            />
                        </div>

                        {/* Email Admin */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Email Admin</label>
                            <input
                                type="email"
                                placeholder="admin@lembaga.sch.id"
                                className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition placeholder:text-gray-400"
                            />
                        </div>

                        {/* Password Admin */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Password Admin</label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Masukkan password admin"
                                    className="w-full text-sm px-3 py-2.5 pr-10 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition placeholder:text-gray-400"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4" />
                                    ) : (
                                        <Eye className="w-4 h-4" />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Pilih Plan */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Pilih Plan</label>
                            <select className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition appearance-none cursor-pointer">
                                <option value="basic">Basic</option>
                                <option value="pro">Pro</option>
                                <option value="enterprise">Enterprise</option>
                            </select>
                        </div>

                        {/* Tanggal Mulai & Berakhir */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Tanggal Mulai</label>
                                <input
                                    type="date"
                                    className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Tanggal Berakhir</label>
                                <input
                                    type="date"
                                    className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Drawer (Tombol Aksi Tetap Berada di Bawah) */}
                <div className="p-4 bg-white border-t border-gray-200 flex justify-between items-center gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-3 w-full max-w-[200px] border border-gray-200 text-sm font-semibold rounded-xl text-gray-700 hover:bg-gray-50 transition cursor-pointer"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={handleSaveAndNext}
                        className="px-6 py-3 w-full max-w-[200px] bg-blue-600 text-sm font-semibold text-white rounded-xl hover:bg-blue-700 shadow-sm transition cursor-pointer"
                    >
                        Selanjutnya
                    </button>
                </div>

            </div>
        </div>
    );
}