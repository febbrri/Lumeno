import React from 'react';
import Image from 'next/image';

export default function LumenoLogo() {
    const logo = "/images/logo.png";

    return (
        <div className={`flex items-center space-x-2 `}>
        <Image
        src={logo}
        alt="Lumeno Logo"
        width={24}
        height={24}
        />
        <span className="text-xl font-bold tracking-tight text-[#131b2e] font-sans">
            Lumeno
        </span>
        </div>
    );
}

