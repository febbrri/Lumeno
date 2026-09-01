"use client";

interface CardProps {
    title: string;
    children: React.ReactNode;
}

export default function Card({ title, children }: CardProps) {
    return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-[#DCE8FA] px-6 py-4">
                <h2 className="text-xl font-bold text-slate-900">
                    {title}
                </h2>
            </div>

            <div className="p-6">
                {children}
            </div>
        </div>
    );
}