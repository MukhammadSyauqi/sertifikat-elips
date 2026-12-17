"use client";

import React from "react";
import { Check } from "lucide-react";

export type WizardStep = 1 | 2 | 3 | 4;

interface StepItem {
  step: WizardStep;
  title: string;
  subtitle: string;
}

const STEPS: StepItem[] = [
  { step: 1, title: "Masukkan Data", subtitle: "Upload Excel / Manual" },
  { step: 2, title: "Periksa Data", subtitle: "Identitas & Transkrip" },
  { step: 3, title: "Preview & Foto", subtitle: "Cek Desain & Pas Foto" },
  { step: 4, title: "Cek & Download", subtitle: "Verifikasi & Unduh" },
];

interface StepIndicatorProps {
  currentStep: WizardStep;
  hasStudents: boolean;
  onSelectStep: (step: WizardStep) => void;
}

export function StepIndicator({
  currentStep,
  hasStudents,
  onSelectStep,
}: StepIndicatorProps) {
  return (
    <nav aria-label="Tahapan pembuatan sertifikat" className="w-full">
      <ol className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
        {STEPS.map((item) => {
          const isActive = item.step === currentStep;
          const isCompleted = hasStudents && item.step < currentStep;
          const isDisabled = item.step > 1 && !hasStudents;

          return (
            <li key={item.step}>
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  if (!isDisabled) onSelectStep(item.step);
                }}
                style={{
                  backgroundColor: isActive
                    ? "var(--cc-surface-elevated)"
                    : "var(--cc-surface-soft)",
                  borderColor: isActive
                    ? "var(--cc-primary)"
                    : "var(--cc-border)",
                }}
                className={`flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition duration-150 ${
                  isDisabled
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:border-[#fe6e00]/60"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                    isActive
                      ? "bg-[#fe6e00] text-white"
                      : isCompleted
                        ? "bg-[#00c758]/15 text-[#00c758]"
                        : "bg-black/10 text-[var(--cc-fg-muted)] dark:bg-white/10"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : (
                    item.step
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-[13px] font-bold ${
                      isActive
                        ? "text-[#fe6e00]"
                        : "text-[var(--cc-fg)]"
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-[var(--cc-fg-muted)]">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
