interface StatisticCardProps {
    title: string;
    value: string;
    icon: React.ReactNode;
    iconBgColor: string;
    iconTextColor?: string;
}

export default function StatisticCard({ title, value, icon, iconBgColor, iconTextColor = "text-foreground" }: StatisticCardProps) {
    return (
        <div className="rounded-2xl h-48 bg-surface border border-border px-6 py-10 flex flex-col justify-between">
            <div className="flex w-full justify-between items-center ">
                <h2 className="text-xl font-semibold uppercase text-muted ">{title}</h2>
                <div className={`${iconBgColor} p-3 rounded-full`}>
                    {icon}
                </div>
            </div>

            <p className={`font-bold mt-3 text-4xl ${iconTextColor}`}>{value}</p>
        </div>
    )
}
