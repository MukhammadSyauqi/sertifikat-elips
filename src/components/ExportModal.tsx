"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  X,
} from "lucide-react";
import { BranchProfile, StudentCertificate } from "@/types/certificate";
import {
  assemblePdfFromVerified,
  assembleZipFromVerified,
  renderAndVerifyStudent,
  triggerDownload,
  VerifiedStudentRender,
} from "@/lib/exporter";

export type ExportJobKind = "batch-pdf" | "batch-zip" | "single-pdf" | "single-png";

export interface ExportRequest {
  kind: ExportJobKind;
  students: StudentCertificate[];
  outputFilename: string;
  label: string;
}

interface ExportModalProps {
  request: ExportRequest | null;
  allStudents: StudentCertificate[];
  branches: BranchProfile[];
  onClose: () => void;
  onJumpToFix: (studentId: string) => void;
}

interface StudentCheckItem {
  studentId: string;
  studentName: string;
  fileBaseName: string;
  status: "pending" | "checking" | "ok" | "warning" | "error";
  detail: string;
  errors: string[];
  warnings: string[];
}

export function ExportModal({
  request,
  allStudents,
  branches,
  onClose,
  onJumpToFix,
}: ExportModalProps) {
  const [phase, setPhase] = useState<
    "processing" | "review" | "downloaded" | "failed"
  >("processing");
  const [items, setItems] = useState<StudentCheckItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const verifiedRef = useRef<VerifiedStudentRender[]>([]);
  const packagedBlobRef = useRef<Blob | null>(null);

  const executeDownloadFromVerified = async (
    req: ExportRequest,
    verified: VerifiedStudentRender[]
  ) => {
    if (req.kind === "single-png" && verified.length > 0) {
      const first = verified[0];
      const base = first.student.fileBaseName.trim() || "SERTIFIKAT";
      triggerDownload(first.frontBlob, `${base} 1.png`);
      await new Promise((r) => setTimeout(r, 250));
      triggerDownload(first.backBlob, `${base} 2.png`);
      return;
    }

    let blob = packagedBlobRef.current;
    if (!blob) {
      blob =
        req.kind === "batch-zip"
          ? await assembleZipFromVerified(verified)
          : await assemblePdfFromVerified(verified);
      packagedBlobRef.current = blob;
    }
    triggerDownload(blob, req.outputFilename);
  };

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    verifiedRef.current = [];
    packagedBlobRef.current = null;

    const initialList: StudentCheckItem[] = request.students.map((s) => ({
      studentId: s.id,
      studentName: s.fullName || s.sheetName,
      fileBaseName: s.fileBaseName || "SERTIFIKAT",
      status: "pending",
      detail: "Menunggu giliran pemeriksaan...",
      errors: [],
      warnings: [],
    }));
    setItems(initialList);
    setCurrentIdx(0);
    setPhase("processing");
    setErrorMsg(null);

    const runPipeline = async () => {
      try {
        const renderedList: VerifiedStudentRender[] = [];

        for (let i = 0; i < request.students.length; i++) {
          if (cancelled) return;
          const s = request.students[i];
          setCurrentIdx(i + 1);

          setItems((prev) =>
            prev.map((it, idx) =>
              idx === i
                ? {
                    ...it,
                    status: "checking",
                    detail: "Memeriksa data & merender 3508×2480 px...",
                  }
                : it
            )
          );

          // Let UI paint active status smoothly before heavy canvas render
          await new Promise((r) => setTimeout(r, 30));
          if (cancelled) return;

          const result = await renderAndVerifyStudent(s, allStudents, branches);
          renderedList.push(result);

          const frontKb = Math.round(result.frontBlob.size / 1024);
          const backKb = Math.round(result.backBlob.size / 1024);
          const status: StudentCheckItem["status"] =
            result.errors.length > 0
              ? "error"
              : result.warnings.length > 0
                ? "warning"
                : "ok";

          const detail =
            status === "ok"
              ? `Sesuai • ${s.fileBaseName} 1.png (${frontKb} KB) & 2.png (${backKb} KB) • 3508×2480 px`
              : `${result.errors.length} error, ${result.warnings.length} catatan`;

          setItems((prev) =>
            prev.map((it, idx) =>
              idx === i
                ? {
                    ...it,
                    status,
                    detail,
                    errors: result.errors,
                    warnings: result.warnings,
                  }
                : it
            )
          );
        }

        if (cancelled) return;
        verifiedRef.current = renderedList;

        // Pre-package batch files so user download is instant
        if (request.kind === "batch-zip") {
          packagedBlobRef.current = await assembleZipFromVerified(renderedList);
        } else if (
          request.kind === "batch-pdf" ||
          request.kind === "single-pdf"
        ) {
          packagedBlobRef.current = await assemblePdfFromVerified(renderedList);
        }

        if (cancelled) return;

        const hasAnyIssue = renderedList.some(
          (r) => r.errors.length > 0 || r.warnings.length > 0
        );

        if (hasAnyIssue) {
          setPhase("review");
        } else {
          await executeDownloadFromVerified(request, renderedList);
          if (!cancelled) setPhase("downloaded");
        }
      } catch (err) {
        if (!cancelled) {
          setPhase("failed");
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat merender atau menyusun file."
          );
        }
      }
    };

    runPipeline();
    return () => {
      cancelled = true;
    };
  }, [request, allStudents, branches]);

  if (!request) return null;

  const total = request.students.length;
  const okCount = items.filter((i) => i.status === "ok").length;
  const warnCount = items.filter((i) => i.status === "warning").length;
  const errCount = items.filter((i) => i.status === "error").length;
  const progressPct = total > 0 ? Math.round((currentIdx / total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        style={{ boxShadow: "var(--cc-shadow-dialog)" }}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cc-border)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#fe6e00]/12 text-[#fe6e00]">
              {phase === "processing" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : phase === "downloaded" ? (
                <CheckCircle2 className="h-5 w-5 text-[#00c758]" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-[#edb200]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--cc-fg)]">
                Proses Export &amp; Pemeriksaan File ({request.label})
              </h2>
              <p className="text-xs text-[var(--cc-fg-muted)]">
                {phase === "processing" &&
                  `Memeriksa dan merender file ${currentIdx} dari ${total}...`}
                {phase === "review" &&
                  "Pemeriksaan selesai. Ditemukan catatan pada beberapa file sebelum diunduh."}
                {phase === "downloaded" &&
                  `Semua ${total} sertifikat lolos verifikasi dan mulai diunduh.`}
                {phase === "failed" && "Proses export mengalami kendala."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={phase === "processing"}
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)] disabled:opacity-40"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress Bar & Summary */}
        <div className="space-y-3 border-b border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-4">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[var(--cc-fg)]">
              Progres Verifikasi ({currentIdx}/{total})
            </span>
            <span className="font-mono text-[#fe6e00]">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-[#fe6e00] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold">
            <span
              style={{
                backgroundColor: "var(--cc-badge-ok-bg)",
                color: "var(--cc-badge-ok-fg)",
              }}
              className="rounded-full px-2.5 py-0.5"
            >
              {okCount} Sesuai
            </span>
            {warnCount > 0 && (
              <span
                style={{
                  backgroundColor: "var(--cc-badge-warn-bg)",
                  color: "var(--cc-badge-warn-fg)",
                }}
                className="rounded-full px-2.5 py-0.5"
              >
                {warnCount} Catatan
              </span>
            )}
            {errCount > 0 && (
              <span
                style={{
                  backgroundColor: "var(--cc-badge-err-bg)",
                  color: "var(--cc-badge-err-fg)",
                }}
                className="rounded-full px-2.5 py-0.5"
              >
                {errCount} Bermasalah
              </span>
            )}
          </div>
        </div>

        {/* Per-File Verification List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-6 text-xs">
          {errorMsg && (
            <div
              style={{
                backgroundColor: "var(--cc-badge-err-bg)",
                color: "var(--cc-badge-err-fg)",
              }}
              className="rounded-[8px] p-3.5 font-semibold"
            >
              {errorMsg}
            </div>
          )}

          {items.map((item) => (
            <div
              key={item.studentId}
              className="rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {item.status === "pending" && (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cc-fg-muted)]" />
                  )}
                  {item.status === "checking" && (
                    <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#fe6e00]" />
                  )}
                  {item.status === "ok" && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00c758]" />
                  )}
                  {item.status === "warning" && (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#edb200]" />
                  )}
                  {item.status === "error" && (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#fb2c36]" />
                  )}

                  <div className="min-w-0">
                    <p className="font-bold text-[var(--cc-fg)]">
                      {item.studentName}{" "}
                      <span className="font-mono font-normal text-[var(--cc-fg-muted)]">
                        ({item.fileBaseName} 1 &amp; 2)
                      </span>
                    </p>
                    <p className="mt-0.5 text-[var(--cc-fg-muted)]">
                      {item.detail}
                    </p>

                    {item.errors.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[#fb2c36]">
                        {item.errors.map((e, i) => (
                          <li key={i}>• {e}</li>
                        ))}
                      </ul>
                    )}

                    {item.warnings.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[var(--cc-badge-warn-fg)]">
                        {item.warnings.map((w, i) => (
                          <li key={i}>• {w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {(item.status === "error" || item.status === "warning") &&
                  phase !== "processing" && (
                    <button
                      type="button"
                      onClick={() => onJumpToFix(item.studentId)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-2.5 py-1 font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                    >
                      Perbaiki
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-3.5 text-xs">
          {phase === "processing" ? (
            <p className="font-medium text-[var(--cc-fg-muted)]">
              Mohon tunggu hingga seluruh file selesai diperiksa...
            </p>
          ) : phase === "review" ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 items-center rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-4 font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface)]"
              >
                Kembali Perbaiki
              </button>
              <button
                type="button"
                onClick={async () => {
                  await executeDownloadFromVerified(
                    request,
                    verifiedRef.current
                  );
                  setPhase("downloaded");
                }}
                className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#fe6e00] px-5 font-semibold text-white transition hover:bg-[#ff6b00]"
              >
                <Download className="h-4 w-4" />
                Tetap Download File
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 items-center rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-4 font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface)]"
              >
                Tutup
              </button>
              {phase === "downloaded" && (
                <button
                  type="button"
                  onClick={() =>
                    executeDownloadFromVerified(request, verifiedRef.current)
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#fe6e00] px-5 font-semibold text-white transition hover:bg-[#ff6b00]"
                >
                  <Download className="h-4 w-4" />
                  Download Ulang
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
