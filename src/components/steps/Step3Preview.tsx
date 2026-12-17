"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  LayoutGrid,
  Move,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Square,
  TableProperties,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AllCertificatesPreview } from "@/components/steps/AllCertificatesPreview";
import {
  BranchProfile,
  CourseCodeRule,
  LayoutOverrides,
  StudentCertificate,
} from "@/types/certificate";
import {
  CERT_HEIGHT,
  CERT_WIDTH,
  FrontGeometry,
  HitBox,
  renderBackPage,
  renderFrontPage,
  TableGeometry,
} from "@/lib/certificate-renderer";
import { buildExpirySentence } from "@/lib/dates";
import {
  abbreviateLongName,
  formatCertificateNumber,
  formatIndonesianNameWithDegrees,
} from "@/lib/grading";

interface Step3PreviewProps {
  students: StudentCertificate[];
  activeStudent: StudentCertificate;
  branches: BranchProfile[];
  activeBranch: BranchProfile;
  courseRules: CourseCodeRule[];
  onSelectStudent: (id: string) => void;
  onUpdateStudent: (updated: StudentCertificate) => void;
  onUpdateLayout: (patch: Partial<LayoutOverrides>) => void;
  onResetLayout: () => void;
  onOpenPhotoModal: (rawImageUrl: string | null) => void;
  onOpenTranscriptModal: () => void;
}

type InlineFieldKind =
  | "certNo"
  | "name"
  | "course"
  | "predicate"
  | "duration"
  | "expiry";

interface InlineEditorState {
  page: "front" | "back";
  field: InlineFieldKind;
  anchorBox: HitBox;
}

type DragTarget =
  | {
      kind: "name-move";
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      moved: boolean;
    }
  | {
      kind: "table-move";
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      moved: boolean;
    }
  | {
      kind: "table-resize";
      startX: number;
      startY: number;
      origW: number;
      origMaxH: number;
      moved: boolean;
    }
  | {
      kind: "meta-move";
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      moved: boolean;
    };

export function Step3Preview({
  students,
  activeStudent,
  branches,
  activeBranch,
  courseRules,
  onSelectStudent,
  onUpdateStudent,
  onUpdateLayout,
  onResetLayout,
  onOpenPhotoModal,
  onOpenTranscriptModal,
}: Step3PreviewProps) {
  const [viewMode, setViewMode] = useState<"all" | "single">("all");
  const [activeSide, setActiveSide] = useState<"both" | "front" | "back">(
    "both"
  );
  const [zoom, setZoom] = useState<number>(100);
  const [showPositionControls, setShowPositionControls] = useState(false);
  const [inlineEditor, setInlineEditor] = useState<InlineEditorState | null>(
    null
  );
  const [frontGeom, setFrontGeom] = useState<FrontGeometry | null>(null);
  const [tableGeom, setTableGeom] = useState<TableGeometry | null>(null);
  const [draftLayout, setDraftLayout] = useState<LayoutOverrides | null>(null);
  const draftLayoutRef = useRef<LayoutOverrides | null>(null);

  const updateDraftLayout = (next: LayoutOverrides | null) => {
    draftLayoutRef.current = next;
    setDraftLayout(next);
  };

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontOverlayRef = useRef<HTMLDivElement | null>(null);
  const backOverlayRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<DragTarget | null>(null);

  const effectiveLayout = draftLayout ?? activeStudent.layout;

  const currentIdx = Math.max(
    0,
    students.findIndex((s) => s.id === activeStudent.id)
  );
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx < students.length - 1;

  // Close inline editor when switching student
  useEffect(() => {
    setInlineEditor(null);
  }, [activeStudent.id]);

  // Render Front and Back canvases whenever student, branch, draft layout, side, or viewMode changes
  useEffect(() => {
    if (viewMode !== "single") return;
    let cancelled = false;
    const renderAll = async () => {
      const targetStudent =
        draftLayout !== null
          ? { ...activeStudent, layout: draftLayout }
          : activeStudent;

      if (frontCanvasRef.current) {
        const fg = await renderFrontPage(
          frontCanvasRef.current,
          targetStudent,
          activeBranch
        );
        if (!cancelled && fg) setFrontGeom(fg);
      }
      if (!cancelled && backCanvasRef.current) {
        const bg = await renderBackPage(
          backCanvasRef.current,
          targetStudent,
          activeBranch
        );
        if (!cancelled && bg) setTableGeom(bg);
      }
    };
    renderAll();
    return () => {
      cancelled = true;
    };
  }, [activeStudent, activeBranch, draftLayout, activeSide, viewMode]);

  // Global pointer handlers for table drag/resize & optional name/meta drag
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (
        !drag.moved &&
        Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= 5
      ) {
        drag.moved = true;
        setInlineEditor(null);
      }
      if (!drag.moved) return;

      const container =
        drag.kind === "name-move"
          ? frontOverlayRef.current
          : backOverlayRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const scaleX = CERT_WIDTH / rect.width;
      const scaleY = CERT_HEIGHT / rect.height;
      const dx = (e.clientX - drag.startX) * scaleX;
      const dy = (e.clientY - drag.startY) * scaleY;

      if (drag.kind === "name-move") {
        updateDraftLayout({
          ...activeStudent.layout,
          nameOffsetX: Math.round(drag.origX + dx),
          nameOffsetY: Math.round(drag.origY + dy),
        });
      } else if (drag.kind === "table-move") {
        const nextX = Math.max(40, Math.min(1800, Math.round(drag.origX + dx)));
        const nextY = Math.max(760, Math.min(1800, Math.round(drag.origY + dy)));
        updateDraftLayout({
          ...activeStudent.layout,
          tableX: nextX,
          tableY: nextY,
        });
      } else if (drag.kind === "table-resize") {
        const nextW = Math.max(
          1100,
          Math.min(2800, Math.round(drag.origW + dx))
        );
        const nextMaxH = Math.max(
          500,
          Math.min(1480, Math.round(drag.origMaxH + dy))
        );
        updateDraftLayout({
          ...activeStudent.layout,
          tableWidth: nextW,
          tableMaxHeight: nextMaxH,
        });
      } else if (drag.kind === "meta-move") {
        updateDraftLayout({
          ...activeStudent.layout,
          metaOffsetX: Math.round(drag.origX + dx),
          metaOffsetY: Math.round(drag.origY + dy),
        });
      }
    };

    const handlePointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;

      if (!drag.moved) {
        if (drag.kind === "table-move") {
          onOpenTranscriptModal();
        } else if (drag.kind === "name-move" && frontGeom) {
          setInlineEditor({
            page: "front",
            field: "name",
            anchorBox: frontGeom.name,
          });
        }
        updateDraftLayout(null);
        return;
      }

      const latest = draftLayoutRef.current;
      updateDraftLayout(null);
      if (latest) {
        onUpdateLayout(latest);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [activeStudent.layout, frontGeom, onOpenTranscriptModal, onUpdateLayout]);

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onOpenPhotoModal(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const patchStudent = (patch: Partial<StudentCertificate>) => {
    onUpdateStudent({ ...activeStudent, ...patch });
  };

  const pctX = (px: number) => `${(px / CERT_WIDTH) * 100}%`;
  const pctY = (px: number) => `${(px / CERT_HEIGHT) * 100}%`;

  const tblX = effectiveLayout.tableX;
  const tblY = effectiveLayout.tableY;
  const tblW = effectiveLayout.tableWidth;
  const tblH = tableGeom ? tableGeom.height : effectiveLayout.tableMaxHeight;

  const renderInlinePopover = (targetPage: "front" | "back") => {
    if (!inlineEditor || inlineEditor.page !== targetPage) return null;
    const { field, anchorBox } = inlineEditor;

    // Position popover neatly near the clicked text box while avoiding edges
    const centerPct = ((anchorBox.x + anchorBox.w / 2) / CERT_WIDTH) * 100;
    const leftClamped = Math.min(76, Math.max(24, centerPct));
    const placeAbove = anchorBox.y > CERT_HEIGHT * 0.65;
    const topPct = placeAbove
      ? ((anchorBox.y - 24) / CERT_HEIGHT) * 100
      : ((anchorBox.y + anchorBox.h + 24) / CERT_HEIGHT) * 100;

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          left: `${leftClamped}%`,
          top: `${Math.min(88, Math.max(12, topPct))}%`,
          transform: placeAbove
            ? "translate(-50%, -100%)"
            : "translate(-50%, 0)",
          boxShadow: "var(--cc-shadow-dialog)",
        }}
        className="absolute z-30 w-[300px] max-w-[92%] rounded-[10px] border border-[#fe6e00] bg-[var(--cc-surface-elevated)] p-3 text-xs text-[var(--cc-fg)] sm:w-[340px]"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-bold text-[#fe6e00]">
            {field === "certNo" && "Edit Nomor Sertifikat"}
            {field === "name" && "Edit Nama Siswa"}
            {field === "course" && "Edit Nama & Kode Kursus"}
            {field === "predicate" && "Edit Predikat"}
            {field === "duration" && "Edit Durasi Pembelajaran (JP)"}
            {field === "expiry" && "Edit Masa Berlaku"}
          </span>
          <button
            type="button"
            onClick={() => setInlineEditor(null)}
            className="rounded p-0.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
            aria-label="Tutup editor"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {field === "certNo" && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                  No. EC
                </label>
                <input
                  autoFocus
                  type="text"
                  value={activeStudent.ecNumber}
                  onChange={(e) => patchStudent({ ecNumber: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
                  className="cc-input h-8 w-full px-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                  Kode Kursus
                </label>
                <input
                  type="text"
                  value={activeStudent.courseCode}
                  onChange={(e) =>
                    patchStudent({ courseCode: e.target.value.toUpperCase() })
                  }
                  onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
                  className="cc-input h-8 w-full px-2 font-mono text-xs uppercase"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                  Cabang
                </label>
                <select
                  value={activeStudent.branchCode}
                  onChange={(e) => patchStudent({ branchCode: e.target.value })}
                  className="cc-input h-8 w-full px-1.5 text-xs"
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="truncate rounded bg-[var(--cc-surface-soft)] px-2 py-1 font-mono text-[11px] text-[var(--cc-fg-muted)]">
              {formatCertificateNumber(activeStudent)}
            </p>
          </div>
        )}

        {field === "name" && (
          <div className="space-y-2">
            <input
              autoFocus
              type="text"
              value={activeStudent.fullName}
              onChange={(e) => patchStudent({ fullName: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
              className="cc-input h-9 w-full px-2.5 text-xs font-medium"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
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
                  className="text-[11px] font-semibold text-[#fe6e00] hover:underline"
                >
                  Singkatkan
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
                  className="text-[11px] font-semibold text-[#3080ff] hover:underline"
                >
                  Rapikan Gelar
                </button>
              </div>
              <button
                type="button"
                onClick={() => setInlineEditor(null)}
                className="inline-flex h-7 items-center gap-1 rounded bg-[#fe6e00] px-2.5 text-[11px] font-semibold text-white"
              >
                <Check className="h-3 w-3" />
                OK
              </button>
            </div>
          </div>
        )}

        {field === "course" && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <input
                autoFocus
                type="text"
                value={activeStudent.courseName}
                onChange={(e) => patchStudent({ courseName: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
                className="cc-input col-span-2 h-8 px-2.5 text-xs"
                placeholder="Nama kursus"
              />
              <input
                type="text"
                list="step3-course-codes"
                value={activeStudent.courseCode}
                onChange={(e) =>
                  patchStudent({ courseCode: e.target.value.toUpperCase() })
                }
                onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
                className="cc-input h-8 px-2 font-mono text-xs uppercase"
                placeholder="Kode"
              />
              <datalist id="step3-course-codes">
                {courseRules.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code} — {r.label}
                  </option>
                ))}
              </datalist>
            </div>
          </div>
        )}

        {field === "predicate" && (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              type="text"
              value={activeStudent.predicate}
              onChange={(e) => patchStudent({ predicate: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
              className="cc-input h-8 flex-1 px-2.5 text-xs"
            />
            <button
              type="button"
              onClick={() => setInlineEditor(null)}
              className="inline-flex h-8 items-center rounded bg-[#fe6e00] px-2.5 text-[11px] font-semibold text-white"
            >
              OK
            </button>
          </div>
        )}

        {field === "duration" && (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              type="number"
              value={activeStudent.durationHours}
              onChange={(e) =>
                patchStudent({
                  durationHours: Math.max(0, Number(e.target.value) || 0),
                })
              }
              onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
              className="cc-input h-8 flex-1 px-2.5 text-xs"
            />
            <span className="text-xs font-medium text-[var(--cc-fg-muted)]">
              Jam
            </span>
            <button
              type="button"
              onClick={() => setInlineEditor(null)}
              className="inline-flex h-8 items-center rounded bg-[#fe6e00] px-2.5 text-[11px] font-semibold text-white"
            >
              OK
            </button>
          </div>
        )}

        {field === "expiry" && (
          <div className="space-y-2">
            <div>
              <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                Tanggal Selesai (Otomatis +3 tahun)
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
                className="cc-input h-8 w-full px-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                Teks Berlaku
              </label>
              <input
                autoFocus
                type="text"
                value={activeStudent.expiryText}
                onChange={(e) => patchStudent({ expiryText: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && setInlineEditor(null)}
                className="cc-input h-8 w-full px-2 text-xs"
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderClickableZone = (
    page: "front" | "back",
    field: InlineFieldKind,
    box: HitBox | undefined,
    label: string
  ) => {
    if (!box) return null;
    const isEditingThis =
      inlineEditor?.page === page && inlineEditor.field === field;

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setInlineEditor({ page, field, anchorBox: box });
        }}
        style={{
          left: pctX(box.x),
          top: pctY(box.y),
          width: pctX(box.w),
          height: pctY(box.h),
        }}
        className={`group absolute cursor-pointer rounded transition ${
          isEditingThis
            ? "bg-[#fe6e00]/10 ring-2 ring-[#fe6e00]"
            : "hover:bg-[#fe6e00]/10 hover:ring-2 hover:ring-[#fe6e00]/65"
        }`}
        title={`Klik untuk ubah ${label}`}
      >
        <span className="pointer-events-none absolute -top-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded bg-black/85 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white opacity-0 shadow-xs transition group-hover:opacity-100">
          <Pencil className="h-2.5 w-2.5 text-[#fe6e00]" />
          Klik edit {label}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--cc-fg)]">
            3. Preview &amp; Pas Foto
          </h2>
          <p className="mt-1 text-sm text-[var(--cc-fg-muted)]">
            {viewMode === "all"
              ? "Menampilkan preview seluruh sertifikat sekaligus. Pilih mode Satu per Satu atau klik salah satu sertifikat untuk mengedit teks, pas foto, dan posisi tabel."
              : "Klik langsung No. Sertifikat, Nama, Kursus, Predikat, JP, atau Berlaku pada gambar untuk mengedit cepat. Seret kotak garis putus-putus pada tabel transkrip untuk mengatur posisinya."}
          </p>
        </div>
      </div>

      {/* Mode Switcher, Student Switcher & View Bar */}
      <div className="cc-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Preview All vs Single Toggle */}
          <div className="flex items-center gap-1 rounded-[8px] bg-[var(--cc-surface-soft)] p-1">
            <button
              type="button"
              onClick={() => {
                setInlineEditor(null);
                setViewMode("all");
              }}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "all"
                  ? "bg-[#fe6e00] text-white shadow-2xs"
                  : "text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Semua Sertifikat ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("single")}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "single"
                  ? "bg-[#fe6e00] text-white shadow-2xs"
                  : "text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
              }`}
            >
              <Square className="h-3.5 w-3.5" />
              Satu per Satu
            </button>
          </div>

          {viewMode === "single" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() =>
                  hasPrev && onSelectStudent(students[currentIdx - 1].id)
                }
                className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-3 text-xs font-semibold text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>

              <select
                value={activeStudent.id}
                onChange={(e) => onSelectStudent(e.target.value)}
                className="cc-input h-9 min-w-[210px] px-3 text-xs font-bold"
                aria-label="Pilih siswa untuk preview"
              >
                {students.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {idx + 1}/{students.length} — {s.fullName || s.sheetName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!hasNext}
                onClick={() =>
                  hasNext && onSelectStudent(students[currentIdx + 1].id)
                }
                className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-3 text-xs font-semibold text-[var(--cc-fg)] transition hover:bg-[var(--cc-surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-[8px] bg-[var(--cc-surface-soft)] p-1">
            {(
              [
                { id: "both", label: "2 Sisi" },
                { id: "front", label: "1. Depan" },
                { id: "back", label: "2. Belakang" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSide(item.id)}
                className={`rounded-[6px] px-3 py-1 text-xs font-semibold transition ${
                  activeSide === item.id
                    ? "bg-[#fe6e00] text-white shadow-2xs"
                    : "text-[var(--cc-fg-muted)] hover:text-[var(--cc-fg)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {viewMode === "single" && (
            <div className="hidden items-center gap-1 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] px-1.5 py-1 sm:flex">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(60, z - 15))}
                className="rounded p-1 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
                aria-label="Perkecil preview"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-11 text-center font-mono text-xs font-semibold text-[var(--cc-fg)]">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(160, z + 15))}
                className="rounded p-1 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
                aria-label="Perbesar preview"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hidden photo input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFile}
      />

      {viewMode === "all" ? (
        <AllCertificatesPreview
          students={students}
          branches={branches}
          activeSide={activeSide}
          onFocusStudent={(studentId) => {
            onSelectStudent(studentId);
            setViewMode("single");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left: Canvas Preview */}
        <div
          onClick={() => setInlineEditor(null)}
          className="cc-card overflow-auto p-4 sm:p-6"
        >
          <div
            className="mx-auto flex flex-col gap-8 transition-all"
            style={{ width: `${zoom}%`, maxWidth: "100%" }}
          >
            {/* FRONT PAGE */}
            {(activeSide === "both" || activeSide === "front") && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--cc-fg-muted)]">
                  <span>
                    Halaman 1 (Depan) —{" "}
                    <span className="font-mono text-[var(--cc-fg)]">
                      {activeStudent.fileBaseName} 1.png
                    </span>
                  </span>
                  <span>3508×2480 px • 300 DPI</span>
                </div>

                <div
                  ref={frontOverlayRef}
                  className="relative aspect-[3508/2480] w-full overflow-hidden rounded-[8px] border border-[var(--cc-border-strong)] bg-white shadow-md select-none"
                >
                  <canvas
                    ref={frontCanvasRef}
                    className="block h-full w-full"
                  />

                  {/* Click-to-edit overlays (clean at rest, highlight on hover) */}
                  {renderClickableZone(
                    "front",
                    "certNo",
                    frontGeom?.certNo,
                    "No. Sertifikat"
                  )}

                  {frontGeom?.name && (
                    <div
                      onPointerDown={(e) => {
                        if (showPositionControls) {
                          e.preventDefault();
                          e.stopPropagation();
                          dragRef.current = {
                            kind: "name-move",
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: effectiveLayout.nameOffsetX,
                            origY: effectiveLayout.nameOffsetY,
                            moved: false,
                          };
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!showPositionControls) {
                          setInlineEditor({
                            page: "front",
                            field: "name",
                            anchorBox: frontGeom.name,
                          });
                        }
                      }}
                      style={{
                        left: pctX(frontGeom.name.x),
                        top: pctY(frontGeom.name.y),
                        width: pctX(frontGeom.name.w),
                        height: pctY(frontGeom.name.h),
                      }}
                      className={`group absolute rounded transition ${
                        showPositionControls
                          ? "cursor-move border-2 border-dashed border-[#3080ff]/75 bg-[#3080ff]/5"
                          : inlineEditor?.page === "front" &&
                              inlineEditor.field === "name"
                            ? "cursor-pointer bg-[#fe6e00]/10 ring-2 ring-[#fe6e00]"
                            : "cursor-pointer hover:bg-[#fe6e00]/10 hover:ring-2 hover:ring-[#fe6e00]/65"
                      }`}
                      title={
                        showPositionControls
                          ? "Seret untuk geser posisi nama, atau klik untuk edit teks"
                          : "Klik untuk ubah Nama Siswa"
                      }
                    >
                      <span className="pointer-events-none absolute -top-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded bg-black/85 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white opacity-0 shadow-xs transition group-hover:opacity-100">
                        <Pencil className="h-2.5 w-2.5 text-[#fe6e00]" />
                        {showPositionControls
                          ? "Seret posisi / Klik edit Nama"
                          : "Klik edit Nama Siswa"}
                      </span>
                    </div>
                  )}

                  {renderClickableZone(
                    "front",
                    "course",
                    frontGeom?.course,
                    "Nama Kursus"
                  )}
                  {renderClickableZone(
                    "front",
                    "predicate",
                    frontGeom?.predicate,
                    "Predikat"
                  )}
                  {renderClickableZone(
                    "front",
                    "duration",
                    frontGeom?.duration,
                    "Durasi JP"
                  )}
                  {renderClickableZone(
                    "front",
                    "expiry",
                    frontGeom?.expiry,
                    "Masa Berlaku"
                  )}

                  {/* Photo box */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (
                        activeStudent.photoRawDataUrl ||
                        activeStudent.photoDataUrl
                      ) {
                        onOpenPhotoModal(
                          activeStudent.photoRawDataUrl ??
                            activeStudent.photoDataUrl
                        );
                      } else {
                        photoInputRef.current?.click();
                      }
                    }}
                    style={{
                      left: pctX(1520),
                      top: pctY(1612),
                      width: pctX(470),
                      height: pctY(705),
                    }}
                    className="group absolute flex cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-transparent transition hover:border-[#fe6e00] hover:bg-[#fe6e00]/15"
                    title="Klik untuk upload atau atur pas foto"
                  >
                    <span className="flex items-center gap-1 rounded bg-black/85 px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow-sm transition group-hover:opacity-100">
                      <ImageIcon className="h-3 w-3 text-[#fe6e00]" />
                      {activeStudent.photoDataUrl ? "Atur Foto" : "Upload Foto"}
                    </span>
                  </button>

                  {renderInlinePopover("front")}
                </div>
              </div>
            )}

            {/* BACK PAGE */}
            {(activeSide === "both" || activeSide === "back") && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--cc-fg-muted)]">
                  <span>
                    Halaman 2 (Belakang / Transkrip) —{" "}
                    <span className="font-mono text-[var(--cc-fg)]">
                      {activeStudent.fileBaseName} 2.png
                    </span>
                  </span>
                  <span className="text-[#fe6e00]">
                    Garis putus-putus tabel: seret untuk geser, tarik sudut untuk ubah ukuran, klik untuk edit isi tabel
                  </span>
                </div>

                <div
                  ref={backOverlayRef}
                  className="relative aspect-[3508/2480] w-full overflow-hidden rounded-[8px] border border-[var(--cc-border-strong)] bg-white shadow-md select-none"
                >
                  <canvas
                    ref={backCanvasRef}
                    className="block h-full w-full"
                  />

                  {/* Click-to-edit overlays for Back Page text */}
                  {renderClickableZone(
                    "back",
                    "certNo",
                    tableGeom?.certNoBox,
                    "No. Sertifikat"
                  )}
                  {renderClickableZone(
                    "back",
                    "name",
                    tableGeom?.metaItemBoxes?.name,
                    "Nama Siswa"
                  )}
                  {renderClickableZone(
                    "back",
                    "course",
                    tableGeom?.metaItemBoxes?.course,
                    "Nama Kursus"
                  )}
                  {renderClickableZone(
                    "back",
                    "predicate",
                    tableGeom?.metaItemBoxes?.predicate,
                    "Predikat"
                  )}
                  {renderClickableZone(
                    "back",
                    "expiry",
                    tableGeom?.expiryBox,
                    "Masa Berlaku"
                  )}

                  {/* Optional Right Metadata Drag Handle (only when Position Controls open) */}
                  {showPositionControls && (
                    <div
                      style={{
                        left: pctX(2130 + effectiveLayout.metaOffsetX),
                        top: pctY(895 + effectiveLayout.metaOffsetY),
                        width: pctX(1260),
                        height: pctY(285),
                      }}
                      className="pointer-events-none absolute rounded border-2 border-dashed border-[#3080ff]/75"
                    >
                      <div
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          dragRef.current = {
                            kind: "meta-move",
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: effectiveLayout.metaOffsetX,
                            origY: effectiveLayout.metaOffsetY,
                            moved: true,
                          };
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="pointer-events-auto absolute -top-6 right-0 inline-flex cursor-move items-center gap-1 rounded bg-[#3080ff] px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs"
                        title="Seret untuk memindahkan blok Identitas Kanan"
                      >
                        <Move className="h-2.5 w-2.5" />
                        Geser Identitas Kanan
                      </div>
                    </div>
                  )}

                  {/* Transcript Table Dashed Positioning Frame (ALWAYS visible per user request) */}
                  <div
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      dragRef.current = {
                        kind: "table-move",
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: effectiveLayout.tableX,
                        origY: effectiveLayout.tableY,
                        moved: false,
                      };
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: pctX(tblX),
                      top: pctY(tblY),
                      width: pctX(tblW),
                      height: pctY(tblH),
                    }}
                    className="group absolute cursor-move border-2 border-dashed border-[#fe6e00]/80 bg-[#fe6e00]/[0.03] transition hover:border-[#fe6e00] hover:bg-[#fe6e00]/[0.06]"
                    title="Seret untuk geser posisi tabel, atau klik untuk edit isi tabel transkrip"
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTranscriptModal();
                      }}
                      className="absolute -top-6 left-0 inline-flex items-center gap-1 rounded bg-[#fe6e00] px-2 py-0.5 text-[10px] font-semibold text-white opacity-90 shadow-xs transition hover:bg-[#ff6b00] group-hover:opacity-100"
                    >
                      <TableProperties className="h-3 w-3" />
                      Edit Tabel ({Math.round((tableGeom?.scale ?? effectiveLayout.tableFontScale) * 100)}%)
                    </button>

                    {/* Corner Resize Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        dragRef.current = {
                          kind: "table-resize",
                          startX: e.clientX,
                          startY: e.clientY,
                          origW: effectiveLayout.tableWidth,
                          origMaxH: effectiveLayout.tableMaxHeight,
                          moved: true,
                        };
                      }}
                      className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize rounded-[3px] border-2 border-white bg-[#fe6e00] shadow-md transition hover:scale-125"
                      title="Tarik sudut untuk ubah lebar & tinggi maksimal tabel"
                    />
                  </div>

                  {renderInlinePopover("back")}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Pas Foto & Hidden-by-default Position Controls */}
        <aside className="space-y-5">
          {/* Card 1: Pas Foto */}
          <div className="cc-card p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#fe6e00]/12 text-[#fe6e00]">
                <ImageIcon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--cc-fg)]">
                  Pas Foto (Opsional)
                </h3>
                <p className="text-xs text-[var(--cc-fg-muted)]">
                  Rasio 2:3 di kotak abu-abu halaman depan
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex h-24 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)]">
                {activeStudent.photoDataUrl ? (
                  <img
                    src={activeStudent.photoDataUrl}
                    alt={`Foto ${activeStudent.fullName}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="px-1 text-center text-[10px] font-medium text-[var(--cc-fg-muted)]">
                    Kotak Polos
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] bg-[#fe6e00] px-3 text-xs font-medium text-white transition hover:bg-[#ff6b00]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {activeStudent.photoDataUrl ? "Ganti Foto" : "Upload Pas Foto"}
                </button>

                {activeStudent.photoDataUrl && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPhotoModal(
                          activeStudent.photoRawDataUrl ??
                            activeStudent.photoDataUrl
                        )
                      }
                      className="inline-flex h-8 items-center justify-center rounded-[6px] border border-[var(--cc-border-strong)] px-2 text-xs font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                    >
                      Atur Crop
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchStudent({
                          photoDataUrl: null,
                          photoRawDataUrl: null,
                        })
                      }
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-[6px] border border-[#fb2c36]/30 bg-[#fb2c36]/10 px-2 text-xs font-semibold text-[#fb2c36] hover:bg-[#fb2c36]/15"
                    >
                      <Trash2 className="h-3 w-3" />
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Tombol Khusus Kontrol Penyesuaian Posisi (Sembunyi Secara Default) */}
          <div className="cc-card p-5 space-y-4">
            <button
              type="button"
              onClick={() => setShowPositionControls((v) => !v)}
              className={`flex w-full items-center justify-between gap-2 rounded-[8px] border px-3.5 py-2.5 text-left text-xs font-bold transition ${
                showPositionControls
                  ? "border-[#fe6e00] bg-[#fe6e00]/10 text-[#fe6e00]"
                  : "border-[var(--cc-border-strong)] bg-[var(--cc-surface-soft)] text-[var(--cc-fg)] hover:border-[#fe6e00]"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#fe6e00]" />
                {showPositionControls
                  ? "Sembunyikan Kontrol Posisi"
                  : "Atur Posisi & Ukuran"}
              </span>
              <Move className="h-3.5 w-3.5 opacity-70" />
            </button>

            {showPositionControls && (
              <div className="space-y-4 pt-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[var(--cc-fg-muted)]">
                    Geser langsung di gambar atau pakai kontrol di bawah.
                  </p>
                  <button
                    type="button"
                    onClick={onResetLayout}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                {/* Front Name Size & Offset */}
                <div className="space-y-2.5 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-3">
                  <p className="font-bold text-[var(--cc-fg)]">
                    Halaman 1 — Nama (Anydore)
                  </p>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--cc-fg-muted)]">
                        Ukuran Font
                      </span>
                      <span className="font-mono font-semibold">
                        {activeStudent.layout.nameFontSize} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={160}
                      max={420}
                      step={4}
                      value={activeStudent.layout.nameFontSize}
                      onChange={(e) =>
                        onUpdateLayout({ nameFontSize: Number(e.target.value) })
                      }
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                        Geser X (px)
                      </label>
                      <input
                        type="number"
                        value={activeStudent.layout.nameOffsetX}
                        onChange={(e) =>
                          onUpdateLayout({
                            nameOffsetX: Number(e.target.value) || 0,
                          })
                        }
                        className="cc-input h-8 w-full px-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                        Geser Y (px)
                      </label>
                      <input
                        type="number"
                        value={activeStudent.layout.nameOffsetY}
                        onChange={(e) =>
                          onUpdateLayout({
                            nameOffsetY: Number(e.target.value) || 0,
                          })
                        }
                        className="cc-input h-8 w-full px-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Back Transcript Table */}
                <div className="space-y-2.5 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-3">
                  <p className="font-bold text-[var(--cc-fg)]">
                    Halaman 2 — Tabel Transkrip
                  </p>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--cc-fg-muted)]">
                        Skala Font Tabel
                      </span>
                      <span className="font-mono font-semibold">
                        {Math.round(activeStudent.layout.tableFontScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.35}
                      step={0.02}
                      value={activeStudent.layout.tableFontScale}
                      onChange={(e) =>
                        onUpdateLayout({
                          tableFontScale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--cc-fg-muted)]">
                        Lebar Tabel
                      </span>
                      <span className="font-mono font-semibold">
                        {activeStudent.layout.tableWidth} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1200}
                      max={2500}
                      step={10}
                      value={activeStudent.layout.tableWidth}
                      onChange={(e) =>
                        onUpdateLayout({ tableWidth: Number(e.target.value) })
                      }
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--cc-fg-muted)]">
                        Batas Tinggi Maksimal
                      </span>
                      <span className="font-mono font-semibold">
                        {activeStudent.layout.tableMaxHeight} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={600}
                      max={1480}
                      step={10}
                      value={activeStudent.layout.tableMaxHeight}
                      onChange={(e) =>
                        onUpdateLayout({
                          tableMaxHeight: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                        Posisi X (px)
                      </label>
                      <input
                        type="number"
                        value={activeStudent.layout.tableX}
                        onChange={(e) =>
                          onUpdateLayout({
                            tableX: Number(e.target.value) || 100,
                          })
                        }
                        className="cc-input h-8 w-full px-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                        Posisi Y (px)
                      </label>
                      <input
                        type="number"
                        value={activeStudent.layout.tableY}
                        onChange={(e) =>
                          onUpdateLayout({
                            tableY: Number(e.target.value) || 875,
                          })
                        }
                        className="cc-input h-8 w-full px-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Metadata */}
                <div className="space-y-2.5 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-3">
                  <p className="font-bold text-[var(--cc-fg)]">
                    Halaman 2 — Identitas Kanan
                  </p>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-[var(--cc-fg-muted)]">
                        Skala Font
                      </span>
                      <span className="font-mono font-semibold">
                        {Math.round(activeStudent.layout.metaFontScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.25}
                      step={0.02}
                      value={activeStudent.layout.metaFontScale}
                      onChange={(e) =>
                        onUpdateLayout({
                          metaFontScale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}
