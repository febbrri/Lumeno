'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { CloudUpload, X, Eye, EyeOff } from 'lucide-react';
import Img from 'next/image';
import { fetchApi } from '@/lib/api';
import { rememberTenant } from '@/lib/tenant-onboarding';
import { z } from 'zod';

const tenantFormSchema = z.object({
    name: z.string().min(3, 'Organization name must be at least 3 characters.'),
    slug: z.string().min(3, 'Slug minimal 3 karakter').regex(/^[a-z0-9-]+$/, 'Slug hanya boleh berisi huruf kecil, angka, dan strip'),
    description: z.string().max(1000, 'Description must be 1,000 characters or fewer.'),
    adminName: z.string().min(3, 'Admin name must be at least 3 characters.'),
    adminEmail: z.email('Format email admin tidak valid'),
    adminPassword: z.string().min(8, 'Password minimal 8 karakter'),
    planId: z.uuid('Select an available plan.'),
});

interface Plan {
    id: string;
    name: string;
}

interface AddTenantDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    onNext?: (tenantId: string) => void;
    onSuccess?: () => void;
}

export default function AddTenantDrawer({ isOpen, onClose, onNext, onSuccess }: AddTenantDrawerProps) {
    const router = useRouter();
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [form, setForm] = useState({
        name: '',
        slug: '',
        description: '',
        adminName: '',
        adminEmail: '',
        adminPassword: '',
        planId: '',
    });
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isOpen) return;

        const controller = new AbortController();
        fetchApi('/plans', { signal: controller.signal })
            .then((response) => {
                setError(null);
                const availablePlans = response.data ?? [];
                setPlans(availablePlans);
                setForm((current) => ({
                    ...current,
                    planId: current.planId || availablePlans[0]?.id || '',
                }));
            })
            .catch((requestError: Error) => { if (!controller.signal.aborted) setError(requestError.message); });
        return () => controller.abort();
    }, [isOpen]);

    const updateForm = (field: keyof typeof form, value: string) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const handleFileSelect = (file: File) => {
        if (file.size > 2 * 1024 * 1024) {
            setError('Logo file size must be 2 MB or less.');
            return;
        }
        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            alert('Choose a PNG, JPG, or WEBP image.');
            return;
        }
        setLogoFile(file);
        if (logoPreview) URL.revokeObjectURL(logoPreview);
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

    const handleSaveAndNext = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSaving) return;
        setError(null);
        const validated = tenantFormSchema.safeParse(form);
        if (!validated.success) {
            setError(validated.error.issues.map((issue) => issue.message).join('. '));
            return;
        }
        setIsSaving(true);

        try {
            let logoUrl: string | null = null;
            if (logoFile) {
                const uploadData = new FormData();
                uploadData.append('logo', logoFile);

                const uploadResponse = await fetchApi('/uploads/logo', {
                    method: 'POST',
                    body: uploadData,
                });
                logoUrl = uploadResponse.data.logoUrl;
            }

            const response = await fetchApi('/tenants', {
                method: 'POST',
                body: JSON.stringify({
                    ...form,
                    logoUrl,
                    description: form.description || null,
                }),
            });

            rememberTenant(response.data);
            setForm({ name: '', slug: '', description: '', adminName: '', adminEmail: '', adminPassword: '', planId: '' });
            setLogoFile(null);
            if (logoPreview) URL.revokeObjectURL(logoPreview);
            setLogoPreview(null);
            onSuccess?.();
            onClose();
            if (onNext) onNext(response.data.tenant.id);
            else router.push(`/superadmin/dashboard/tenant/detailTenant?${new URLSearchParams({ tenantId: response.data.tenant.id })}`);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Failed to create tenant.');
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) {
        return null;
    }

    return (
        <div className="relative min-h-screen bg-background p-8">
            {/*OVERLAY*/}
            <div
                className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                onClick={() => { if (!isSaving) onClose(); }}
            />

            {}
            <div
                className={`fixed top-0 right-0 w-full max-w-[450px] h-full bg-background shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'
                    }`}
            >
                {/* Header Drawer */}
                <div className="p-6 bg-surface border-b border-border flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-foreground">Add New Tenant</h2>
                        <p className="text-xs text-muted mt-1">Register a new organization and its initial admin account.</p>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={isSaving}
                        className="text-muted hover:text-foreground text-2xl p-1 transition"
                    >
                        &times;
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {error && (
                        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
                            {error}
                        </p>
                    )}

                    {/*CARD 1*/}
                    <div className="bg-surface p-5 rounded-xl border border-border shadow-sm space-y-4">
                        <h3 className="text-sm font-bold text-foreground">Organization Information</h3>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-2">Organization Logo</label>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/webp"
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
                                            ? 'border-primary bg-primary/10 scale-[0.98]'
                                            : 'border-border hover:border-primary bg-background hover:bg-primary/5'
                                            }`}
                                    >
                                        <div className="text-muted mb-2">
                                            <CloudUpload className="w-8 h-8 stroke-[1.75]" />
                                        </div>
                                        <p className="text-xs text-muted font-medium leading-relaxed">
                                            Click or drop a logo<br />here
                                        </p>
                                    </div>
                                ) : (
                                    <div className="relative w-44 h-44 aspect-square group">
                                        {}
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            className="absolute -top-2 -right-2 z-10 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-110"
                                            title="Remove Logo"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                        <div
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full h-full rounded-2xl border-2 border-border overflow-hidden bg-surface p-2 flex items-center justify-center cursor-pointer relative group-hover:border-primary transition shadow-xs"
                                            title="Click to replace image"
                                        >
                                            <Img
                                                src={logoPreview}
                                                alt="Preview Logo"
                                                width={176}
                                                height={176}
                                                className="w-full h-full object-contain rounded-xl"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {}
                        <div>
                                <label className="block text-xs font-semibold text-muted mb-1">Organization Name</label>
                            <input
                                type="text"
                                placeholder="Enter organization name"
                                value={form.name}
                                onChange={(e) => updateForm('name', e.target.value)}
                                className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition placeholder:text-muted"
                            />
                        </div>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Slug / Subdomain</label>
                            <div className="flex rounded-lg border border-border overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary">
                                <input
                                    type="text"
                                    placeholder="tenant-slug"
                                    value={form.slug}
                                    onChange={(e) => updateForm('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                                    className="w-full text-sm px-3 py-2.5 text-foreground bg-background focus:outline-none placeholder:text-muted"
                                />
                                <span className="bg-surface-hover border-l border-border px-3 py-2.5 text-sm text-muted font-medium flex items-center">
                                    .lumeno.com
                                </span>
                            </div>
                            <p className="text-[10px] text-muted mt-1">URL: lumeno.com/your-slug</p>
                        </div>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Organization Description</label>
                            <textarea
                                rows={3}
                                placeholder="Enter a short organization description"
                                value={form.description}
                                onChange={(e) => updateForm('description', e.target.value)}
                                className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition placeholder:text-muted resize-none"
                            />
                        </div>
                    </div>

                    {/* CARD 2: Initial Admin Account & Plan */}
                    <div className="bg-surface p-5 rounded-xl border border-border shadow-sm space-y-4">
                        <h3 className="text-sm font-bold text-foreground">Initial Admin Account &amp; Plan</h3>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Admin Full Name</label>
                            <input
                                type="text"
                                placeholder="Enter the admin's full name"
                                value={form.adminName}
                                onChange={(e) => updateForm('adminName', e.target.value)}
                                className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition placeholder:text-muted"
                            />
                        </div>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Admin Email</label>
                            <input
                                type="email"
                                placeholder="admin@organization.com"
                                value={form.adminEmail}
                                onChange={(e) => updateForm('adminEmail', e.target.value)}
                                className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition placeholder:text-muted"
                            />
                        </div>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Admin Password</label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Enter an admin password"
                                    value={form.adminPassword}
                                    onChange={(e) => updateForm('adminPassword', e.target.value)}
                                    className="w-full text-sm px-3 py-2.5 pr-10 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition placeholder:text-muted"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4" />
                                    ) : (
                                        <Eye className="w-4 h-4" />
                                    )}
                                </button>
                            </div>
                        </div>

                        {}
                        <div>
                            <label className="block text-xs font-semibold text-muted mb-1">Select Plan</label>
                            <select
                                value={form.planId}
                                onChange={(e) => updateForm('planId', e.target.value)}
                                className="w-full text-sm px-3 py-2.5 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition appearance-none cursor-pointer"
                            >
                                <option value="" disabled>Select a plan</option>
                                {plans.map((plan) => (
                                    <option key={plan.id} value={plan.id}>{plan.name}</option>
                                ))}
                            </select>
                        </div>

                        {}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-muted mb-1">Start Date</label>
                                <input
                                    type="date"
                                    disabled
                                    className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-muted mb-1">End Date</label>
                                <input
                                    type="date"
                                    disabled
                                    className="w-full text-sm px-3 py-2.5 border border-border rounded-lg text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                                />
                            </div>
                        </div>
                        <p className="text-xs text-muted">Subscription dates are set automatically based on the plan.</p>
                    </div>
                </div>

                {/* Footer Drawer (Tombol Aksi Tetap Berada di Bawah) */}
                <div className="p-4 bg-surface border-t border-border flex justify-between items-center gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="px-6 py-3 w-full max-w-[200px] border border-border text-sm font-semibold rounded-xl text-foreground hover:bg-surface-hover transition cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSaveAndNext}
                        disabled={isSaving || !form.planId}
                        className="px-6 py-3 w-full max-w-[200px] bg-primary text-sm font-semibold text-primary-foreground rounded-xl hover:bg-primary-hover shadow-sm transition cursor-pointer"
                    >
                        {isSaving ? 'Saving...' : 'Continue'}
                    </button>
                </div>

            </div>
        </div>
    );
}
