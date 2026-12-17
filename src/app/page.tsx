"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import {
  BranchCode,
  BranchProfile,
  CourseCodeRule,
  DEFAULT_LAYOUT,
  LayoutOverrides,
  StudentCertificate,
} from "@/types/certificate";
import { DEFAULT_BRANCHES, getBranchProfile } from "@/lib/branches";
import { DEFAULT_COURSE_CODE_RULES } from "@/lib/course-codes";
import {
  createBlankManualStudent,
  inferBranchFromFilename,
  parseExcelWorkbook,
} from "@/lib/excel-parser";
import { ensureCertificateFontsLoaded } from "@/lib/certificate-renderer";
import { AppHeader } from "@/components/AppHeader";
import { StepIndicator, WizardStep } from "@/components/StepIndicator";
import { Step1Upload } from "@/components/steps/Step1Upload";
import { Step2EditData } from "@/components/steps/Step2EditData";
import { Step3Preview } from "@/components/steps/Step3Preview";
import { Step4Download } from "@/components/steps/Step4Download";
import { SettingsModal } from "@/components/SettingsModal";
import { PhotoCropModal } from "@/components/PhotoCropModal";
import { AiAssistModal, applyTypoFixToRuns } from "@/components/AiAssistModal";
import { TranscriptModal } from "@/components/TranscriptModal";
import { ExportModal, ExportRequest } from "@/components/ExportModal";

const LS_BRANCHES_KEY = "elips_cert_branches_v1";
const LS_COURSES_KEY = "elips_cert_course_rules_v1";
const LS_THEME_KEY = "elips_cert_theme_v1";

export default function CertificateStudioPage() {
  const now = useMemo(() => new Date(), []);
  const issueMonth = now.getMonth() + 1;
  const issueYear = now.getFullYear();

  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);

  const [branches, setBranches] = useState<BranchProfile[]>(DEFAULT_BRANCHES);
  const [courseRules, setCourseRules] = useState<CourseCodeRule[]>(
    DEFAULT_COURSE_CODE_RULES
  );
  const [defaultBranch, setDefaultBranch] = useState<BranchCode>("SDA");

  const [students, setStudents] = useState<StudentCertificate[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [transcriptModalOpen, setTranscriptModalOpen] = useState(false);
  const [exportRequest, setExportRequest] = useState<ExportRequest | null>(
    null
  );
  const [photoCropState, setPhotoCropState] = useState<{
    open: boolean;
    initialUrl: string | null;
  }>({ open: false, initialUrl: null });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Load saved branches, course rules, and theme preference
  useEffect(() => {
    try {
      const rawB = localStorage.getItem(LS_BRANCHES_KEY);
      if (rawB) {
        const parsed = JSON.parse(rawB);
        if (Array.isArray(parsed) && parsed.length > 0) setBranches(parsed);
      }
      const rawC = localStorage.getItem(LS_COURSES_KEY);
      if (rawC) {
        const parsed = JSON.parse(rawC);
        if (Array.isArray(parsed) && parsed.length > 0) setCourseRules(parsed);
      }
      const savedTheme = localStorage.getItem(LS_THEME_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
      }
    } catch {
      // ignore corrupted localStorage
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(LS_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const saveBranches = useCallback((next: BranchProfile[]) => {
    setBranches(next);
    try {
      localStorage.setItem(LS_BRANCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const saveCourseRules = useCallback((next: CourseCodeRule[]) => {
    setCourseRules(next);
    try {
      localStorage.setItem(LS_COURSES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? students[0] ?? null,
    [students, selectedId]
  );

  const activeBranch = useMemo(
    () =>
      getBranchProfile(
        branches,
        activeStudent?.branchCode ?? defaultBranch
      ),
    [branches, activeStudent, defaultBranch]
  );

  const handleExcelFile = async (file: File) => {
    try {
      await ensureCertificateFontsLoaded();
      const buf = await file.arrayBuffer();
      const inferredBranch = inferBranchFromFilename(file.name) ?? defaultBranch;
      if (inferredBranch !== defaultBranch) {
        setDefaultBranch(inferredBranch);
      }
      const parsed = await parseExcelWorkbook(buf, {
        branchCode: inferredBranch,
        issueMonth,
        issueYear,
        courseRules,
      });

      if (parsed.length === 0) {
        setStatusMessage(
          `Tidak ditemukan tabel transkrip (kolom MATERI/NILAI/KETERANGAN/JP) di file "${file.name}".`
        );
        return;
      }

      setStudents(parsed);
      setSelectedId(parsed[0].id);
      setSourceFilename(file.name);
      setStatusMessage(
        `Berhasil membaca ${parsed.length} siswa dari "${file.name}" (Cabang: ${inferredBranch}).`
      );
    } catch (err) {
      setStatusMessage(
        `Gagal membaca file Excel: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleApplyBranchToAll = () => {
    setStudents((prev) =>
      prev.map((s) => ({
        ...s,
        branchCode: defaultBranch,
      }))
    );
    setStatusMessage(
      `Cabang (${defaultBranch}) diterapkan ke seluruh ${students.length} siswa.`
    );
  };

  const handleAddManualStudent = (jumpToEdit = false) => {
    const newStudent = createBlankManualStudent(
      {
        branchCode: defaultBranch,
        issueMonth,
        issueYear,
        courseRules,
      },
      students.length + 1
    );
    setStudents((prev) => [...prev, newStudent]);
    setSelectedId(newStudent.id);
    if (!sourceFilename) {
      setSourceFilename("Input Manual");
    }
    if (jumpToEdit) {
      setCurrentStep(2);
    }
  };

  const handleUpdateStudent = useCallback((updated: StudentCertificate) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  }, []);

  const handleUpdateLayout = useCallback(
    (patch: Partial<LayoutOverrides>) => {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === activeStudent?.id
            ? { ...s, layout: { ...s.layout, ...patch } }
            : s
        )
      );
    },
    [activeStudent?.id]
  );

  const handleResetLayout = useCallback(() => {
    if (!activeStudent) return;
    handleUpdateLayout({ ...DEFAULT_LAYOUT });
  }, [activeStudent, handleUpdateLayout]);

  const handleDeleteStudent = (id: string) => {
    setStudents((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        setSelectedId("");
        setSourceFilename(null);
        setCurrentStep(1);
      } else if (selectedId === id) {
        setSelectedId(next[0].id);
      }
      return next;
    });
  };

  const goToFixStudent = (studentId: string) => {
    setSelectedId(studentId);
    setExportRequest(null);
    setCurrentStep(2);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        studentCount={students.length}
        sourceFilename={sourceFilename}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Status Notice Banner */}
      {statusMessage && (
        <div className="border-b border-[var(--cc-border)] bg-[var(--cc-surface-soft)] px-4 py-2.5 text-xs sm:px-8">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[var(--cc-fg)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00c758]" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="shrink-0 font-semibold text-[#fe6e00] hover:underline"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <StepIndicator
          currentStep={currentStep}
          hasStudents={students.length > 0}
          onSelectStep={(step) => setCurrentStep(step)}
        />

        {currentStep === 1 && (
          <Step1Upload
            branches={branches}
            defaultBranch={defaultBranch}
            onChangeBranch={setDefaultBranch}
            onApplyBranchToAll={handleApplyBranchToAll}
            issueMonth={issueMonth}
            issueYear={issueYear}
            students={students}
            sourceFilename={sourceFilename}
            onUploadExcel={handleExcelFile}
            onAddManualStudent={() => handleAddManualStudent(true)}
            onProceedNext={() => setCurrentStep(2)}
          />
        )}

        {currentStep === 2 && students.length > 0 && (
          <Step2EditData
            students={students}
            selectedId={activeStudent?.id ?? students[0].id}
            branches={branches}
            courseRules={courseRules}
            onSelectStudent={setSelectedId}
            onUpdateStudent={handleUpdateStudent}
            onAddManualStudent={() => handleAddManualStudent(false)}
            onDeleteStudent={handleDeleteStudent}
            onOpenAiModal={() => setAiModalOpen(true)}
            onOpenTranscriptModal={() => setTranscriptModalOpen(true)}
          />
        )}

        {currentStep === 3 && activeStudent && (
          <Step3Preview
            students={students}
            activeStudent={activeStudent}
            branches={branches}
            activeBranch={activeBranch}
            courseRules={courseRules}
            onSelectStudent={setSelectedId}
            onUpdateStudent={handleUpdateStudent}
            onUpdateLayout={handleUpdateLayout}
            onResetLayout={handleResetLayout}
            onOpenPhotoModal={(rawUrl) =>
              setPhotoCropState({ open: true, initialUrl: rawUrl })
            }
            onOpenTranscriptModal={() => setTranscriptModalOpen(true)}
          />
        )}

        {currentStep === 4 && students.length > 0 && (
          <Step4Download
            students={students}
            sourceFilename={sourceFilename}
            defaultBranch={defaultBranch}
            onJumpToFix={goToFixStudent}
            onStartExport={(req) => setExportRequest(req)}
          />
        )}

        {/* Step Navigation Footer for Steps 2–4 */}
        {currentStep > 1 && students.length > 0 && (
          <div className="cc-card flex items-center justify-between gap-3 px-5 py-4">
            <button
              type="button"
              onClick={() =>
                setCurrentStep((s) => Math.max(1, s - 1) as WizardStep)
              }
              className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-4 text-sm font-medium text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Langkah {currentStep - 1}
            </button>

            {currentStep < 4 && (
              <button
                type="button"
                onClick={() =>
                  setCurrentStep((s) => Math.min(4, s + 1) as WizardStep)
                }
                className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#fe6e00] px-5 text-sm font-medium text-white shadow-xs transition hover:bg-[#ff6b00]"
              >
                Lanjut ke Langkah {currentStep + 1}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        branches={branches}
        onSaveBranches={saveBranches}
        courseRules={courseRules}
        onSaveCourseRules={saveCourseRules}
      />

      <PhotoCropModal
        open={photoCropState.open}
        initialImageUrl={photoCropState.initialUrl}
        onClose={() => setPhotoCropState({ open: false, initialUrl: null })}
        onApply={(croppedDataUrl, rawDataUrl) => {
          if (activeStudent) {
            handleUpdateStudent({
              ...activeStudent,
              photoDataUrl: croppedDataUrl,
              photoRawDataUrl: rawDataUrl,
            });
          }
          setPhotoCropState({ open: false, initialUrl: null });
        }}
      />

      <TranscriptModal
        open={transcriptModalOpen}
        student={activeStudent}
        onClose={() => setTranscriptModalOpen(false)}
        onChange={handleUpdateStudent}
      />

      <ExportModal
        request={exportRequest}
        allStudents={students}
        branches={branches}
        onClose={() => setExportRequest(null)}
        onJumpToFix={goToFixStudent}
      />

      <AiAssistModal
        open={aiModalOpen}
        students={students}
        courseRules={courseRules}
        onClose={() => setAiModalOpen(false)}
        onApply={({ selectedCourses, selectedTypos, saveNewCodesToRules }) => {
          const courseMap = new Map(
            selectedCourses.map((c) => [c.rawCourseName.trim().toUpperCase(), c])
          );
          const typoMap = new Map(
            selectedTypos.map((t) => [t.original.trim(), t])
          );

          setStudents((prev) =>
            prev.map((s) => {
              const cMatch = courseMap.get(s.courseName.trim().toUpperCase());
              const nextRows = s.transcriptRows.map((row) => {
                if (row.kind !== "item") return row;
                const tMatch = typoMap.get(row.materi.trim());
                if (!tMatch) return row;
                return {
                  ...row,
                  materi: tMatch.corrected,
                  materiRuns: applyTypoFixToRuns(
                    row.materiRuns,
                    tMatch.original,
                    tMatch.corrected
                  ),
                };
              });

              return {
                ...s,
                courseName: cMatch ? cMatch.suggestedCourseName : s.courseName,
                courseCode: cMatch
                  ? cMatch.suggestedCode.toUpperCase()
                  : s.courseCode,
                warnings: cMatch
                  ? s.warnings.filter((w) => w.field !== "courseCode")
                  : s.warnings,
                transcriptRows: nextRows,
              };
            })
          );

          if (saveNewCodesToRules && selectedCourses.length > 0) {
            const nextRules = [...courseRules];
            for (const c of selectedCourses) {
              const codeUpper = c.suggestedCode.trim().toUpperCase();
              const kwUpper = c.rawCourseName.trim().toUpperCase();
              const existingIdx = nextRules.findIndex(
                (r) => r.code === codeUpper
              );
              if (existingIdx >= 0) {
                if (!nextRules[existingIdx].keywords.includes(kwUpper)) {
                  nextRules[existingIdx] = {
                    ...nextRules[existingIdx],
                    keywords: [...nextRules[existingIdx].keywords, kwUpper],
                  };
                }
              } else {
                nextRules.push({
                  code: codeUpper,
                  label: c.suggestedCourseName,
                  keywords: [kwUpper],
                });
              }
            }
            saveCourseRules(nextRules);
          }

          setAiModalOpen(false);
          setStatusMessage(
            `Berhasil menerapkan ${selectedCourses.length} saran kursus & ${selectedTypoListCountText(selectedTypos.length)}.`
          );
        }}
      />
    </div>
  );
}

function selectedTypoListCountText(count: number): string {
  return `${count} perbaikan typo`;
}
