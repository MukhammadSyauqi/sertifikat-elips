"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Upload,
  Users,
} from "lucide-react";
import {
  BranchCode,
  BranchProfile,
  StudentCertificate,
} from "@/types/certificate";
import { monthToRoman } from "@/lib/dates";

interface Step1UploadProps {
  branches: BranchProfile[];
  defaultBranch: BranchCode;
  onChangeBranch: (branchCode: BranchCode) => void;
  onApplyBranchToAll: () => void;
  issueMonth: number;
  issueYear: number;
  students: StudentCertificate[];
  sourceFilename: string | null;
  onUploadExcel: (file: File) => void;
  onAddManualStudent: () => void;
  onProceedNext: () => void;
}

export function Step1Upload({
  branches,
  defaultBranch,
  onChangeBranch,
  onApplyBranchToAll,
  issueMonth,
  issueYear,
  students,
  sourceFilename,
  onUploadExcel,
  onAddManualStudent,
  onProceedNext,
}: Step1UploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const warningCount = students.filter((s) => s.warnings.length > 0).length;
  const hasMismatchBranch =
    students.length > 0 &&
    students.some((s) => s.branchCode !== defaultBranch);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[var(--cc-fg)]">
          1. Masukkan Data Siswa
        </h2>
        <p className="mt-1 text-sm text-[var(--cc-fg-muted)]">
          Pilih cabang penerbitan lalu upload file Excel transkrip nilai, atau tambahkan siswa secara manual.
        </p>
      </div>

      {/* Card 1: Pengaturan Cabang */}
      <div className="cc-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#fe6e00]/12 text-[#fe6e00]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--cc-fg)]">
                Cabang Penerbit
              </h3>
              <p className="text-xs text-[var(--cc-fg-muted)]">
                Bulan &amp; tahun terbit otomatis mengikuti waktu sekarang ({monthToRoman(issueMonth)} / {issueYear}).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={defaultBranch}
              onChange={(e) => onChangeBranch(e.target.value)}
              className="cc-input h-10 min-w-[210px] px-3 text-sm font-semibold"
              aria-label="Pilih cabang"
            >
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} — {b.cityLabel}
                </option>
              ))}
            </select>

            {hasMismatchBranch && (
              <button
                type="button"
                onClick={onApplyBranchToAll}
                className="inline-flex h-10 items-center rounded-[6px] border border-[var(--cc-border-strong)] px-3.5 text-xs font-semibold text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)]"
              >
                Terapkan ke Semua Siswa
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Card 2: Upload Dropzone + Manual Entry */}
      <div className="cc-card p-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadExcel(file);
            e.target.value = "";
          }}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && /\.(xlsx|xls)$/i.test(file.name)) {
              onUploadExcel(file);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          style={{
            borderColor: isDragging ? "var(--cc-primary)" : "var(--cc-border-strong)",
            backgroundColor: isDragging
              ? "rgba(254, 110, 0, 0.06)"
              : "var(--cc-surface-soft)",
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border-2 border-dashed px-6 py-12 text-center transition duration-150 hover:border-[#fe6e00]"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#fe6e00]/12 text-[#fe6e00]">
            <FileSpreadsheet className="h-7 w-7" />
          </div>
          <p className="text-base font-bold text-[var(--cc-fg)]">
            Tarik &amp; lepaskan file Excel ke sini
          </p>
          <p className="mt-1 text-sm text-[var(--cc-fg-muted)]">
            Mendukung format <span className="font-mono">.xlsx</span> atau{" "}
            <span className="font-mono">.xls</span> dengan banyak worksheet siswa sekaligus
          </p>

          <div
            className="mt-6 flex flex-wrap items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#fe6e00] px-5 text-sm font-medium text-white shadow-xs transition hover:bg-[#ff6b00]"
            >
              <Upload className="h-4 w-4" />
              {students.length > 0 ? "Ganti File Excel" : "Pilih File Excel"}
            </button>

            <button
              type="button"
              onClick={onAddManualStudent}
              className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-4 text-sm font-medium text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)]"
            >
              <Plus className="h-4 w-4" />
              Tambah Siswa Manual
            </button>
          </div>
        </div>
      </div>

      {/* Card 3: Ringkasan Data yang Sudah Dimuat */}
      {students.length > 0 && (
        <div className="cc-card p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  style={{
                    backgroundColor: "var(--cc-badge-ok-bg)",
                    color: "var(--cc-badge-ok-fg)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Data Siap Diperiksa
                </span>

                {warningCount > 0 && (
                  <span
                    style={{
                      backgroundColor: "var(--cc-badge-warn-bg)",
                      color: "var(--cc-badge-warn-fg)",
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {warningCount} siswa perlu dicek
                  </span>
                )}
              </div>

              <h3 className="flex items-center gap-2 text-lg font-bold text-[var(--cc-fg)]">
                <Users className="h-4 w-4 text-[#fe6e00]" />
                {students.length} Siswa Terbaca
                {sourceFilename ? (
                  <span className="text-sm font-normal text-[var(--cc-fg-muted)]">
                    ({sourceFilename})
                  </span>
                ) : null}
              </h3>

              <p className="text-xs text-[var(--cc-fg-muted)]">
                {students
                  .slice(0, 5)
                  .map((s) => s.fullName)
                  .join(", ")}
                {students.length > 5 ? ` dan ${students.length - 5} lainnya` : ""}
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedNext}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[#fe6e00] px-5 text-sm font-medium text-white shadow-xs transition hover:bg-[#ff6b00]"
            >
              Lanjut ke Periksa Data
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
