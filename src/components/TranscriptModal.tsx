"use client";

import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Code,
  Italic,
  ListOrdered,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  StudentCertificate,
  TranscriptRow,
  TranscriptRowKind,
} from "@/types/certificate";
import {
  formatIndonesianDecimal,
  recomputeTranscriptMetrics,
} from "@/lib/grading";

interface TranscriptModalProps {
  open: boolean;
  student: StudentCertificate | null;
  onClose: () => void;
  onChange: (updated: StudentCertificate) => void;
}

function tidyTextPreserveIndent(raw: string): string {
  return raw
    .split("\n")
    .map((line) => {
      const lead = line.match(/^(\s*)/)?.[1] ?? "";
      const body = line.slice(lead.length).replace(/\s+/g, " ").trim();
      // Preserve up to 4 spaces of bullet indent if present
      const normalizedLead = lead.length >= 2 ? "    " : "";
      return body ? `${normalizedLead}${body}` : "";
    })
    .filter((line, idx, arr) => line !== "" || (idx > 0 && idx < arr.length - 1))
    .join("\n");
}

export function TranscriptModal({
  open,
  student,
  onClose,
  onChange,
}: TranscriptModalProps) {
  if (!open || !student) return null;

  const applyRows = (nextRows: TranscriptRow[]) => {
    const metrics = recomputeTranscriptMetrics(nextRows);
    onChange({
      ...student,
      transcriptRows: metrics.rows,
      averageScore: metrics.averageScore,
      averageGrade: metrics.averageGrade,
      predicate: metrics.predicate,
      durationHours: metrics.totalJp,
    });
  };

  const updateRow = (idx: number, patch: Partial<TranscriptRow>) => {
    const next = student.transcriptRows.map((r, i) =>
      i === idx
        ? {
            ...r,
            ...patch,
            ...(patch.materi !== undefined || patch.materiStyle !== undefined
              ? { materiRuns: undefined }
              : {}),
          }
        : r
    );
    applyRows(next);
  };

  const changeRowKind = (idx: number, kind: TranscriptRowKind) => {
    const row = student.transcriptRows[idx];
    if (!row || row.kind === kind) return;
    if (kind === "spacer") {
      updateRow(idx, {
        kind,
        materi: "",
        nilai: null,
        keterangan: "",
        jp: null,
      });
    } else if (kind === "section") {
      updateRow(idx, {
        kind,
        materi: (row.materi || "SUB MATERI BARU").toUpperCase(),
        nilai: null,
        keterangan: "",
        jp: null,
      });
    } else {
      updateRow(idx, {
        kind,
        materi: row.materi || "Materi Baru",
        nilai: row.nilai ?? 90,
        keterangan: row.keterangan || "AB",
        jp: row.jp ?? 2,
      });
    }
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= student.transcriptRows.length) return;
    const next = [...student.transcriptRows];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    applyRows(next);
  };

  const deleteRow = (idx: number) => {
    applyRows(student.transcriptRows.filter((_, i) => i !== idx));
  };

  const addRow = (kind: TranscriptRowKind) => {
    const newRow: TranscriptRow =
      kind === "section"
        ? {
            id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "section",
            materi: "SUB MATERI BARU",
            nilai: null,
            keterangan: "",
            jp: null,
          }
        : kind === "spacer"
          ? {
              id: `spc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "spacer",
              materi: "",
              nilai: null,
              keterangan: "",
              jp: null,
            }
          : {
              id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "item",
              materi: "Materi Baru",
              nilai: 90,
              keterangan: "AB",
              jp: 2,
            };
    applyRows([...student.transcriptRows, newRow]);
  };

  const handleTidySpacingAndCase = () => {
    const next = student.transcriptRows
      .filter((r) => r.kind !== "item" || r.materi.trim().length > 0)
      .map((r) => {
        if (r.kind === "spacer") return r;
        if (r.kind === "section") {
          return {
            ...r,
            materi: r.materi.replace(/\s+/g, " ").trim().toUpperCase(),
            materiRuns: undefined,
          };
        }
        return {
          ...r,
          materi: tidyTextPreserveIndent(r.materi),
          materiRuns: undefined,
        };
      });
    applyRows(next);
  };

  const handleAutoNumberItems = () => {
    let counter = 1;
    const next = student.transcriptRows.map((r) => {
      if (r.kind === "section") {
        counter = 1;
        return r;
      }
      if (r.kind !== "item") return r;
      // Skip sub-bullet lines starting with whitespace or "-"
      if (/^\s*[-•*]/.test(r.materi)) return r;
      const stripped = r.materi.replace(/^\s*\d+[.)]?\s*/, "").trim();
      const numbered = `${counter}. ${stripped}`;
      counter += 1;
      return {
        ...r,
        materi: numbered,
        materiRuns: undefined,
      };
    });
    applyRows(next);
  };

  const toggleStyleFlag = (
    idx: number,
    flag: "bold" | "italic" | "courier"
  ) => {
    const row = student.transcriptRows[idx];
    if (!row || row.kind !== "item") return;
    const current = row.materiStyle ?? {
      fontFamily: "Times New Roman",
      fontSizePt: 12,
      bold: false,
      italic: false,
    };
    if (flag === "bold") {
      updateRow(idx, {
        materiStyle: { ...current, bold: !current.bold },
      });
    } else if (flag === "italic") {
      updateRow(idx, {
        materiStyle: { ...current, italic: !current.italic },
      });
    } else {
      const isCourier = current.fontFamily.toLowerCase().includes("courier");
      updateRow(idx, {
        materiStyle: {
          ...current,
          fontFamily: isCourier ? "Times New Roman" : "Courier New",
        },
      });
    }
  };

  const itemCount = student.transcriptRows.filter(
    (r) => r.kind === "item"
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        style={{ boxShadow: "var(--cc-shadow-dialog)" }}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[12px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cc-border)] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--cc-fg)]">
              Edit &amp; Rapikan Tabel Transkrip
            </h2>
            <p className="text-xs text-[var(--cc-fg-muted)]">
              Siswa: <strong className="text-[var(--cc-fg)]">{student.fullName}</strong> •{" "}
              {itemCount} materi • Rata-rata{" "}
              <strong className="text-[#fe6e00]">
                {formatIndonesianDecimal(student.averageScore, 2)} ({student.averageGrade})
              </strong>{" "}
              • Total <strong>{student.durationHours} JP</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-2 text-[var(--cc-fg-muted)] transition hover:bg-[var(--cc-surface-soft)] hover:text-[var(--cc-fg)]"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar Format & Tambah Baris */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTidySpacingAndCase}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3 text-xs font-semibold text-[var(--cc-fg)] transition hover:border-[#fe6e00] hover:text-[#fe6e00]"
              title="Bersihkan spasi berlebih & rapikan huruf kapital Sub-Judul"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#fe6e00]" />
              Rapikan Spasi &amp; Judul
            </button>
            <button
              type="button"
              onClick={handleAutoNumberItems}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3 text-xs font-semibold text-[var(--cc-fg)] transition hover:border-[#fe6e00] hover:text-[#fe6e00]"
              title="Beri penomoran urut (1., 2., 3.) di setiap bagian"
            >
              <ListOrdered className="h-3.5 w-3.5 text-[#fe6e00]" />
              Urutkan Nomor
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addRow("item")}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] bg-[#fe6e00] px-3 text-xs font-semibold text-white transition hover:bg-[#ff6b00]"
            >
              <Plus className="h-3.5 w-3.5" />
              Baris Materi
            </button>
            <button
              type="button"
              onClick={() => addRow("section")}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3 text-xs font-semibold text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Sub-Judul
            </button>
            <button
              type="button"
              onClick={() => addRow("spacer")}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3 text-xs font-semibold text-[var(--cc-fg-muted)] transition hover:bg-[var(--cc-surface)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Pemisah
            </button>
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-auto p-6">
          {student.transcriptRows.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--cc-border-strong)] py-12 text-center text-sm text-[var(--cc-fg-muted)]">
              Belum ada baris transkrip. Klik &ldquo;+ Baris Materi&rdquo; untuk menambahkan.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-[var(--cc-border)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr
                    style={{
                      backgroundColor: "var(--cc-table-header-bg)",
                      color: "var(--cc-table-header-fg)",
                    }}
                    className="h-12 border-b border-[var(--cc-border)] text-xs font-semibold tracking-wider uppercase"
                  >
                    <th className="w-28 px-3">Tipe</th>
                    <th className="px-3">Materi</th>
                    <th className="w-20 px-2 text-center">Nilai</th>
                    <th className="w-16 px-2 text-center">Huruf</th>
                    <th className="w-16 px-2 text-center">JP</th>
                    <th className="w-24 px-2 text-center">Format</th>
                    <th className="w-24 px-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cc-border)]">
                  {student.transcriptRows.map((row, idx) => {
                    const isSection = row.kind === "section";
                    const isSpacer = row.kind === "spacer";
                    const isBold = Boolean(row.materiStyle?.bold);
                    const isItalic = Boolean(row.materiStyle?.italic);
                    const isCourier = Boolean(
                      row.materiStyle?.fontFamily
                        ?.toLowerCase()
                        .includes("courier")
                    );

                    return (
                      <tr
                        key={row.id}
                        style={{
                          backgroundColor: isSection
                            ? "rgba(254, 110, 0, 0.04)"
                            : isSpacer
                              ? "var(--cc-surface-soft)"
                              : "transparent",
                        }}
                        className="align-top"
                      >
                        <td className="px-2 py-2">
                          <select
                            value={row.kind}
                            onChange={(e) =>
                              changeRowKind(
                                idx,
                                e.target.value as TranscriptRowKind
                              )
                            }
                            className="cc-input h-8 w-full px-2 text-xs font-medium"
                          >
                            <option value="item">Materi</option>
                            <option value="section">Sub-Judul</option>
                            <option value="spacer">Pemisah</option>
                          </select>
                        </td>

                        <td className="px-2 py-2">
                          {isSpacer ? (
                            <p className="py-1.5 text-xs italic text-[var(--cc-fg-muted)]">
                              (Baris spasi pemisah antar bagian)
                            </p>
                          ) : (
                            <textarea
                              rows={row.materi.includes("\n") ? 3 : 1}
                              value={row.materi}
                              onChange={(e) =>
                                updateRow(idx, { materi: e.target.value })
                              }
                              className={`cc-input w-full px-2.5 py-1.5 text-xs ${
                                isSection ? "font-bold uppercase" : ""
                              } ${isCourier ? "font-mono" : ""}`}
                            />
                          )}
                        </td>

                        <td className="px-2 py-2">
                          {row.kind === "item" && (
                            <input
                              type="number"
                              min={0}
                              value={row.nilai ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  updateRow(idx, { nilai: null });
                                  return;
                                }
                                const parsed = Number(raw);
                                if (Number.isFinite(parsed)) {
                                  updateRow(idx, { nilai: Math.max(0, parsed) });
                                }
                              }}
                              className="cc-input h-8 w-full px-2 text-center text-xs"
                            />
                          )}
                        </td>

                        <td className="px-2 py-2 text-center">
                          {row.kind === "item" && (
                            <span
                              style={{
                                backgroundColor: "var(--cc-badge-neutral-bg)",
                                color: "var(--cc-badge-neutral-fg)",
                              }}
                              className="inline-flex h-8 min-w-10 items-center justify-center rounded-[6px] px-2 text-xs font-bold"
                            >
                              {row.keterangan || "-"}
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2">
                          {row.kind === "item" && (
                            <input
                              type="number"
                              min={0}
                              value={row.jp ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  updateRow(idx, { jp: null });
                                  return;
                                }
                                const parsed = Number(raw);
                                if (Number.isFinite(parsed)) {
                                  updateRow(idx, { jp: Math.max(0, parsed) });
                                }
                              }}
                              className="cc-input h-8 w-full px-2 text-center text-xs"
                            />
                          )}
                        </td>

                        <td className="px-2 py-2">
                          {row.kind === "item" && (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleStyleFlag(idx, "bold")}
                                className={`flex h-7 w-7 items-center justify-center rounded-[4px] border text-xs transition ${
                                  isBold
                                    ? "border-[#fe6e00] bg-[#fe6e00] text-white"
                                    : "border-[var(--cc-border)] text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
                                }`}
                                title="Tebal (Bold)"
                              >
                                <Bold className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleStyleFlag(idx, "italic")}
                                className={`flex h-7 w-7 items-center justify-center rounded-[4px] border text-xs transition ${
                                  isItalic
                                    ? "border-[#fe6e00] bg-[#fe6e00] text-white"
                                    : "border-[var(--cc-border)] text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
                                }`}
                                title="Miring (Italic)"
                              >
                                <Italic className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleStyleFlag(idx, "courier")}
                                className={`flex h-7 w-7 items-center justify-center rounded-[4px] border text-xs transition ${
                                  isCourier
                                    ? "border-[#fe6e00] bg-[#fe6e00] text-white"
                                    : "border-[var(--cc-border)] text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
                                }`}
                                title="Font Kode (Courier New)"
                              >
                                <Code className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="px-2 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => moveRow(idx, -1)}
                              disabled={idx === 0}
                              className="rounded-[4px] p-1.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)] disabled:opacity-30"
                              title="Geser naik"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRow(idx, 1)}
                              disabled={
                                idx === student.transcriptRows.length - 1
                              }
                              className="rounded-[4px] p-1.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)] disabled:opacity-30"
                              title="Geser turun"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRow(idx)}
                              className="rounded-[4px] p-1.5 text-[#fb2c36] hover:bg-[#fb2c36]/10"
                              title="Hapus baris"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-3.5">
          <p className="text-xs text-[var(--cc-fg-muted)]">
            Perubahan tersimpan otomatis dan langsung diperbarui pada preview sertifikat.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-[6px] bg-[#fe6e00] px-5 text-sm font-medium text-white transition hover:bg-[#ff6b00]"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
