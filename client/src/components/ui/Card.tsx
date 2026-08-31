"use client";

interface CardProps {
    title: string;
    children: React.ReactNode;
}

export default function Card({ title, children }: CardProps) {
    return (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
            <div className="border-b bg-blue-100 px-5 py-4">
                <h2 className="text-xl font-semibold text-gray-900">
                    {title}
                </h2>
            </div>

            <div className="p-5">
                {children}
            </div>
        </div>
    )
}