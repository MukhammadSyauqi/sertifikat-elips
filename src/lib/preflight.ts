import { StudentCertificate } from "@/types/certificate";

export interface PreflightIssue {
  id: string;
  studentId: string;
  studentName: string;
  sheetName: string;
  severity: "error" | "warning";
  message: string;
}

export function runBatchPreflightCheck(
  students: StudentCertificate[]
): PreflightIssue[] {
  const issues: PreflightIssue[] = [];

  // 1. Check duplicate EC numbers
  const ecBuckets = new Map<string, StudentCertificate[]>();

  for (const s of students) {
    const ec = s.ecNumber.trim();
    if (ec) {
      const list = ecBuckets.get(ec) ?? [];
      list.push(s);
      ecBuckets.set(ec, list);
    }
  }

  for (const [ec, list] of ecBuckets.entries()) {
    if (list.length > 1) {
      const names = list.map((x) => x.fullName || x.sheetName).join(", ");
      for (const s of list) {
        issues.push({
          id: `dup-ec-${s.id}`,
          studentId: s.id,
          studentName: s.fullName || s.sheetName,
          sheetName: s.sheetName,
          severity: "error",
          message: `Nomor EC "${ec}" kembar dengan siswa lain (${names}).`,
        });
      }
    }
  }

  // 2. Check missing required fields & transcript rows per student
  for (const s of students) {
    const name = s.fullName.trim();
    if (!name || name === "Nama Siswa Baru") {
      issues.push({
        id: `empty-name-${s.id}`,
        studentId: s.id,
        studentName: s.sheetName,
        sheetName: s.sheetName,
        severity: "error",
        message: "Nama siswa masih kosong atau belum diisi.",
      });
    }

    if (!s.ecNumber.trim()) {
      issues.push({
        id: `empty-ec-${s.id}`,
        studentId: s.id,
        studentName: name || s.sheetName,
        sheetName: s.sheetName,
        severity: "error",
        message: "Nomor EC masih kosong.",
      });
    }

    if (!s.courseName.trim()) {
      issues.push({
        id: `empty-course-${s.id}`,
        studentId: s.id,
        studentName: name || s.sheetName,
        sheetName: s.sheetName,
        severity: "error",
        message: "Nama materi kursus masih kosong.",
      });
    }

    if (!s.finishDateISO || s.expiryText.endsWith("-")) {
      issues.push({
        id: `empty-finish-${s.id}`,
        studentId: s.id,
        studentName: name || s.sheetName,
        sheetName: s.sheetName,
        severity: "warning",
        message: "Tanggal finish belum terisi / masa berlaku berakhir '-'.",
      });
    }

    const itemCount = s.transcriptRows.filter((r) => r.kind === "item").length;
    if (itemCount === 0) {
      issues.push({
        id: `empty-rows-${s.id}`,
        studentId: s.id,
        studentName: name || s.sheetName,
        sheetName: s.sheetName,
        severity: "error",
        message: "Tabel transkrip belum memiliki baris materi nilai.",
      });
    }

    for (const w of s.warnings) {
      if (w.field === "namaPanjang") continue; // info only, already handled cleanly
      issues.push({
        id: `warn-${w.field}-${s.id}`,
        studentId: s.id,
        studentName: name || s.sheetName,
        sheetName: s.sheetName,
        severity: "warning",
        message: w.message,
      });
    }
  }

  return issues;
}
