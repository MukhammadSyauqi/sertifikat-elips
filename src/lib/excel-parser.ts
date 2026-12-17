import * as XLSX from "xlsx";
import {
  BranchCode,
  CourseCodeRule,
  DEFAULT_LAYOUT,
  StudentCertificate,
  TranscriptRow,
  ValidationWarning,
} from "@/types/certificate";
import { matchCourseCode } from "./course-codes";
import {
  buildExpirySentence,
  parseIndonesianOrExcelDate,
  toIsoDate,
} from "./dates";
import { ExtractedCellInfo, extractWorkbookCellStyles } from "./excel-styles";
import {
  abbreviateLongName,
  assignUniqueFileBaseNames,
  extractFirstNameForFile,
  extractRawEcDigits,
  formatIndonesianNameWithDegrees,
  recomputeTranscriptMetrics,
  smartTitleCase,
} from "./grading";

export interface ParseExcelOptions {
  branchCode: BranchCode;
  issueMonth: number;
  issueYear: number;
  courseRules: CourseCodeRule[];
}

function getCellValue(ws: XLSX.WorkSheet, r: number, c: number): unknown {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];
  if (!cell) return null;
  if (cell.v !== undefined && cell.v !== null) return cell.v;
  if (cell.w !== undefined && cell.w !== null) return cell.w;
  return null;
}

function getCellFormula(ws: XLSX.WorkSheet, r: number, c: number): string {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];
  return cell?.f ? String(cell.f) : "";
}

function getExtractedCell(
  styleMap: Map<string, ExtractedCellInfo> | undefined,
  r: number,
  c: number
): ExtractedCellInfo | undefined {
  if (!styleMap) return undefined;
  const addr = XLSX.utils.encode_cell({ r, c });
  return styleMap.get(addr);
}

function toNumeric(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.trim().replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function findTableHeader(ws: XLSX.WorkSheet, maxR: number, maxC: number) {
  for (let r = 0; r <= Math.min(maxR, 15); r++) {
    for (let c = 0; c <= Math.min(maxC, 8); c++) {
      const v = String(getCellValue(ws, r, c) ?? "").trim().toUpperCase();
      if (v === "MATERI") {
        let nilaiCol = c + 1;
        let ketCol = c + 2;
        let jpCol = c + 3;
        for (let cc = c + 1; cc <= Math.min(maxC, c + 6); cc++) {
          const hv = String(getCellValue(ws, r, cc) ?? "").trim().toUpperCase();
          if (hv === "NILAI") nilaiCol = cc;
          else if (hv === "KETERANGAN" || hv === "KET") ketCol = cc;
          else if (hv === "JP" || hv === "JAM") jpCol = cc;
        }
        return { headerRow: r, materiCol: c, nilaiCol, ketCol, jpCol };
      }
    }
  }
  return null;
}

function extractMetadata(
  ws: XLSX.WorkSheet,
  maxR: number,
  maxC: number,
  minMetaCol: number
): Record<string, unknown> {
  const meta: Record<string, unknown> = {};
  const labelMap: Array<[RegExp, string]> = [
    [/^NO\.?\s*EC$|^NO\.?\s*SERTIF/i, "noEc"],
    [/^BULAN\s*DAFTAR$/i, "bulanDaftar"],
    [/^NAMA(\s*SISWA|\s*PESERTA)?$/i, "nama"],
    [/^GELAR$/i, "gelar"],
    [/^TTL$|^TEMPAT.*LAHIR$/i, "ttl"],
    [/^TANGGAL\s*(FINISH|SELESAI|LULUS)|^TGL\.?\s*(FINISH|SELESAI)$/i, "tanggalFinish"],
    [/^TENTOR$|^INSTRUKTUR$/i, "tentor"],
    [/^MATERI$|^KURSUS$|^PROGRAM$/i, "materi"],
    [/^PREDIKAT$/i, "predikat"],
    [/^JAM\s*PELATIHAN$|^DURASI/i, "jamPelatihan"],
  ];

  for (let r = 0; r <= Math.min(maxR, 30); r++) {
    for (let c = minMetaCol; c <= Math.min(maxC, 18); c++) {
      const rawLabel = String(getCellValue(ws, r, c) ?? "").trim();
      if (!rawLabel) continue;
      for (const [re, key] of labelMap) {
        if (re.test(rawLabel) && !(key in meta)) {
          let val: unknown = null;
          for (let vc = c + 1; vc <= Math.min(maxC, c + 3); vc++) {
            const candidate = getCellValue(ws, r, vc);
            if (candidate !== null && String(candidate).trim() !== ":") {
              val = candidate;
              break;
            }
          }
          if (val !== null) {
            meta[key] = val;
          }
        }
      }
    }
  }
  return meta;
}

export function inferBranchFromFilename(fileName: string): BranchCode | null {
  const upper = fileName.toUpperCase();
  if (upper.includes("GUBENG") || upper.includes("SURABAYA") || upper.includes("SBY")) {
    return "SBY";
  }
  if (upper.includes("SIDOARJO") || upper.includes("SDA")) {
    return "SDA";
  }
  return null;
}

export async function parseExcelWorkbook(
  buffer: ArrayBuffer,
  options: ParseExcelOptions
): Promise<StudentCertificate[]> {
  const wb = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
    cellNF: true,
    cellFormula: true,
  });

  const allSheetStyles = await extractWorkbookCellStyles(buffer);
  const parsedStudents: StudentCertificate[] = [];

  for (let sIdx = 0; sIdx < wb.SheetNames.length; sIdx++) {
    const sheetName = wb.SheetNames[sIdx];
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws["!ref"]) continue;

    const range = XLSX.utils.decode_range(ws["!ref"]);
    const tablePos = findTableHeader(ws, range.e.r, range.e.c);
    if (!tablePos) continue;

    const sheetStyleMap = allSheetStyles.get(sheetName);
    const meta = extractMetadata(
      ws,
      range.e.r,
      range.e.c,
      tablePos.jpCol + 1
    );

    const tableHeaderStyles = {
      materi: { fontFamily: "Calibri", fontSizePt: 14, bold: true, italic: false },
      nilai: { fontFamily: "Calibri", fontSizePt: 14, bold: true, italic: false },
      keterangan: { fontFamily: "Calibri", fontSizePt: 14, bold: true, italic: false },
      jp: { fontFamily: "Calibri", fontSizePt: 14, bold: true, italic: false },
    };

    const tableSummaryStyles: StudentCertificate["tableSummaryStyles"] = {
      nilai: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
      keterangan: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
      jp: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
    };
    const rawRows: TranscriptRow[] = [];

    for (let r = tablePos.headerRow + 1; r <= range.e.r; r++) {
      const mVal = getCellValue(ws, r, tablePos.materiCol);
      const nVal = getCellValue(ws, r, tablePos.nilaiCol);
      const kVal = getCellValue(ws, r, tablePos.ketCol);
      const jVal = getCellValue(ws, r, tablePos.jpCol);

      const nFormula = getCellFormula(ws, r, tablePos.nilaiCol).toUpperCase();
      const jFormula = getCellFormula(ws, r, tablePos.jpCol).toUpperCase();

      const materiStr = mVal == null ? "" : String(mVal).replace(/\r\n/g, "\n").trim();
      const numNilai = toNumeric(nVal);
      const numJp = toNumeric(jVal);
      const ketStr = kVal == null ? "" : String(kVal).trim();

      const mCellInfo = getExtractedCell(sheetStyleMap, r, tablePos.materiCol);

      const isSummaryLabel = /^(TOTAL|JUMLAH|RATA[\-\s]?RATA)$/i.test(materiStr);
      const isSummaryFormula =
        nFormula.includes("AVERAGE") || jFormula.includes("SUM");
      if (
        (materiStr === "" || isSummaryLabel) &&
        (numNilai !== null || numJp !== null || isSummaryFormula)
      ) {
        break;
      }

      if (materiStr === "" && numNilai === null && ketStr === "" && numJp === null) {
        if (rawRows.length > 0 && rawRows[rawRows.length - 1].kind !== "spacer") {
          rawRows.push({
            id: `${sheetName}-sp-${r}`,
            kind: "spacer",
            materi: "",
            nilai: null,
            keterangan: "",
            jp: null,
          });
        }
        continue;
      }

      if (materiStr !== "" && numNilai === null && ketStr === "" && numJp === null) {
        const upperTitle = materiStr.toUpperCase();
        rawRows.push({
          id: `${sheetName}-sec-${r}`,
          kind: "section",
          materi: upperTitle,
          materiStyle: {
            fontFamily: "Times New Roman",
            fontSizePt: 12,
            bold: true,
            italic: false,
          },
          nilai: null,
          keterangan: "",
          jp: null,
        });
        continue;
      }

      // Normalize MATERI cell: Times New Roman 12pt regular, preserving italic & monospace formula runs from Excel
      const cellItalic = mCellInfo?.style?.italic ?? false;
      const normalizedRuns = mCellInfo?.richRuns?.map((run) => {
        const keepMono = run.fontFamily.toLowerCase().includes("courier");
        return {
          text: run.text,
          fontFamily: keepMono ? "Courier New" : "Times New Roman",
          fontSizePt: 12,
          bold: false,
          italic: run.italic,
          underline: run.underline,
          colorHex: "#000000",
        };
      });

      rawRows.push({
        id: `${sheetName}-row-${r}`,
        kind: "item",
        materi: materiStr,
        materiRuns: normalizedRuns,
        materiStyle: {
          fontFamily: "Times New Roman",
          fontSizePt: 12,
          bold: false,
          italic: cellItalic,
        },
        nilai: numNilai,
        nilaiStyle: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
        keterangan: ketStr,
        keteranganStyle: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
        jp: numJp,
        jpStyle: { fontFamily: "Calibri", fontSizePt: 12, bold: true, italic: false },
      });
    }

    while (rawRows.length > 0 && rawRows[rawRows.length - 1].kind === "spacer") {
      rawRows.pop();
    }

    const metrics = recomputeTranscriptMetrics(rawRows);
    const warnings: ValidationWarning[] = [];

    const rawNoEc = String(meta.noEc ?? "").trim();
    const ecNumber = extractRawEcDigits(rawNoEc);
    if (!ecNumber) {
      warnings.push({
        field: "noEc",
        message: "NO. EC kosong di Excel, harap isi manual.",
      });
    }

    const rawName = String(meta.nama ?? sheetName).trim();
    const rawDegree = meta.gelar ? String(meta.gelar).trim() : undefined;
    const formattedName = formatIndonesianNameWithDegrees(rawName, rawDegree);
    const { displayName, wasAbbreviated } = abbreviateLongName(
      formattedName,
      3040,
      DEFAULT_LAYOUT.nameFontSize
    );
    if (wasAbbreviated) {
      warnings.push({
        field: "namaPanjang",
        message: `Nama lengkap "${formattedName}" terlalu panjang untuk ukuran standar 83,6pt, sehingga otomatis disingkat menjadi "${displayName}". Bisa diedit manual jika perlu.`,
        excelValue: formattedName,
        computedValue: displayName,
      });
    }

    const rawCourse = String(meta.materi ?? "").trim();
    const courseName = smartTitleCase(rawCourse);
    const courseMatch = matchCourseCode(rawCourse, options.courseRules);
    if (!courseMatch.matched) {
      warnings.push({
        field: "courseCode",
        message: `Kode kursus untuk "${rawCourse || "-"}" tidak ada di daftar KODE SERTIF, dicek lagi (${courseMatch.code}).`,
      });
    }

    const rawFinish = meta.tanggalFinish ?? "";
    const finishDateRaw =
      rawFinish instanceof Date
        ? rawFinish.toISOString().slice(0, 10)
        : String(rawFinish).trim();
    const parsedFinish = parseIndonesianOrExcelDate(rawFinish);
    const finishDateISO = toIsoDate(parsedFinish);
    if (!finishDateISO) {
      warnings.push({
        field: "tanggalFinish",
        message: `Tanggal finish "${finishDateRaw || "-"}" tidak terbaca, masa berlaku perlu dicek.`,
      });
    }

    const rawJamStr = String(meta.jamPelatihan ?? "").trim();
    const rawJamMatch = rawJamStr.match(/(\d+(?:[.,]\d+)?)/);
    const excelHours = rawJamMatch ? Number(rawJamMatch[1].replace(",", ".")) : null;
    if (
      excelHours !== null &&
      metrics.totalJp > 0 &&
      Math.abs(excelHours - metrics.totalJp) > 0.01
    ) {
      warnings.push({
        field: "durasi",
        message: `Sel JAM PELATIHAN di Excel (${rawJamStr}) berbeda dengan total JP tabel (${metrics.totalJp} jam). Sistem memakai total JP tabel (${metrics.totalJp} jam).`,
        excelValue: rawJamStr,
        computedValue: `${metrics.totalJp} jam`,
      });
    }

    const rawPredStr = String(meta.predikat ?? "").trim();
    if (
      rawPredStr &&
      rawPredStr.toLowerCase() !== metrics.predicate.toLowerCase()
    ) {
      warnings.push({
        field: "predikat",
        message: `Sel PREDIKAT di Excel (${rawPredStr}) berbeda dengan rata-rata nilai tabel (${metrics.averageScore.toFixed(2).replace(".", ",")} / ${metrics.averageGrade} = ${metrics.predicate}). Sistem memakai hasil tabel (${metrics.predicate}).`,
        excelValue: rawPredStr,
        computedValue: metrics.predicate,
      });
    }

    parsedStudents.push({
      id: `student-${sIdx}-${Date.now()}`,
      sheetName,
      fileBaseName: extractFirstNameForFile(formattedName),
      ecNumber,
      rawNoEc,
      branchCode: options.branchCode,
      courseName,
      courseCode: courseMatch.code,
      issueMonth: options.issueMonth,
      issueYear: options.issueYear,
      finishDateISO,
      finishDateRaw,
      expiryText: buildExpirySentence(finishDateISO),
      fullName: displayName,
      rawFullName: formattedName,
      predicate: metrics.predicate,
      durationHours: metrics.totalJp > 0 ? metrics.totalJp : excelHours ?? 0,
      averageScore: metrics.averageScore,
      averageGrade: metrics.averageGrade,
      transcriptRows: metrics.rows,
      tableHeaderStyles,
      tableSummaryStyles,
      photoDataUrl: null,
      warnings,
      layout: {
        ...DEFAULT_LAYOUT,
      },
      excelMeta: {
        bulanDaftar: meta.bulanDaftar ? String(meta.bulanDaftar) : undefined,
        ttl: meta.ttl ? String(meta.ttl) : undefined,
        tentor: meta.tentor ? String(meta.tentor) : undefined,
        rawJamPelatihan: rawJamStr || undefined,
        rawPredikat: rawPredStr || undefined,
      },
    });
  }

  return assignUniqueFileBaseNames(parsedStudents);
}

export function createBlankManualStudent(
  options: ParseExcelOptions,
  index = 1
): StudentCertificate {
  const defaultRows: TranscriptRow[] = [
    {
      id: `manual-sec-${Date.now()}`,
      kind: "section",
      materi: "DESAIN GRAFIS",
      nilai: null,
      keterangan: "",
      jp: null,
    },
    {
      id: `manual-row-1-${Date.now()}`,
      kind: "item",
      materi: "1. Materi Pertemuan 1",
      nilai: 90,
      keterangan: "AB",
      jp: 2,
    },
    {
      id: `manual-row-2-${Date.now()}`,
      kind: "item",
      materi: "2. Materi Pertemuan 2",
      nilai: 90,
      keterangan: "AB",
      jp: 2,
    },
  ];
  const metrics = recomputeTranscriptMetrics(defaultRows);
  const now = new Date();
  const finishIso = now.toISOString().slice(0, 10);

  return {
    id: `manual-${index}-${Date.now()}`,
    sheetName: `Manual ${index}`,
    fileBaseName: `SISWA-${index}`,
    ecNumber: "025000",
    rawNoEc: "",
    branchCode: options.branchCode,
    courseName: "Desain Grafis",
    courseCode: "DG",
    issueMonth: options.issueMonth,
    issueYear: options.issueYear,
    finishDateISO: finishIso,
    finishDateRaw: finishIso,
    expiryText: buildExpirySentence(finishIso),
    fullName: "Nama Siswa Baru",
    rawFullName: "Nama Siswa Baru",
    predicate: metrics.predicate,
    durationHours: metrics.totalJp,
    averageScore: metrics.averageScore,
    averageGrade: metrics.averageGrade,
    transcriptRows: metrics.rows,
    photoDataUrl: null,
    warnings: [],
    layout: { ...DEFAULT_LAYOUT },
  };
}
