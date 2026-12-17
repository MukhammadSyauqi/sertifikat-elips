"use client";

import React, { useState } from "react";
import { Plus, RotateCcw, Trash2, X } from "lucide-react";
import { BranchProfile, CourseCodeRule } from "@/types/certificate";
import { DEFAULT_BRANCHES } from "@/lib/branches";
import { DEFAULT_COURSE_CODE_RULES } from "@/lib/course-codes";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  branches: BranchProfile[];
  onSaveBranches: (next: BranchProfile[]) => void;
  courseRules: CourseCodeRule[];
  onSaveCourseRules: (next: CourseCodeRule[]) => void;
}

export function SettingsModal({
  open,
  onClose,
  branches,
  onSaveBranches,
  courseRules,
  onSaveCourseRules,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"codes" | "branches">("codes");
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newKeywords, setNewKeywords] = useState("");

  if (!open) return null;

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newKeywords.trim()) return;
    const rule: CourseCodeRule = {
      code: newCode.trim().toUpperCase(),
      label: newLabel.trim() || newCode.trim().toUpperCase(),
      keywords: newKeywords
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    };
    onSaveCourseRules([...courseRules, rule]);
    setNewCode("");
    setNewLabel("");
    setNewKeywords("");
  };

  const handleBranchField = (
    idx: number,
    patch: Partial<BranchProfile>
  ) => {
    const next = branches.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onSaveBranches(next);
  };

  const handleAddBranch = () => {
    const code = `CB${branches.length + 1}`;
    onSaveBranches([
      ...branches,
      {
        code,
        name: `Elips Academy ${code}`,
        cityLabel: "Cabang Baru",
        logoPemdaUrl: "/assets/logo-sby.png",
        skPendidikanLines: ["SK DINAS PENDIDIKAN", "Nomor SK...", "NPSN ..."],
        skDisnakerLines: ["SK DINAS TENAGA KERJA", "Nomor SK..."],
        signerName: "EKA WAHYUDI NGGOHELE",
        signerTitle: "PIMPINAN",
        signatureUrl: "/assets/signature.png",
        isCustom: true,
      },
    ]);
  };

  const handleBranchLogoUpload = (
    idx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        handleBranchField(idx, { logoPemdaUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        style={{ boxShadow: "var(--cc-shadow-dialog)" }}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[12px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--cc-border)] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[var(--cc-fg)]">
              Pengaturan Kode Kursus &amp; Profil Cabang
            </h2>
            <p className="text-xs text-[var(--cc-fg-muted)]">
              Tersimpan otomatis di browser Anda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-2.5">
          <button
            type="button"
            onClick={() => setTab("codes")}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "codes"
                ? "bg-[#fe6e00] text-white"
                : "text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface)] hover:text-[var(--cc-fg)]"
            }`}
          >
            Mapping Kode Kursus ({courseRules.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("branches")}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === "branches"
                ? "bg-[#fe6e00] text-white"
                : "text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface)] hover:text-[var(--cc-fg)]"
            }`}
          >
            Profil Cabang ({branches.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 text-xs">
          {tab === "codes" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[var(--cc-fg-muted)]">
                  Digunakan untuk mengisi kode kursus di tengah nomor sertifikat (misal{" "}
                  <span className="font-mono font-semibold text-[var(--cc-fg)]">MO</span>,{" "}
                  <span className="font-mono font-semibold text-[var(--cc-fg)]">DG</span>,{" "}
                  <span className="font-mono font-semibold text-[var(--cc-fg)]">AU</span>).
                </p>
                <button
                  type="button"
                  onClick={() => onSaveCourseRules(DEFAULT_COURSE_CODE_RULES)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-2.5 py-1.5 font-medium text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Default
                </button>
              </div>

              <form
                onSubmit={handleAddRule}
                className="grid grid-cols-1 gap-2 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-3 sm:grid-cols-4"
              >
                <input
                  type="text"
                  placeholder="Kode (mis. UIUX)"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  className="cc-input h-9 px-2.5 font-mono uppercase"
                />
                <input
                  type="text"
                  placeholder="Keterangan"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="cc-input h-9 px-2.5"
                />
                <input
                  type="text"
                  placeholder="Kata kunci Excel (pisah koma)"
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  className="cc-input h-9 px-2.5"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-[6px] bg-[#fe6e00] px-3 font-semibold text-white transition hover:bg-[#ff6b00]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Kode
                </button>
              </form>

              <div className="divide-y divide-[var(--cc-border)] rounded-[8px] border border-[var(--cc-border)]">
                {courseRules.map((rule, idx) => (
                  <div
                    key={`${rule.code}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#fe6e00] px-2 py-0.5 font-mono font-bold text-white">
                          {rule.code}
                        </span>
                        <span className="font-semibold text-[var(--cc-fg)]">
                          {rule.label}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-[var(--cc-fg-muted)]">
                        Kata kunci: {rule.keywords.join(", ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveCourseRules(courseRules.filter((_, i) => i !== idx))
                      }
                      className="rounded-[6px] p-1.5 text-[#fb2c36] hover:bg-[#fb2c36]/10"
                      title="Hapus aturan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[var(--cc-fg-muted)]">
                  Atur logo daerah, nomor SK Dinas, dan penandatangan untuk tiap cabang.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSaveBranches(DEFAULT_BRANCHES)}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-2.5 py-1.5 font-medium text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleAddBranch}
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[#fe6e00] px-3 py-1.5 font-semibold text-white hover:bg-[#ff6b00]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Cabang
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {branches.map((branch, idx) => (
                  <div
                    key={`${branch.code}-${idx}`}
                    className="space-y-3 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={branch.code}
                          onChange={(e) =>
                            handleBranchField(idx, {
                              code: e.target.value.toUpperCase(),
                            })
                          }
                          className="cc-input h-8 w-20 px-2 font-mono font-bold uppercase"
                        />
                        <input
                          type="text"
                          value={branch.cityLabel}
                          onChange={(e) =>
                            handleBranchField(idx, { cityLabel: e.target.value })
                          }
                          className="cc-input h-8 px-2.5 font-semibold"
                        />
                      </div>
                      {branch.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveBranches(branches.filter((_, i) => i !== idx))
                          }
                          className="rounded p-1 text-[#fb2c36] hover:bg-[#fb2c36]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-[var(--cc-fg-muted)]">
                          SK Dinas Pendidikan (1 baris per enter)
                        </label>
                        <textarea
                          rows={3}
                          value={branch.skPendidikanLines.join("\n")}
                          onChange={(e) =>
                            handleBranchField(idx, {
                              skPendidikanLines: e.target.value.split("\n"),
                            })
                          }
                          className="cc-input w-full px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[var(--cc-fg-muted)]">
                          SK Dinas Tenaga Kerja (1 baris per enter)
                        </label>
                        <textarea
                          rows={3}
                          value={branch.skDisnakerLines.join("\n")}
                          onChange={(e) =>
                            handleBranchField(idx, {
                              skDisnakerLines: e.target.value.split("\n"),
                            })
                          }
                          className="cc-input w-full px-2.5 py-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-semibold text-[var(--cc-fg-muted)]">
                          Nama Pimpinan
                        </label>
                        <input
                          type="text"
                          value={branch.signerName}
                          onChange={(e) =>
                            handleBranchField(idx, { signerName: e.target.value })
                          }
                          className="cc-input h-8 w-full px-2.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[var(--cc-fg-muted)]">
                          Jabatan
                        </label>
                        <input
                          type="text"
                          value={branch.signerTitle}
                          onChange={(e) =>
                            handleBranchField(idx, {
                              signerTitle: e.target.value,
                            })
                          }
                          className="cc-input h-8 w-full px-2.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[var(--cc-fg-muted)]">
                          Logo Daerah
                        </label>
                        <div className="flex items-center gap-2">
                          <img
                            src={branch.logoPemdaUrl}
                            alt={branch.cityLabel}
                            className="h-8 w-8 rounded border border-[var(--cc-border)] bg-white object-contain"
                          />
                          <label className="cursor-pointer rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--cc-fg)] hover:bg-[var(--cc-surface)]">
                            Ganti Logo
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleBranchLogoUpload(idx, e)}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
