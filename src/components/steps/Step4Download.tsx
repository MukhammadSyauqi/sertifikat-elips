"use client";

import React, { useMemo } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
} from "lucide-react";
import { StudentCertificate } from "@/types/certificate";
import { formatCertificateNumber } from "@/lib/grading";
import { runBatchPreflightCheck } from "@/lib/preflight";
import { ExportRequest } from "@/components/ExportModal";

interface Step4DownloadProps {
  students: StudentCertificate[];
  sourceFilename: string | null;
  defaultBranch: string;
  onJumpToFix: (studentId: string) => void;
  onStartExport: (request: ExportRequest) => void;
}

export function Step4Download({
  students,
  sourceFilename,
  defaultBranch,
  onJumpToFix,
  onStartExport,
}: Step4DownloadProps) {
  const issues = useMemo(() => runBatchPreflightCheck(students), [students]);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warnCount = issues.filter((i) => i.severity === "warning").length;

  const cleanBatchBase = (sourceFilename || "SERTIFIKAT")
    .replace(/\.(xlsx|xls)$/i, "")
    .trim();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[var(--cc-fg)]">
          4. Cek Akhir &amp; Download
        </h2>
        <p className="mt-1 text-sm text-[var(--cc-fg-muted)]">
          Tinjau kesiapan data seluruh siswa sebelum mengunduh. Saat tombol download ditekan, setiap file akan diperiksa satu per satu sebelum unduhan dimulai.
        </p>
      </div>

      {/* Kartu 1: Hasil Pengecekan Data Inline */}
      <div className="cc-card p-6">
        {issues.length === 0 ? (
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00c758]/15 text-[#00c758]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--cc-fg)]">
                Semua {students.length} Sertifikat Lengkap &amp; Siap Dicetak
              </h3>
              <p className="mt-0.5 text-sm text-[var(--cc-fg-muted)]">
                Tidak ditemukan nomor EC kembar, kolom kosong, maupun selisih nilai. Silakan pilih format unduhan di bawah.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#edb200]/18 text-[#edb200]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--cc-fg)]">
                    Ditemukan {errorCount} Masalah &amp; {warnCount} Catatan
                  </h3>
                  <p className="text-xs text-[var(--cc-fg-muted)]">
                    Klik &ldquo;Perbaiki&rdquo; untuk langsung melompat ke data siswa yang bersangkutan di Langkah 2.
                  </p>
                </div>
              </div>
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  style={{
                    backgroundColor:
                      issue.severity === "error"
                        ? "var(--cc-badge-err-bg)"
                        : "var(--cc-badge-warn-bg)",
                    color:
                      issue.severity === "error"
                        ? "var(--cc-badge-err-fg)"
                        : "var(--cc-badge-warn-fg)",
                  }}
                  className="flex items-start justify-between gap-3 rounded-[8px] p-3"
                >
                  <div className="flex items-start gap-2.5">
                    {issue.severity === "error" ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div>
                      <p className="font-bold">
                        {issue.studentName}{" "}
                        <span className="font-normal opacity-80">
                          (Sheet: {issue.sheetName})
                        </span>
                      </p>
                      <p className="mt-0.5">{issue.message}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToFix(issue.studentId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-current/25 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[#423d38] transition hover:bg-white"
                  >
                    Perbaiki
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Kartu 2: Download Massal */}
      <div className="cc-card p-6">
        <h3 className="text-base font-bold text-[var(--cc-fg)]">
          Download Semua Sertifikat ({students.length} Siswa)
        </h3>
        <p className="mt-1 text-xs text-[var(--cc-fg-muted)]">
          Semua file dirender dalam resolusi cetak 300 DPI (3508×2480 px) dan diperiksa otomatis sebelum unduhan.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              onStartExport({
                kind: "batch-pdf",
                students,
                outputFilename: `SERTIFIKAT_${cleanBatchBase}_${defaultBranch}.pdf`,
                label: "PDF Massal",
              })
            }
            className="flex items-center justify-between gap-4 rounded-[12px] bg-[#fe6e00] p-5 text-left text-white shadow-xs transition hover:bg-[#ff6b00]"
          >
            <div className="space-y-1">
              <p className="text-base font-bold">Download Semua (.PDF)</p>
              <p className="text-xs text-white/85">
                1 file PDF berisi {students.length * 2} halaman (Depan &amp; Belakang) siap cetak
              </p>
            </div>
            <FileText className="h-8 w-8 shrink-0 opacity-90" />
          </button>

          <button
            type="button"
            onClick={() =>
              onStartExport({
                kind: "batch-zip",
                students,
                outputFilename: `SERTIFIKAT_${cleanBatchBase}_${defaultBranch}.zip`,
                label: "ZIP PNG 300 DPI",
              })
            }
            className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-soft)] p-5 text-left text-[var(--cc-fg)] transition hover:border-[#fe6e00]"
          >
            <div className="space-y-1">
              <p className="text-base font-bold">Download Semua (.ZIP PNG)</p>
              <p className="text-xs text-[var(--cc-fg-muted)]">
                Arsip ZIP berisi {students.length * 2} gambar PNG terpisah per siswa
              </p>
            </div>
            <Archive className="h-8 w-8 shrink-0 text-[#fe6e00]" />
          </button>
        </div>
      </div>

      {/* Kartu 3: Download Per Siswa */}
      <div className="cc-card overflow-hidden">
        <div className="border-b border-[var(--cc-border)] px-6 py-4">
          <h3 className="text-base font-bold text-[var(--cc-fg)]">
            Download Per Siswa
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr
                style={{
                  backgroundColor: "var(--cc-table-header-bg)",
                  color: "var(--cc-table-header-fg)",
                }}
                className="h-12 border-b border-[var(--cc-border)] text-xs font-semibold tracking-wider uppercase"
              >
                <th className="px-4">Nama Siswa</th>
                <th className="px-4">Nomor Sertifikat</th>
                <th className="px-4">Nama File</th>
                <th className="px-4 text-right">Unduh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cc-border)]">
              {students.map((s) => (
                <tr
                  key={s.id}
                  className="transition hover:bg-[var(--cc-surface-soft)]/50"
                >
                  <td className="px-4 py-3 font-semibold text-[var(--cc-fg)]">
                    {s.fullName || s.sheetName}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--cc-fg-muted)]">
                    {formatCertificateNumber(s)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--cc-fg-muted)]">
                    {s.fileBaseName} 1 &amp; 2
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onStartExport({
                            kind: "single-png",
                            students: [s],
                            outputFilename: `${s.fileBaseName || "SERTIFIKAT"}.png`,
                            label: `PNG (${s.fullName})`,
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-2.5 text-xs font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PNG
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onStartExport({
                            kind: "single-pdf",
                            students: [s],
                            outputFilename: `${s.fileBaseName || "SERTIFIKAT"}.pdf`,
                            label: `PDF (${s.fullName})`,
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[6px] bg-[#fe6e00] px-2.5 text-xs font-semibold text-white hover:bg-[#ff6b00]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
