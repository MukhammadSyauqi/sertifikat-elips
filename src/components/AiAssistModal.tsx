"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  CourseCodeRule,
  StudentCertificate,
  TranscriptRichRun,
} from "@/types/certificate";
import { matchCourseCode } from "@/lib/course-codes";
import type {
  AiAssistResponse,
  AiCourseSuggestion,
  AiTypoSuggestion,
} from "@/app/api/ai-assist/route";

interface AiAssistModalProps {
  open: boolean;
  students: StudentCertificate[];
  courseRules: CourseCodeRule[];
  onClose: () => void;
  onApply: (params: {
    selectedCourses: AiCourseSuggestion[];
    selectedTypos: AiTypoSuggestion[];
    saveNewCodesToRules: boolean;
  }) => void;
}

export function applyTypoFixToRuns(
  runs: TranscriptRichRun[] | undefined,
  original: string,
  corrected: string
): TranscriptRichRun[] | undefined {
  if (!runs || runs.length === 0) return runs;

  const origWords = original.split(/(\s+)/);
  const corrWords = corrected.split(/(\s+)/);
  const replacements: Array<[string, string]> = [];

  if (origWords.length === corrWords.length) {
    for (let i = 0; i < origWords.length; i++) {
      if (origWords[i] !== corrWords[i]) {
        replacements.push([origWords[i], corrWords[i]]);
      }
    }
  }

  if (replacements.length === 0) {
    return undefined;
  }

  return runs.map((run) => {
    let nextText = run.text;
    for (const [from, to] of replacements) {
      if (from && nextText.includes(from)) {
        nextText = nextText.replace(from, to);
      }
    }
    return { ...run, text: nextText };
  });
}

export function AiAssistModal({
  open,
  students,
  courseRules,
  onClose,
  onApply,
}: AiAssistModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingKeys, setMissingKeys] = useState(false);
  const [result, setResult] = useState<AiAssistResponse | null>(null);
  const [checkedCourses, setCheckedCourses] = useState<Record<number, boolean>>({});
  const [checkedTypos, setCheckedTypos] = useState<Record<number, boolean>>({});
  const [saveNewCodes, setSaveNewCodes] = useState(true);

  const uniquePayload = useMemo(() => {
    const courseMap = new Map<
      string,
      { rawCourseName: string; currentCode: string; matchedLocally: boolean }
    >();
    const materiSet = new Set<string>();

    for (const s of students) {
      const cName = s.courseName.trim();
      if (cName && !courseMap.has(cName.toUpperCase())) {
        const match = matchCourseCode(cName, courseRules);
        courseMap.set(cName.toUpperCase(), {
          rawCourseName: cName,
          currentCode: s.courseCode,
          matchedLocally: match.matched,
        });
      }
      for (const r of s.transcriptRows) {
        if (r.kind === "item" && r.materi.trim()) {
          materiSet.add(r.materi.trim());
        }
      }
    }

    return {
      courses: [...courseMap.values()],
      existingRules: courseRules,
      uniqueMateriTexts: [...materiSet],
    };
  }, [students, courseRules]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const runAnalysis = async () => {
      setLoading(true);
      setErrorMsg(null);
      setMissingKeys(false);
      setResult(null);

      try {
        const res = await fetch("/api/ai-assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(uniquePayload),
        });
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          setMissingKeys(Boolean(data?.missingKeys));
          setErrorMsg(data?.error || "Gagal menghubungi layanan AI.");
          return;
        }

        const typed = data as AiAssistResponse;
        setResult(typed);
        const initCourses: Record<number, boolean> = {};
        typed.courseSuggestions.forEach((_, idx) => {
          initCourses[idx] = true;
        });
        const initTypos: Record<number, boolean> = {};
        typed.typoSuggestions.forEach((_, idx) => {
          initTypos[idx] = true;
        });
        setCheckedCourses(initCourses);
        setCheckedTypos(initTypos);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Koneksi ke server AI gagal."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    runAnalysis();
    return () => {
      cancelled = true;
    };
  }, [open, uniquePayload]);

  if (!open) return null;

  const selectedCourseList =
    result?.courseSuggestions.filter((_, idx) => checkedCourses[idx]) ?? [];
  const selectedTypoList =
    result?.typoSuggestions.filter((_, idx) => checkedTypos[idx]) ?? [];
  const totalSelected = selectedCourseList.length + selectedTypoList.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        style={{ boxShadow: "var(--cc-shadow-dialog)" }}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--cc-border)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#fe6e00]/12 text-[#fe6e00]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--cc-fg)]">
                Rapikan Data &amp; Typo dengan AI
              </h2>
              <p className="text-[11px] text-[var(--cc-fg-muted)]">
                Mengecek {uniquePayload.courses.length} kursus unik &amp;{" "}
                {uniquePayload.uniqueMateriTexts.length} baris materi unik
              </p>
            </div>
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[var(--cc-fg-muted)]">
              <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#fe6e00]" />
              <p className="font-semibold text-[var(--cc-fg)]">
                Memeriksa kursus &amp; typo transkrip...
              </p>
              <p className="mt-1 text-[11px]">
                Menggunakan DeepSeek (otomatis pindah ke Gemini jika limit)
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                backgroundColor: "var(--cc-badge-err-bg)",
                color: "var(--cc-badge-err-fg)",
              }}
              className="rounded-[8px] p-4"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-2">
                  <p className="font-bold">{errorMsg}</p>
                  {missingKeys && (
                    <div className="rounded-[6px] bg-black/10 p-3 font-mono text-[11px]">
                      <p className="mb-1 font-sans font-semibold">
                        Cara mengisi API key (di file <code>.env.local</code> atau Vercel Environment Variables):
                      </p>
                      <p>DEEPSEEK_API_KEY=sk-...</p>
                      <p>GEMINI_API_KEY=AIza...</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {result && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00c758]" />
                  <span>
                    Diproses oleh{" "}
                    <strong className="text-[var(--cc-fg)]">
                      {result.providerUsed}
                    </strong>
                  </span>
                </div>
                {result.fallbackUsed && (
                  <span
                    style={{
                      backgroundColor: "var(--cc-badge-warn-bg)",
                      color: "var(--cc-badge-warn-fg)",
                    }}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  >
                    Failover otomatis ({result.fallbackReason})
                  </span>
                )}
              </div>

              {result.courseSuggestions.length === 0 &&
              result.typoSuggestions.length === 0 ? (
                <div
                  style={{
                    backgroundColor: "var(--cc-badge-ok-bg)",
                    color: "var(--cc-badge-ok-fg)",
                  }}
                  className="rounded-[12px] p-6 text-center"
                >
                  <CheckCircle2 className="mx-auto mb-2 h-7 w-7" />
                  <p className="font-bold">Semua sudah terlihat rapi!</p>
                  <p className="mt-1 text-[11px] opacity-85">
                    Tidak ditemukan kode kursus yang perlu ditebak maupun typo yang mencolok.
                  </p>
                </div>
              ) : (
                <>
                  {result.courseSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-[var(--cc-fg)]">
                          Saran Kode &amp; Nama Kursus ({result.courseSuggestions.length})
                        </h3>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--cc-fg-muted)]">
                          <input
                            type="checkbox"
                            checked={saveNewCodes}
                            onChange={(e) => setSaveNewCodes(e.target.checked)}
                            className="rounded accent-[#fe6e00]"
                          />
                          Simpan kode baru ke Pengaturan
                        </label>
                      </div>

                      {result.courseSuggestions.map((cs, idx) => (
                        <label
                          key={`${cs.rawCourseName}-${idx}`}
                          className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-[var(--cc-border)] p-3 hover:bg-[var(--cc-surface-soft)]"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(checkedCourses[idx])}
                            onChange={(e) =>
                              setCheckedCourses((prev) => ({
                                ...prev,
                                [idx]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded accent-[#fe6e00]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="line-through text-[var(--cc-fg-muted)]">
                                {cs.rawCourseName}
                              </span>
                              <span>→</span>
                              <span className="font-bold text-[var(--cc-fg)]">
                                {cs.suggestedCourseName}
                              </span>
                              <span className="rounded bg-[#fe6e00] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                                {cs.suggestedCode}
                              </span>
                              {cs.isNewCode && (
                                <span
                                  style={{
                                    backgroundColor: "var(--cc-badge-warn-bg)",
                                    color: "var(--cc-badge-warn-fg)",
                                  }}
                                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                >
                                  Kode Baru
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-[var(--cc-fg-muted)]">
                              {cs.reason}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}

                  {result.typoSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-bold text-[var(--cc-fg)]">
                        Saran Perbaikan Typo Materi ({result.typoSuggestions.length})
                      </h3>

                      {result.typoSuggestions.map((ts, idx) => (
                        <label
                          key={`typo-${idx}`}
                          className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-[var(--cc-border)] p-3 hover:bg-[var(--cc-surface-soft)]"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(checkedTypos[idx])}
                            onChange={(e) =>
                              setCheckedTypos((prev) => ({
                                ...prev,
                                [idx]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded accent-[#fe6e00]"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-[11px] font-semibold text-[#fe6e00]">
                              {ts.note}
                            </p>
                            <div
                              style={{
                                backgroundColor: "var(--cc-badge-err-bg)",
                                color: "var(--cc-badge-err-fg)",
                              }}
                              className="rounded px-2 py-1 whitespace-pre-wrap text-[11px]"
                            >
                              - {ts.original}
                            </div>
                            <div
                              style={{
                                backgroundColor: "var(--cc-badge-ok-bg)",
                                color: "var(--cc-badge-ok-fg)",
                              }}
                              className="rounded px-2 py-1 whitespace-pre-wrap text-[11px]"
                            >
                              + {ts.corrected}
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-6 py-3.5 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-3.5 font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface)]"
          >
            Tutup
          </button>

          {result &&
            (result.courseSuggestions.length > 0 ||
              result.typoSuggestions.length > 0) && (
              <button
                type="button"
                disabled={totalSelected === 0}
                onClick={() =>
                  onApply({
                    selectedCourses: selectedCourseList,
                    selectedTypos: selectedTypoList,
                    saveNewCodesToRules: saveNewCodes,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#fe6e00] px-4 font-semibold text-white transition hover:bg-[#ff6b00] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                Terapkan ({totalSelected} Saran)
              </button>
            )}
        </div>
      </div>
    </div>
  );
}
