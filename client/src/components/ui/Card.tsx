"use client";

import React from "react";

interface CardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

export default function Card({ title, children, className = "" }: CardProps) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs ${className}`}>
      <div className="border-b border-border px-6 py-4.5">
        <h2 className="text-base font-bold text-foreground">
          {title}
        </h2>
      </div>

      <div className="p-6">
        {children}
      </div>
    </div>
  );
}
