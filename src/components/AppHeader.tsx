"use client";

import React from "react";
import { Moon, Settings, Sun } from "lucide-react";

interface AppHeaderProps {
  studentCount: number;
  sourceFilename: string | null;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function AppHeader({
  studentCount,
  sourceFilename,
  theme,
  onToggleTheme,
  onOpenSettings,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-16 w-full rounded-none border-b border-white/10 bg-black/70 px-4 text-white backdrop-blur-[12px] sm:px-8">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#fe6e00] text-sm font-bold text-white shadow-xs">
            E
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
              Elips Academy
            </h1>
            <p className="truncate text-xs text-white/70">
              {studentCount > 0 && sourceFilename
                ? `${studentCount} siswa • ${sourceFilename}`
                : "Generator Sertifikat & Transkrip Otomatis"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-white/70 transition duration-150 hover:bg-white/10 hover:text-white"
            title={
              theme === "dark"
                ? "Pindah ke Mode Terang"
                : "Pindah ke Mode Gelap"
            }
            aria-label={
              theme === "dark"
                ? "Pindah ke Mode Terang"
                : "Pindah ke Mode Gelap"
            }
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-10 items-center gap-2 rounded-[8px] px-3 text-[13px] font-bold text-white/80 transition duration-150 hover:bg-white/10 hover:text-white"
            title="Atur mapping kode kursus & profil cabang"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Pengaturan</span>
          </button>
        </div>
      </div>
    </header>
  );
}
