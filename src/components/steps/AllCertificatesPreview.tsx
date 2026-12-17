"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Image as ImageIcon, Loader2, Search } from "lucide-react";
import { BranchProfile, StudentCertificate } from "@/types/certificate";
import { getBranchProfile } from "@/lib/branches";
import {
  CERT_HEIGHT,
  CERT_WIDTH,
  renderBackPage,
  renderFrontPage,
} from "@/lib/certificate-renderer";
import { formatCertificateNumber } from "@/lib/grading";

interface AllCertificatesPreviewProps {
  students: StudentCertificate[];
  branches: BranchProfile[];
  activeSide: "both" | "front" | "back";
  onFocusStudent: (studentId: string) => void;
}

interface RenderedThumbPair {
  frontUrl: string;
  backUrl: string;
}

const THUMB_W = 1200;
const THUMB_H = Math.round((THUMB_W * CERT_HEIGHT) / CERT_WIDTH); // 848 px (exact 3508:2480 ratio)

function drawScaledThumb(
  sourceCanvas: HTMLCanvasElement,
  thumbCanvas: HTMLCanvasElement,
  thumbCtx: CanvasRenderingContext2D
): string {
  thumbCtx.clearRect(0, 0, thumbCanvas.width, thumbCanvas.height);
  thumbCtx.drawImage(
    sourceCanvas,
    0,
    0,
    thumbCanvas.width,
    thumbCanvas.height
  );
  return thumbCanvas.toDataURL("image/jpeg", 0.9);
}

export function AllCertificatesPreview({
  students,
  branches,
  activeSide,
  onFocusStudent,
}: AllCertificatesPreviewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [thumbs, setThumbs] = useState<Record<string, RenderedThumbPair>>({});
  const [renderedCount, setRenderedCount] = useState(0);
  const [isRendering, setIsRendering] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.sheetName.toLowerCase().includes(q) ||
        s.ecNumber.toLowerCase().includes(q) ||
        s.courseName.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  // Sequentially render all certificates onto shared offscreen canvases so memory stays low
  useEffect(() => {
    let cancelled = false;
    setThumbs({});
    setRenderedCount(0);

    if (students.length === 0) {
      setIsRendering(false);
      return;
    }

    const renderAllSequentially = async () => {
      setIsRendering(true);
      const frontCanvas = document.createElement("canvas");
      const backCanvas = document.createElement("canvas");
      const thumbCanvas = document.createElement("canvas");
      thumbCanvas.width = THUMB_W;
      thumbCanvas.height = THUMB_H;
      const thumbCtx = thumbCanvas.getContext("2d");
      if (!thumbCtx) {
        setIsRendering(false);
        return;
      }

      for (let i = 0; i < students.length; i++) {
        if (cancelled) return;
        const student = students[i];
        const branch = getBranchProfile(branches, student.branchCode);

        await renderFrontPage(frontCanvas, student, branch);
        if (cancelled) return;
        const frontUrl = drawScaledThumb(frontCanvas, thumbCanvas, thumbCtx);

        await renderBackPage(backCanvas, student, branch);
        if (cancelled) return;
        const backUrl = drawScaledThumb(backCanvas, thumbCanvas, thumbCtx);

        setThumbs((prev) => ({
          ...prev,
          [student.id]: { frontUrl, backUrl },
        }));
        setRenderedCount(i + 1);

        // Yield to main thread so scrolling and UI interactions remain smooth
        await new Promise((r) => setTimeout(r, 10));
      }

      if (!cancelled) {
        setIsRendering(false);
      }
    };

    renderAllSequentially();
    return () => {
      cancelled = true;
    };
  }, [students, branches]);

  return (
    <div className="space-y-5">
      {/* Search & Render Status Bar */}
      <div className="cc-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-[var(--cc-fg-muted)]" />
          <input
            type="text"
            placeholder="Cari sertifikat siswa, nomor EC, atau kursus..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="cc-input h-9 w-full pr-3 pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-[var(--cc-fg-muted)]">
          {isRendering ? (
            <span className="inline-flex items-center gap-2 text-[#fe6e00]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Menyiapkan preview {renderedCount} / {students.length} siswa...
            </span>
          ) : (
            <span>
              Menampilkan {filteredStudents.length} dari {students.length} sertifikat
            </span>
          )}
        </div>
      </div>

      {/* Certificates List */}
      {filteredStudents.length === 0 ? (
        <div className="cc-card p-10 text-center text-sm text-[var(--cc-fg-muted)]">
          Tidak ada sertifikat yang cocok dengan pencarian Anda.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredStudents.map((student) => {
            const globalIdx = students.findIndex((s) => s.id === student.id);
            const pair = thumbs[student.id];

            return (
              <div key={student.id} className="cc-card overflow-hidden">
                {/* Student Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fe6e00] text-xs font-bold text-white">
                      {globalIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[var(--cc-fg)]">
                        {student.fullName || student.sheetName}
                      </h3>
                      <p className="truncate font-mono text-[11px] text-[var(--cc-fg-muted)]">
                        {formatCertificateNumber(student)} • {student.courseName} ({student.predicate})
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      style={{
                        backgroundColor: student.photoDataUrl
                          ? "var(--cc-badge-ok-bg)"
                          : "var(--cc-badge-neutral-bg)",
                        color: student.photoDataUrl
                          ? "var(--cc-badge-ok-fg)"
                          : "var(--cc-badge-neutral-fg)",
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <ImageIcon className="h-3 w-3" />
                      {student.photoDataUrl ? "Pas Foto Terpasang" : "Kotak Polos"}
                    </span>

                    <button
                      type="button"
                      onClick={() => onFocusStudent(student.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-[6px] bg-[#fe6e00] px-3 text-xs font-semibold text-white transition hover:bg-[#ff6b00]"
                    >
                      Lihat &amp; Edit Satu per Satu
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Certificate Previews */}
                <div className="p-4 sm:p-5">
                  <div
                    className={`grid gap-4 ${
                      activeSide === "both"
                        ? "grid-cols-1 md:grid-cols-2"
                        : "mx-auto max-w-3xl grid-cols-1"
                    }`}
                  >
                    {(activeSide === "both" || activeSide === "front") && (
                      <button
                        type="button"
                        onClick={() => onFocusStudent(student.id)}
                        className="group space-y-1.5 text-left"
                        title="Klik untuk membuka tampilan detail & edit siswa ini"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[var(--cc-fg-muted)]">
                          <span>Halaman 1 (Depan)</span>
                          <span className="font-mono text-[11px]">
                            {student.fileBaseName} 1.png
                          </span>
                        </div>
                        <div className="relative aspect-[3508/2480] w-full overflow-hidden rounded-[8px] border border-[var(--cc-border-strong)] bg-white shadow-sm transition group-hover:border-[#fe6e00] group-hover:ring-2 group-hover:ring-[#fe6e00]/40">
                          {pair ? (
                            <img
                              src={pair.frontUrl}
                              alt={`Sertifikat Depan - ${student.fullName}`}
                              className="block h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-[var(--cc-surface-soft)] text-xs text-[var(--cc-fg-muted)]">
                              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#fe6e00]" />
                              Merender halaman depan...
                            </div>
                          )}
                        </div>
                      </button>
                    )}

                    {(activeSide === "both" || activeSide === "back") && (
                      <button
                        type="button"
                        onClick={() => onFocusStudent(student.id)}
                        className="group space-y-1.5 text-left"
                        title="Klik untuk membuka tampilan detail & edit siswa ini"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[var(--cc-fg-muted)]">
                          <span>Halaman 2 (Transkrip)</span>
                          <span className="font-mono text-[11px]">
                            {student.fileBaseName} 2.png
                          </span>
                        </div>
                        <div className="relative aspect-[3508/2480] w-full overflow-hidden rounded-[8px] border border-[var(--cc-border-strong)] bg-white shadow-sm transition group-hover:border-[#fe6e00] group-hover:ring-2 group-hover:ring-[#fe6e00]/40">
                          {pair ? (
                            <img
                              src={pair.backUrl}
                              alt={`Transkrip Belakang - ${student.fullName}`}
                              className="block h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-[var(--cc-surface-soft)] text-xs text-[var(--cc-fg-muted)]">
                              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#fe6e00]" />
                              Merender transkrip...
                            </div>
                          )}
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
