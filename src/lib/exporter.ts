import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { BranchProfile, StudentCertificate } from "@/types/certificate";
import { getBranchProfile } from "./branches";
import {
  CERT_HEIGHT,
  CERT_WIDTH,
  renderBackPage,
  renderFrontPage,
  TableGeometry,
} from "./certificate-renderer";

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal mengonversi canvas ke PNG"));
      },
      "image/png",
      1.0
    );
  });
}

function sanitizeFileNamePart(raw: string): string {
  return raw.replace(/[<>:"/\\|?*]/g, "_").replace(/\s+/g, " ").trim();
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizeFileNamePart(filename) || "SERTIFIKAT";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface VerifiedStudentRender {
  student: StudentCertificate;
  frontBlob: Blob;
  backBlob: Blob;
  tableGeom: TableGeometry | null;
  errors: string[];
  warnings: string[];
}

export async function renderStudentPngBlobs(
  student: StudentCertificate,
  branch: BranchProfile
): Promise<{
  frontBlob: Blob;
  backBlob: Blob;
  frontWidth: number;
  frontHeight: number;
  backWidth: number;
  backHeight: number;
  tableGeom: TableGeometry | null;
}> {
  const frontCanvas = document.createElement("canvas");
  const backCanvas = document.createElement("canvas");
  await renderFrontPage(frontCanvas, student, branch);
  const tableGeom = await renderBackPage(backCanvas, student, branch);

  const [frontBlob, backBlob] = await Promise.all([
    canvasToPngBlob(frontCanvas),
    canvasToPngBlob(backCanvas),
  ]);
  return {
    frontBlob,
    backBlob,
    frontWidth: frontCanvas.width,
    frontHeight: frontCanvas.height,
    backWidth: backCanvas.width,
    backHeight: backCanvas.height,
    tableGeom,
  };
}

export async function renderAndVerifyStudent(
  student: StudentCertificate,
  allStudents: StudentCertificate[],
  branches: BranchProfile[]
): Promise<VerifiedStudentRender> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const name = student.fullName.trim();
  if (!name || name === "Nama Siswa Baru") {
    errors.push("Nama siswa masih kosong atau belum diisi.");
  }

  const ec = student.ecNumber.trim();
  if (!ec) {
    errors.push("Nomor EC masih kosong.");
  } else {
    const dupEc = allStudents.filter((s) => s.ecNumber.trim() === ec);
    if (dupEc.length > 1) {
      errors.push(`Nomor EC "${ec}" kembar dengan siswa lain.`);
    }
  }

  if (!student.courseName.trim()) {
    errors.push("Nama materi kursus masih kosong.");
  }

  if (!student.courseCode.trim()) {
    warnings.push("Kode kursus masih kosong.");
  }

  const base = student.fileBaseName.trim().toUpperCase();
  if (!base) {
    errors.push("Nama dasar file output masih kosong.");
  } else {
    const dupBase = allStudents.filter(
      (s) => s.fileBaseName.trim().toUpperCase() === base
    );
    if (dupBase.length > 1) {
      warnings.push(`Nama file "${base}" dipakai lebih dari 1 siswa.`);
    }
  }

  const itemCount = student.transcriptRows.filter(
    (r) => r.kind === "item"
  ).length;
  if (itemCount === 0) {
    errors.push("Tabel transkrip belum memiliki baris materi.");
  }

  if (!student.finishDateISO || student.expiryText.endsWith("-")) {
    warnings.push("Tanggal selesai belum diisi atau masa berlaku berakhir '-'.");
  }

  for (const w of student.warnings) {
    if (w.field === "namaPanjang") continue;
    warnings.push(w.message);
  }

  const branch = getBranchProfile(branches, student.branchCode);
  const rendered = await renderStudentPngBlobs(student, branch);

  if (
    rendered.frontWidth !== CERT_WIDTH ||
    rendered.frontHeight !== CERT_HEIGHT ||
    rendered.backWidth !== CERT_WIDTH ||
    rendered.backHeight !== CERT_HEIGHT
  ) {
    errors.push("Resolusi gambar hasil render tidak sesuai 3508×2480 px.");
  }

  if (rendered.frontBlob.size < 10_000 || rendered.backBlob.size < 10_000) {
    errors.push("Ukuran file PNG hasil render terlalu kecil / gagal terbentuk.");
  }

  if (rendered.tableGeom?.overflowed) {
    warnings.push(
      "Tabel transkrip melebihi batas tinggi maksimal. Pertimbangkan memperbesar batas tinggi di Step 3."
    );
  }

  return {
    student,
    frontBlob: rendered.frontBlob,
    backBlob: rendered.backBlob,
    tableGeom: rendered.tableGeom,
    errors,
    warnings,
  };
}

export async function assembleZipFromVerified(
  items: VerifiedStudentRender[]
): Promise<Blob> {
  const zip = new JSZip();
  const usedBases = new Map<string, number>();

  items.forEach((item, i) => {
    const rawBase =
      sanitizeFileNamePart(item.student.fileBaseName) || `SISWA-${i + 1}`;
    const key = rawBase.toUpperCase();
    const count = usedBases.get(key) ?? 0;
    usedBases.set(key, count + 1);
    const uniqueBase = count === 0 ? rawBase : `${rawBase}-${count + 1}`;

    zip.file(`${uniqueBase} 1.png`, item.frontBlob);
    zip.file(`${uniqueBase} 2.png`, item.backBlob);
  });
  return zip.generateAsync({ type: "blob" });
}

export async function assemblePdfFromVerified(
  items: VerifiedStudentRender[]
): Promise<Blob> {
  const A4_W_PT = (CERT_WIDTH / 300) * 72;
  const A4_H_PT = (CERT_HEIGHT / 300) * 72;
  const pdfDoc = await PDFDocument.create();

  for (const item of items) {
    const [frontBytes, backBytes] = await Promise.all([
      item.frontBlob.arrayBuffer(),
      item.backBlob.arrayBuffer(),
    ]);
    const frontImg = await pdfDoc.embedPng(frontBytes);
    const backImg = await pdfDoc.embedPng(backBytes);

    const p1 = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
    p1.drawImage(frontImg, { x: 0, y: 0, width: A4_W_PT, height: A4_H_PT });

    const p2 = pdfDoc.addPage([A4_W_PT, A4_H_PT]);
    p2.drawImage(backImg, { x: 0, y: 0, width: A4_W_PT, height: A4_H_PT });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
}

export async function downloadSingleStudentPngs(
  student: StudentCertificate,
  branch: BranchProfile
) {
  const { frontBlob, backBlob } = await renderStudentPngBlobs(student, branch);
  const base = student.fileBaseName.trim() || "SERTIFIKAT";
  triggerDownload(frontBlob, `${base} 1.png`);
  await new Promise((r) => setTimeout(r, 250));
  triggerDownload(backBlob, `${base} 2.png`);
}

export async function exportStudentPdf(
  students: StudentCertificate[],
  branches: BranchProfile[],
  filename: string,
  onProgress?: (current: number, total: number, label: string) => void
) {
  const verified: VerifiedStudentRender[] = [];
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    onProgress?.(i + 1, students.length, s.fullName);
    verified.push(await renderAndVerifyStudent(s, students, branches));
  }
  const blob = await assemblePdfFromVerified(verified);
  triggerDownload(blob, filename);
}

export async function exportBatchZip(
  students: StudentCertificate[],
  branches: BranchProfile[],
  zipFilename: string,
  onProgress?: (current: number, total: number, label: string) => void
) {
  const verified: VerifiedStudentRender[] = [];
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    onProgress?.(i + 1, students.length, s.fullName);
    verified.push(await renderAndVerifyStudent(s, students, branches));
  }
  const content = await assembleZipFromVerified(verified);
  triggerDownload(content, zipFilename);
}
