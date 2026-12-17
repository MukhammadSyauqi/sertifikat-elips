"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Sparkles,
  TableProperties,
  Trash2,
} from "lucide-react";
import {
  BranchProfile,
  CourseCodeRule,
  StudentCertificate,
} from "@/types/certificate";
import { buildExpirySentence } from "@/lib/dates";
import {
  abbreviateLongName,
  formatCertificateNumber,
  formatIndonesianDecimal,
  formatIndonesianNameWithDegrees,
} from "@/lib/grading";

interface Step2EditDataProps {
  students: StudentCertificate[];
  selectedId: string;
  branches: BranchProfile[];
  courseRules: CourseCodeRule[];
  onSelectStudent: (id: string) => void;
  onUpdateStudent: (updated: StudentCertificate) => void;
  onAddManualStudent: () => void;
  onDeleteStudent: (id: string) => void;
  onOpenAiModal: () => void;
  onOpenTranscriptModal: () => void;
}

const MONTH_OPTIONS = [
  { value: 1, label: "1 - Januari (I)" },
  { value: 2, label: "2 - Februari (II)" },
  { value: 3, label: "3 - Maret (III)" },
  { value: 4, label: "4 - April (IV)" },
  { value: 5, label: "5 - Mei (V)" },
  { value: 6, label: "6 - Juni (VI)" },
  { value: 7, label: "7 - Juli (VII)" },
  { value: 8, label: "8 - Agustus (VIII)" },
  { value: 9, label: "9 - September (IX)" },
  { value: 10, label: "10 - Oktober (X)" },
  { value: 11, label: "11 - November (XI)" },
  { value: 12, label: "12 - Desember (XII)" },
];

function studentNeedsAttention(s: StudentCertificate): boolean {
  const itemCount = s.transcriptRows.filter((r) => r.kind === "item").length;
  return (
    s.warnings.length > 0 ||
    !s.fullName.trim() ||
    s.fullName.trim() === "Nama Siswa Baru" ||
    !s.ecNumber.trim() ||
    !s.courseName.trim() ||
    itemCount === 0
  );
}

export function Step2EditData({
  students,
  selectedId,
  branches,
  courseRules,
  onSelectStudent,
  onUpdateStudent,
  onAddManualStudent,
  onDeleteStudent,
  onOpenAiModal,
  onOpenTranscriptModal,
}: Step2EditDataProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? students[0] ?? null,
    [students, selectedId]
  );

  const attentionCount = useMemo(
    () => students.filter(studentNeedsAttention).length,
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (onlyAttention && !studentNeedsAttention(s)) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.sheetName.toLowerCase().includes(q) ||
        s.ecNumber.toLowerCase().includes(q) ||
        s.courseName.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, onlyAttention]);

  if (!activeStudent) return null;

  const patchStudent = (patch: Partial<StudentCertificate>) => {
    onUpdateStudent({ ...activeStudent, ...patch });
  };

  const itemCount = activeStudent.transcriptRows.filter(
    (r) => r.kind === "item"
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--cc-fg)]">
            2. Periksa Data &amp; Nilai Siswa
          </h2>
          <p className="mt-1 text-sm text-[var(--cc-fg-muted)]">
            Pilih siswa di sisi kiri untuk memeriksa data sertifikat, atau klik tombol khusus untuk mengedit tabel transkrip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {attentionCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyAttention((v) => !v)}
              style={{
                backgroundColor: onlyAttention
                  ? "var(--cc-primary)"
                  : "var(--cc-badge-warn-bg)",
                color: onlyAttention ? "#ffffff" : "var(--cc-badge-warn-fg)",
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-[6px] px-3.5 text-xs font-semibold transition"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {onlyAttention
                ? "Tampilkan Semua Siswa"
                : `Filter Perlu Dicek (${attentionCount})`}
            </button>
          )}

          <button
            type="button"
            onClick={onAddManualStudent}
            className="inline-flex h-10 items-center gap-1.5 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3.5 text-xs font-semibold text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)]"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </button>

          <button
            type="button"
            onClick={onOpenAiModal}
            className="inline-flex h-10 items-center gap-1.5 rounded-[6px] border border-[#fe6e00]/40 bg-[#fe6e00]/10 px-4 text-xs font-semibold text-[#fe6e00] transition hover:bg-[#fe6e00]/20"
            title="Cek typo materi & tebak kode kursus baru dengan AI"
          >
            <Sparkles className="h-4 w-4" />
            Rapikan dengan AI
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace: Left Student List + Right Certificate Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[290px_1fr]">
        {/* Left: Student List */}
        <aside className="cc-card flex max-h-[680px] flex-col overflow-hidden">
          <div className="border-b border-[var(--cc-border)] p-4">
            <div className="relative">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-[var(--cc-fg-muted)]" />
              <input
                type="text"
                placeholder="Cari nama, EC, atau materi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="cc-input h-9 w-full pr-3 pl-9 text-xs"
              />
            </div>
            <p className="mt-2.5 text-xs font-medium text-[var(--cc-fg-muted)]">
              Menampilkan {filteredStudents.length} dari {students.length} siswa
            </p>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {filteredStudents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--cc-fg-muted)]">
                Tidak ada siswa yang cocok dengan pencarian.
              </p>
            ) : (
              filteredStudents.map((s) => {
                const isActive = activeStudent.id === s.id;
                const needsCheck = studentNeedsAttention(s);

                return (
                  <div
                    key={s.id}
                    onClick={() => onSelectStudent(s.id)}
                    style={{
                      backgroundColor: isActive
                        ? "rgba(254, 110, 0, 0.08)"
                        : "transparent",
                      borderColor: isActive
                        ? "var(--cc-primary)"
                        : "transparent",
                    }}
                    className="group flex cursor-pointer items-start justify-between gap-2 rounded-[8px] border p-3 transition hover:bg-[var(--cc-surface-soft)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[var(--cc-fg)]">
                        {s.fullName || s.sheetName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--cc-fg-muted)]">
                        {s.courseName} • {s.durationHours} JP
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          style={{
                            backgroundColor: needsCheck
                              ? "var(--cc-badge-warn-bg)"
                              : "var(--cc-badge-ok-bg)",
                            color: needsCheck
                              ? "var(--cc-badge-warn-fg)"
                              : "var(--cc-badge-ok-fg)",
                          }}
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        >
                          {needsCheck ? "Perlu Dicek" : "Siap"}
                        </span>
                        <span
                          style={{
                            backgroundColor: "var(--cc-badge-neutral-bg)",
                            color: "var(--cc-badge-neutral-fg)",
                          }}
                          className="rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold"
                        >
                          {s.branchCode}/{s.courseCode}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteStudent(s.id);
                      }}
                      className="rounded-[6px] p-1.5 text-[var(--cc-fg-muted)] opacity-0 transition group-hover:opacity-100 hover:bg-[#fb2c36]/10 hover:text-[#fb2c36]"
                      title="Hapus siswa ini"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Student Certificate Data + Transcript Button */}
        <div className="space-y-5">
          {/* Validation Warnings */}
          {activeStudent.warnings.length > 0 && (
            <div className="space-y-2">
              {activeStudent.warnings.map((w, i) => (
                <div
                  key={`${w.field}-${i}`}
                  style={{
                    backgroundColor: "var(--cc-badge-warn-bg)",
                    color: "var(--cc-badge-warn-fg)",
                  }}
                  className="flex items-start gap-2.5 rounded-[12px] border border-[#edb200]/40 p-3.5 text-xs"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="leading-relaxed font-medium">{w.message}</p>
                </div>
              ))}
            </div>
          )}

          {/* Certificate Data Card */}
          <div className="cc-card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cc-border)] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[var(--cc-fg)]">
                  {activeStudent.fullName || "Siswa Tanpa Nama"}
                </h3>
                <p className="mt-0.5 font-mono text-xs text-[var(--cc-fg-muted)]">
                  {formatCertificateNumber(activeStudent)}
                </p>
              </div>
              <span
                style={{
                  backgroundColor: "var(--cc-badge-neutral-bg)",
                  color: "var(--cc-badge-neutral-fg)",
                }}
                className="rounded-full px-3 py-1 text-xs font-semibold"
              >
                Sheet: {activeStudent.sheetName}
              </span>
            </div>

            <div className="space-y-4 text-sm">
              {/* Nama Siswa */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Nama Lengkap Siswa (Halaman 1 &amp; 2)
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const { displayName } = abbreviateLongName(
                          activeStudent.rawFullName || activeStudent.fullName,
                          3040,
                          activeStudent.layout.nameFontSize
                        );
                        patchStudent({ fullName: displayName });
                      }}
                      className="text-xs font-semibold text-[#fe6e00] hover:underline"
                    >
                      Singkatkan Nama Panjang
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchStudent({
                          fullName: formatIndonesianNameWithDegrees(
                            activeStudent.fullName
                          ),
                        })
                      }
                      className="text-xs font-semibold text-[#3080ff] hover:underline"
                    >
                      Rapikan Gelar
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={activeStudent.fullName}
                  onChange={(e) => patchStudent({ fullName: e.target.value })}
                  className="cc-input h-10 w-full px-3 text-sm font-medium"
                />
                {activeStudent.rawFullName &&
                  activeStudent.rawFullName !== activeStudent.fullName && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--cc-fg-muted)]">
                      <span className="truncate">
                        Nama asli: {activeStudent.rawFullName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          patchStudent({
                            fullName: activeStudent.rawFullName!,
                          })
                        }
                        className="shrink-0 font-semibold text-[#fe6e00] hover:underline"
                      >
                        Pakai Nama Asli
                      </button>
                    </div>
                  )}
              </div>

              {/* Cabang + Nomor EC */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Cabang
                  </label>
                  <select
                    value={activeStudent.branchCode}
                    onChange={(e) =>
                      patchStudent({ branchCode: e.target.value })
                    }
                    className="cc-input h-10 w-full px-3 text-sm"
                  >
                    {branches.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code} — {b.cityLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Nomor EC
                  </label>
                  <input
                    type="text"
                    value={activeStudent.ecNumber}
                    onChange={(e) => patchStudent({ ecNumber: e.target.value })}
                    className="cc-input h-10 w-full px-3 font-mono text-sm"
                  />
                </div>
              </div>

              {/* Materi Kursus + Kode Kursus */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Materi Kursus
                  </label>
                  <input
                    type="text"
                    value={activeStudent.courseName}
                    onChange={(e) =>
                      patchStudent({ courseName: e.target.value })
                    }
                    className="cc-input h-10 w-full px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Kode Kursus
                  </label>
                  <input
                    type="text"
                    list="step2-course-codes"
                    value={activeStudent.courseCode}
                    onChange={(e) =>
                      patchStudent({ courseCode: e.target.value.toUpperCase() })
                    }
                    className="cc-input h-10 w-full px-3 font-mono text-sm uppercase"
                  />
                  <datalist id="step2-course-codes">
                    {courseRules.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} — {r.label}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Tanggal Finish + Predikat + JP */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Tanggal Selesai (+3 Thn)
                  </label>
                  <input
                    type="date"
                    value={activeStudent.finishDateISO ?? ""}
                    onChange={(e) => {
                      const iso = e.target.value || null;
                      patchStudent({
                        finishDateISO: iso,
                        expiryText: buildExpirySentence(iso),
                      });
                    }}
                    className="cc-input h-10 w-full px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Predikat
                  </label>
                  <input
                    type="text"
                    value={activeStudent.predicate}
                    onChange={(e) =>
                      patchStudent({ predicate: e.target.value })
                    }
                    className="cc-input h-10 w-full px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--cc-fg-muted)] uppercase">
                    Durasi (JP)
                  </label>
                  <input
                    type="number"
                    value={activeStudent.durationHours}
                    onChange={(e) =>
                      patchStudent({
                        durationHours: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="cc-input h-10 w-full px-3 text-sm"
                  />
                </div>
              </div>

              {/* Pengaturan Lanjutan Output (Collapsible) */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-fg-muted)] transition hover:text-[var(--cc-fg)]"
                >
                  {showAdvanced ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  Pengaturan Tambahan (Periode Terbit, Nama File &amp; Teks Berlaku)
                </button>

                {showAdvanced && (
                  <div className="mt-3 grid grid-cols-1 gap-4 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--cc-fg-muted)]">
                        Bulan Pembuatan (Romawi)
                      </label>
                      <select
                        value={activeStudent.issueMonth}
                        onChange={(e) =>
                          patchStudent({ issueMonth: Number(e.target.value) })
                        }
                        className="cc-input h-9 w-full px-2.5 text-xs"
                      >
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--cc-fg-muted)]">
                        Tahun Pembuatan
                      </label>
                      <input
                        type="number"
                        value={activeStudent.issueYear}
                        onChange={(e) =>
                          patchStudent({
                            issueYear:
                              Number(e.target.value) || new Date().getFullYear(),
                          })
                        }
                        className="cc-input h-9 w-full px-2.5 text-xs"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--cc-fg-muted)]">
                        Nama Dasar File Output
                      </label>
                      <input
                        type="text"
                        value={activeStudent.fileBaseName}
                        onChange={(e) =>
                          patchStudent({
                            fileBaseName: e.target.value.toUpperCase(),
                          })
                        }
                        className="cc-input h-9 w-full px-2.5 font-mono text-xs"
                      />
                      <p className="mt-1 text-[11px] text-[var(--cc-fg-muted)]">
                        Output: {activeStudent.fileBaseName} 1.png &amp; 2.png
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--cc-fg-muted)]">
                        Teks Masa Berlaku (Bagian Bawah)
                      </label>
                      <input
                        type="text"
                        value={activeStudent.expiryText}
                        onChange={(e) =>
                          patchStudent({ expiryText: e.target.value })
                        }
                        className="cc-input h-9 w-full px-2.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card Khusus Tombol Popup Tabel Transkrip Nilai */}
          <div className="cc-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <TableProperties className="h-4 w-4 text-[#fe6e00]" />
                <h3 className="text-base font-bold text-[var(--cc-fg)]">
                  Tabel Transkrip Nilai
                </h3>
              </div>
              <p className="text-xs text-[var(--cc-fg-muted)]">
                {itemCount} baris materi • Rata-rata{" "}
                <strong className="text-[var(--cc-fg)]">
                  {formatIndonesianDecimal(activeStudent.averageScore, 2)} (
                  {activeStudent.averageGrade})
                </strong>{" "}
                • Total{" "}
                <strong className="text-[var(--cc-fg)]">
                  {activeStudent.durationHours} JP
                </strong>
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenTranscriptModal}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[#fe6e00] px-4 text-sm font-medium text-white shadow-xs transition hover:bg-[#ff6b00]"
            >
              <TableProperties className="h-4 w-4" />
              Edit &amp; Rapikan Tabel Transkrip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
