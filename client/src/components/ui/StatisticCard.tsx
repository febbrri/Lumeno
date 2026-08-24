interface StatisticCardProps {
    title: string;
    value: string;
    icon: React.ReactNode;
    iconBgColor: string;
    iconTextColor: string;
}

export default function StatisticCard({ title, value, icon, iconBgColor, iconTextColor }: StatisticCardProps) {
    return (
        <div className="rounded-2xl h-64 bg-[#ffffff] border border-slate-200 px-8 py-12 flex flex-col justify-between">
            <div className="flex w-full justify-between items-center ">
                <h2 className="text-2xl font-semibold uppercase text-[#64748b] ">{title}</h2>
                <div className={`${iconBgColor} p-3 rounded-full`}>
                    {icon}
                </div>
            </div>

            <p className={`font-bold text-6xl ${iconTextColor}`}>{value}</p>
        </div>
    )
}