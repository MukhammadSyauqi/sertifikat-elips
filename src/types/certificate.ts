export type BranchCode = "SDA" | "SBY" | string;

export interface BranchProfile {
  code: BranchCode;
  name: string;
  cityLabel: string;
  logoPemdaUrl: string;
  skPendidikanLines: string[];
  skDisnakerLines: string[];
  signerName: string;
  signerTitle: string;
  signatureUrl: string;
  isCustom?: boolean;
}

export interface CourseCodeRule {
  code: string;
  label: string;
  keywords: string[];
}

export interface CellTextStyle {
  fontFamily: string; // e.g., "Times New Roman", "Calibri", "Arial", "Courier New"
  fontSizePt: number; // e.g., 12, 14, 11
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  colorHex?: string; // e.g., "#000000"
}

export interface TranscriptRichRun extends CellTextStyle {
  text: string;
}

export type TranscriptRowKind = "section" | "item" | "spacer";

export interface TranscriptRow {
  id: string;
  kind: TranscriptRowKind;
  materi: string;
  materiRuns?: TranscriptRichRun[];
  materiStyle?: CellTextStyle;
  nilai: number | null;
  nilaiStyle?: CellTextStyle;
  keterangan: string;
  keteranganStyle?: CellTextStyle;
  jp: number | null;
  jpStyle?: CellTextStyle;
}

export interface ValidationWarning {
  field: "durasi" | "predikat" | "tanggalFinish" | "noEc" | "courseCode" | "namaPanjang";
  message: string;
  excelValue?: string;
  computedValue?: string;
}

export interface LayoutOverrides {
  // Front page (3508 x 2480 coordinate space)
  nameFontSize: number; // fixed default 348 px (= 83.6 pt at 300 DPI)
  nameOffsetX: number;
  nameOffsetY: number;
  // Back page transcript table (3508 x 2480 coordinate space)
  tableX: number; // default 104
  tableY: number; // default 913
  tableWidth: number; // default 1970
  tableMaxHeight: number; // default 1385 (safe above bottom pill)
  tableFontScale: number; // multiplier 0.5..1.4, default 1.0 (auto-fits when needed)
  // Back page right metadata
  metaOffsetX: number;
  metaOffsetY: number;
  metaFontScale: number;
}

export interface StudentCertificate {
  id: string;
  sheetName: string;
  fileBaseName: string; // e.g., "AFRIL" -> "AFRIL 1.png" & "AFRIL 2.png"
  ecNumber: string; // e.g., "025439"
  rawNoEc: string;
  branchCode: BranchCode;
  courseName: string; // e.g., "Microsoft Office"
  courseCode: string; // e.g., "MO"
  issueMonth: number; // 1..12
  issueYear: number; // e.g., 2026
  finishDateISO: string | null; // YYYY-MM-DD
  finishDateRaw: string;
  expiryText: string;
  fullName: string; // Display name used on certificate (may be auto-shortened if long)
  rawFullName?: string; // Original full name from Excel before auto-abbreviation
  predicate: string; // Title Case e.g., "Sangat Baik"
  durationHours: number; // Total JP e.g., 20
  averageScore: number; // e.g., 93.67
  averageGrade: string; // e.g., "AB"
  transcriptRows: TranscriptRow[];
  tableHeaderStyles?: {
    materi?: CellTextStyle;
    nilai?: CellTextStyle;
    keterangan?: CellTextStyle;
    jp?: CellTextStyle;
  };
  tableSummaryStyles?: {
    nilai?: CellTextStyle;
    keterangan?: CellTextStyle;
    jp?: CellTextStyle;
  };
  photoDataUrl: string | null;
  photoRawDataUrl?: string | null;
  warnings: ValidationWarning[];
  layout: LayoutOverrides;
  excelMeta?: {
    bulanDaftar?: string;
    ttl?: string;
    tentor?: string;
    rawJamPelatihan?: string;
    rawPredikat?: string;
  };
}

export const DEFAULT_LAYOUT: LayoutOverrides = {
  nameFontSize: 348, // 83.6 pt * 300 / 72 = 348.33 px
  nameOffsetX: 0,
  nameOffsetY: 0,
  tableX: 100,
  tableY: 875,
  tableWidth: 2010,
  tableMaxHeight: 1450,
  tableFontScale: 1.0,
  metaOffsetX: 0,
  metaOffsetY: 0,
  metaFontScale: 1.0,
};
