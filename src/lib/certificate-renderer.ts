import {
  BranchProfile,
  CellTextStyle,
  StudentCertificate,
  TranscriptRichRun,
  TranscriptRow,
} from "@/types/certificate";
import { formatCertificateNumber, formatIndonesianDecimal } from "./grading";

export const CERT_WIDTH = 3508;
export const CERT_HEIGHT = 2480;

// Convert CorelDRAW / Excel typographic points (pt) to 300-DPI canvas pixels
export const ptToPx = (pt: number) => (pt * 300) / 72;

const COLOR_NAVY = "#1D295C";
const COLOR_ORANGE = "#FF7A00";
const COLOR_DARK = "#2B2A29";
const COLOR_PHOTO_BG = "#C8CBD7";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imageCache.delete(url);
      reject(err);
    };
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

let fontsReadyPromise: Promise<void> | null = null;

export function ensureCertificateFontsLoaded(): Promise<void> {
  if (fontsReadyPromise) return fontsReadyPromise;
  fontsReadyPromise = (async () => {
    if (typeof document === "undefined" || !document.fonts) return;
    await Promise.allSettled([
      document.fonts.load('400 348px "Anydore"'),
      document.fonts.load('700 254px "Exotc350 Bd BT"'),
      document.fonts.load('400 66px "Poppins"'),
      document.fonts.load('500 66px "Poppins"'),
      document.fonts.load('600 66px "Poppins"'),
      document.fonts.load('700 66px "Poppins"'),
      document.fonts.load('900 66px "Poppins"'),
      document.fonts.load('400 50px "CalibriCert"'),
      document.fonts.load('700 50px "CalibriCert"'),
      document.fonts.load('italic 400 50px "CalibriCert"'),
      document.fonts.load('italic 700 50px "CalibriCert"'),
      document.fonts.load('400 50px "TimesNewRomanCert"'),
      document.fonts.load('700 50px "TimesNewRomanCert"'),
      document.fonts.load('italic 400 50px "TimesNewRomanCert"'),
      document.fonts.load('italic 700 50px "TimesNewRomanCert"'),
      document.fonts.load('400 50px "ArialCert"'),
      document.fonts.load('700 50px "ArialCert"'),
      document.fonts.load('italic 400 50px "ArialCert"'),
      document.fonts.load('400 50px "CourierNewCert"'),
      document.fonts.load('italic 400 50px "CourierNewCert"'),
    ]);
    await document.fonts.ready;
  })();
  return fontsReadyPromise;
}

function mapExcelFontFamily(excelFontName: string): string {
  const safeName = excelFontName.replace(/["'\\;]/g, "").trim();
  const lower = safeName.toLowerCase();
  if (lower.includes("times")) {
    return '"TimesNewRomanCert", "Times New Roman", serif';
  }
  if (lower.includes("calibri")) {
    return '"CalibriCert", Calibri, sans-serif';
  }
  if (lower.includes("arial")) {
    return '"ArialCert", Arial, sans-serif';
  }
  if (lower.includes("courier")) {
    return '"CourierNewCert", "Courier New", monospace';
  }
  return `"${safeName || "Calibri"}", "CalibriCert", sans-serif`;
}

function buildCanvasFontFromStyle(
  style: Partial<CellTextStyle> | undefined,
  scale: number,
  fixedPt: number,
  defaultBold = false
): string {
  const family = mapExcelFontFamily(style?.fontFamily || "Calibri");
  const px = Math.max(14, ptToPx(fixedPt) * scale);
  const weight = (style?.bold ?? defaultBold) ? 700 : 400;
  const italic = style?.italic ? "italic " : "";
  return `${italic}${weight} ${px}px ${family}`;
}

export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FrontGeometry {
  certNo: HitBox;
  name: HitBox;
  course: HitBox;
  predicate: HitBox;
  duration: HitBox;
  photo: HitBox;
  expiry: HitBox;
}

interface TextSegment {
  text: string;
  color: string;
  weight: number;
  fieldId?: "course" | "predicate" | "duration";
}

function drawCenteredRichLines(
  ctx: CanvasRenderingContext2D,
  explicitLines: TextSegment[][],
  centerX: number,
  startBaselineY: number,
  maxLineWidth: number,
  baseFontSize: number,
  lineHeight: number
): Partial<Record<"course" | "predicate" | "duration", HitBox>> {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const boxes: Partial<Record<"course" | "predicate" | "duration", HitBox>> = {};

  explicitLines.forEach((segments, lineIdx) => {
    let fontSize = baseFontSize;
    const measureLine = (fs: number) =>
      segments.reduce((acc, seg) => {
        ctx.font = `${seg.weight} ${fs}px "Poppins", sans-serif`;
        return acc + ctx.measureText(seg.text).width;
      }, 0);

    let totalW = measureLine(fontSize);
    while (totalW > maxLineWidth && fontSize > 40) {
      fontSize -= 1.5;
      totalW = measureLine(fontSize);
    }

    let cursorX = centerX - totalW / 2;
    const y = startBaselineY + lineIdx * lineHeight;
    for (const seg of segments) {
      ctx.font = `${seg.weight} ${fontSize}px "Poppins", sans-serif`;
      ctx.fillStyle = seg.color;
      ctx.fillText(seg.text, cursorX, y);
      const segW = ctx.measureText(seg.text).width;
      if (seg.fieldId) {
        boxes[seg.fieldId] = {
          x: Math.max(80, cursorX - 18),
          y: y - fontSize * 0.95,
          w: Math.max(180, segW + 36),
          h: fontSize * 1.32,
        };
      }
      cursorX += segW;
    }
  });

  return boxes;
}

function drawTopLogosAndSK(
  ctx: CanvasRenderingContext2D,
  tutwuriImg: HTMLImageElement,
  pemdaImg: HTMLImageElement,
  elipsImg: HTMLImageElement,
  branch: BranchProfile
) {
  // Align both top-left logos cleanly along the exact same top & bottom box (y=110..269, h=159)
  const logoTopY = 110;
  const logoHeight = 159;

  // 1. Logo Tut Wuri Handayani + SK DINAS PENDIDIKAN
  const twCx = 308;
  const twW = logoHeight * (tutwuriImg.width / tutwuriImg.height);
  ctx.drawImage(tutwuriImg, twCx - twW / 2, logoTopY, twW, logoHeight);

  // 2. Logo Pemda (Kab. Sidoarjo / Kota Surabaya) + SK DINAS TENAGA KERJA
  const pemdaCx = 712;
  const pemdaW = logoHeight * (pemdaImg.width / pemdaImg.height);
  ctx.drawImage(
    pemdaImg,
    pemdaCx - pemdaW / 2,
    logoTopY,
    pemdaW,
    logoHeight
  );

  // SK Texts: Poppins Regular 7.8pt (= 32.5px at 300 DPI) aligned symmetrically below logos
  const skFontSize = ptToPx(7.8);
  const skLineHeight = 38;
  const skStartY = 318;

  ctx.fillStyle = COLOR_DARK;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 ${skFontSize}px "Poppins", sans-serif`;

  branch.skPendidikanLines.forEach((line, idx) => {
    ctx.fillText(line, twCx, skStartY + idx * skLineHeight);
  });

  branch.skDisnakerLines.forEach((line, idx) => {
    ctx.fillText(line, pemdaCx, skStartY + idx * skLineHeight);
  });

  // 3. Elips Academy Top Logo (centered)
  const elipsTargetW = 455;
  const elipsTargetH = elipsTargetW * (elipsImg.height / elipsImg.width);
  ctx.drawImage(
    elipsImg,
    CERT_WIDTH / 2 - elipsTargetW / 2,
    112,
    elipsTargetW,
    elipsTargetH
  );
}

function drawSignatureBlock(
  ctx: CanvasRenderingContext2D,
  sigImg: HTMLImageElement,
  branch: BranchProfile,
  variant: "front" | "back"
) {
  const baseX = variant === "front" ? 2379 : 2364;
  const sigW = variant === "front" ? 880 : 815;
  const sigH = sigW * (sigImg.height / sigImg.width);
  const sigX = variant === "front" ? 2295 : 2358;
  const sigY = 2045 - sigH;

  ctx.drawImage(sigImg, sigX, sigY, sigW, sigH);

  // Signature horizontal line
  ctx.strokeStyle = COLOR_DARK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(baseX, 2068);
  ctx.lineTo(baseX + 912, 2068);
  ctx.stroke();

  // Signer Name: Poppins SemiBold 17pt (= 70.83px)
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLOR_DARK;
  ctx.font = `600 ${ptToPx(17)}px "Poppins", sans-serif`;
  ctx.fillText(branch.signerName, baseX, 2172);

  // Signer Title: Poppins SemiBold 15.4pt (= 64.17px), orange
  ctx.fillStyle = COLOR_ORANGE;
  ctx.font = `600 ${ptToPx(15.4)}px "Poppins", sans-serif`;
  ctx.fillText(branch.signerTitle, baseX, 2246);
}

function drawBottomExpiryPillText(
  ctx: CanvasRenderingContext2D,
  expiryText: string
) {
  // Navy pill spans X=[1357..3447] (cx=2402), Y=[2373..2479] (cy=2427)
  // Poppins SemiBold 12pt (= 50px)
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fontSize = ptToPx(12);
  ctx.font = `600 ${fontSize}px "Poppins", sans-serif`;
  const maxW = 1860;
  while (ctx.measureText(expiryText).width > maxW && fontSize > 32) {
    fontSize -= 2;
    ctx.font = `600 ${fontSize}px "Poppins", sans-serif`;
  }
  ctx.fillText(expiryText, 2402, 2427);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export async function renderFrontPage(
  canvas: HTMLCanvasElement,
  student: StudentCertificate,
  branch: BranchProfile
): Promise<FrontGeometry | null> {
  await ensureCertificateFontsLoaded();
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const [baseImg, tutwuriImg, pemdaImg, elipsImg, sigImg, photoImg] =
    await Promise.all([
      loadImage("/assets/base-front.png"),
      loadImage("/assets/logo-tutwuri.png"),
      loadImage(branch.logoPemdaUrl),
      loadImage("/assets/logo-elips.png"),
      loadImage(branch.signatureUrl),
      student.photoDataUrl
        ? loadImage(student.photoDataUrl).catch(() => null)
        : Promise.resolve(null),
    ]);

  // 1. Background
  ctx.clearRect(0, 0, CERT_WIDTH, CERT_HEIGHT);
  ctx.drawImage(baseImg, 0, 0, CERT_WIDTH, CERT_HEIGHT);

  // 2. Top Logos + SK
  drawTopLogosAndSK(ctx, tutwuriImg, pemdaImg, elipsImg, branch);

  // 3. Title "SERTIFIKAT": Exotc350 Bd BT 61pt (= 254.17px)
  ctx.fillStyle = COLOR_NAVY;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${ptToPx(61)}px "Exotc350 Bd BT", "Poppins", sans-serif`;
  ctx.fillText("SERTIFIKAT", CERT_WIDTH / 2, 622);

  // 4. Certificate Number: Poppins SemiBold 21.4pt (= 89.17px)
  const certNo = formatCertificateNumber(student);
  ctx.font = `600 ${ptToPx(21.4)}px "Poppins", sans-serif`;
  ctx.fillStyle = COLOR_NAVY;
  ctx.fillText(certNo, CERT_WIDTH / 2, 756);
  const certNoW = Math.max(900, ctx.measureText(certNo).width + 100);
  const certNoBox: HitBox = {
    x: CERT_WIDTH / 2 - certNoW / 2,
    y: 668,
    w: certNoW,
    h: 112,
  };

  // 5. "DIBERIKAN KEPADA": Poppins SemiBold 15.4pt (= 64.17px)
  ctx.fillStyle = COLOR_DARK;
  ctx.font = `600 ${ptToPx(15.4)}px "Poppins", sans-serif`;
  ctx.fillText("DIBERIKAN KEPADA", CERT_WIDTH / 2, 878);

  // 6. Student Name: Anydore fixed at 83.6pt (= 348.33px, or user override)
  const nameCx = CERT_WIDTH / 2 + student.layout.nameOffsetX;
  const nameCy = 1105 + student.layout.nameOffsetY;
  ctx.font = `400 ${student.layout.nameFontSize}px "Anydore", cursive`;
  ctx.fillStyle = COLOR_NAVY;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(student.fullName, nameCx, nameCy);
  const measuredNameW = Math.min(
    2960,
    Math.max(900, ctx.measureText(student.fullName || "Nama").width + 160)
  );
  const nameH = Math.max(240, student.layout.nameFontSize * 1.05);
  const nameBox: HitBox = {
    x: nameCx - measuredNameW / 2,
    y: nameCy - nameH / 2,
    w: measuredNameW,
    h: nameH,
  };

  // 7. Completion Paragraph (strict 3 lines matching AFRIL_1.png):
  //    Poppins Medium 16pt, with Kursus & Predikat in Poppins Black 16pt orange
  const courseUpper = (student.courseName || "KURSUS").toUpperCase();
  const predUpper = (student.predicate || "BAIK").toUpperCase();
  const paraFontPx = ptToPx(16);
  const explicitLines: TextSegment[][] = [
    [
      { text: "Telah menyelesaikan materi kursus ", color: COLOR_DARK, weight: 500 },
      { text: courseUpper, color: COLOR_ORANGE, weight: 900, fieldId: "course" },
      { text: " dengan predikat ", color: COLOR_DARK, weight: 500 },
      { text: predUpper, color: COLOR_ORANGE, weight: 900, fieldId: "predicate" },
    ],
    [
      {
        text: "dan memenuhi syarat pendidikan yang telah ditentukan untuk memperoleh",
        color: COLOR_DARK,
        weight: 500,
      },
    ],
    [
      {
        text: `sertifikat dengan durasi pembelajaran ${student.durationHours} jam.`,
        color: COLOR_DARK,
        weight: 500,
        fieldId: "duration",
      },
    ],
  ];

  const paraBoxes = drawCenteredRichLines(
    ctx,
    explicitLines,
    CERT_WIDTH / 2,
    1354,
    3080,
    paraFontPx,
    92
  );

  // 8. Gray Photo Box (or uploaded student photo)
  const photoBox = { x: 1520, y: 1612, w: 470, h: 705 };
  if (photoImg) {
    drawCoverImage(ctx, photoImg, photoBox.x, photoBox.y, photoBox.w, photoBox.h);
  } else {
    ctx.fillStyle = COLOR_PHOTO_BG;
    ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
  }

  // 9. Signature Block
  drawSignatureBlock(ctx, sigImg, branch, "front");

  // 10. Bottom Expiry Text
  drawBottomExpiryPillText(ctx, student.expiryText);
  const expiryBox: HitBox = { x: 1357, y: 2373, w: 2090, h: 106 };

  return {
    certNo: certNoBox,
    name: nameBox,
    course: paraBoxes.course ?? { x: 1100, y: 1290, w: 700, h: 90 },
    predicate: paraBoxes.predicate ?? { x: 2150, y: 1290, w: 460, h: 90 },
    duration: paraBoxes.duration ?? { x: 1100, y: 1475, w: 1300, h: 90 },
    photo: photoBox,
    expiry: expiryBox,
  };
}

interface RichWordToken {
  text: string;
  font: string;
  color: string;
  width: number;
  fontPx: number;
}

interface RichWrappedLine {
  tokens: RichWordToken[];
  maxFontPx: number;
}

function wrapRichRunsForCell(
  ctx: CanvasRenderingContext2D,
  runs: TranscriptRichRun[],
  maxWidth: number,
  scale: number,
  fixedPt = 11.5
): RichWrappedLine[] {
  // Split runs by explicit newline first so each logical line keeps indentation & wraps cleanly
  interface SubLineRun {
    run: TranscriptRichRun;
    text: string;
  }
  const logicalLines: SubLineRun[][] = [[]];

  for (const run of runs) {
    const parts = run.text.split("\n");
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) logicalLines.push([]);
      if (parts[i]) {
        logicalLines[logicalLines.length - 1].push({ run, text: parts[i] });
      }
    }
  }

  const wrappedLines: RichWrappedLine[] = [];
  const uniformFontPx = Math.max(14, ptToPx(fixedPt) * scale);

  for (const lRuns of logicalLines) {
    if (lRuns.length === 0) {
      wrappedLines.push({
        tokens: [],
        maxFontPx: uniformFontPx,
      });
      continue;
    }

    // Preserve leading spaces of the logical line
    const firstText = lRuns[0].text;
    const indentMatch = firstText.match(/^(\s+)/);
    const indentStr = indentMatch ? indentMatch[1] : "";
    const indentRun = lRuns[0].run;
    const indentFont = buildCanvasFontFromStyle(indentRun, scale, fixedPt);
    ctx.font = indentFont;
    const indentWidth = indentStr ? ctx.measureText(indentStr).width : 0;

    // Build word tokens
    const tokens: RichWordToken[] = [];
    lRuns.forEach((lr, rIdx) => {
      const str = rIdx === 0 && indentStr ? lr.text.slice(indentStr.length) : lr.text;
      const font = buildCanvasFontFromStyle(lr.run, scale, fixedPt);
      const color = lr.run.colorHex || "#000000";
      ctx.font = font;
      const parts = str.split(/(\s+)/);
      for (const p of parts) {
        if (!p) continue;
        tokens.push({
          text: p,
          font,
          color,
          width: ctx.measureText(p).width,
          fontPx: uniformFontPx,
        });
      }
    });

    let curTokens: RichWordToken[] = indentStr
      ? [
          {
            text: indentStr,
            font: indentFont,
            color: indentRun.colorHex || "#000000",
            width: indentWidth,
            fontPx: uniformFontPx,
          },
        ]
      : [];
    let curW = indentWidth;

    const pushCurrent = () => {
      while (
        curTokens.length > 0 &&
        /^\s+$/.test(curTokens[curTokens.length - 1].text) &&
        curTokens.length > (indentStr ? 1 : 0)
      ) {
        curTokens.pop();
      }
      wrappedLines.push({ tokens: curTokens, maxFontPx: uniformFontPx });
    };

    for (const tok of tokens) {
      const isSpace = /^\s+$/.test(tok.text);
      const hasContent = curTokens.length > (indentStr ? 1 : 0);
      if (!hasContent && isSpace) continue;

      if (curW + tok.width > maxWidth && hasContent && !isSpace) {
        pushCurrent();
        const contIndent = indentStr ? `${indentStr}  ` : "";
        ctx.font = indentFont;
        const contW = contIndent ? ctx.measureText(contIndent).width : 0;
        curTokens = contIndent
          ? [
              {
                text: contIndent,
                font: indentFont,
                color: indentRun.colorHex || "#000000",
                width: contW,
                fontPx: uniformFontPx,
              },
              tok,
            ]
          : [tok];
        curW = contW + tok.width;
      } else {
        curTokens.push(tok);
        curW += tok.width;
      }
    }
    pushCurrent();
  }

  return wrappedLines;
}

export interface TableGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  colWidths: [number, number, number, number];
  headerHeight: number;
  summaryHeight: number;
  overflowed?: boolean;
  certNoBox?: HitBox;
  metaItemBoxes?: {
    name: HitBox;
    course: HitBox;
    predicate: HitBox;
  };
  expiryBox?: HitBox;
  rowLayouts: Array<{
    row: TranscriptRow;
    wrappedLines: RichWrappedLine[];
    lineHeight: number;
    height: number;
  }>;
}

export function computeTableLayout(
  ctx: CanvasRenderingContext2D,
  student: StudentCertificate
): TableGeometry {
  const { tableX, tableY, tableWidth, tableMaxHeight, tableFontScale } =
    student.layout;

  // Match the uploaded transcript reference proportions (wide MATERI, snug NILAI/KETERANGAN/JP)
  const colWidths: [number, number, number, number] = [
    Math.round(tableWidth * 0.685),
    Math.round(tableWidth * 0.085),
    Math.round(tableWidth * 0.165),
    0,
  ];
  colWidths[3] = tableWidth - colWidths[0] - colWidths[1] - colWidths[2];

  const HEADER_PT = 14;
  const BODY_PT = 12;

  const measureAtScale = (scale: number): TableGeometry => {
    const padX = Math.max(8, Math.round(14 * scale));
    const padY = Math.max(4, Math.round(7 * scale));

    const headerHeight = Math.max(
      34,
      Math.round(ptToPx(HEADER_PT) * scale * 1.36)
    );
    const summaryHeight = Math.max(
      30,
      Math.round(ptToPx(BODY_PT) * scale * 1.36)
    );

    const rowLayouts = student.transcriptRows.map((row) => {
      if (row.kind === "spacer") {
        return {
          row,
          wrappedLines: [],
          lineHeight: 0,
          height: Math.max(12, Math.round(28 * scale)),
        };
      }

      const isSection = row.kind === "section";
      const baseStyle: CellTextStyle = isSection
        ? {
            fontFamily: "Times New Roman",
            fontSizePt: BODY_PT,
            bold: true,
            italic: false,
          }
        : {
            fontFamily: "Times New Roman",
            fontSizePt: BODY_PT,
            bold: false,
            italic: row.materiStyle?.italic ?? false,
          };
      const runs: TranscriptRichRun[] =
        !isSection && row.materiRuns && row.materiRuns.length > 0
          ? row.materiRuns
          : [{ ...baseStyle, text: isSection ? row.materi.toUpperCase() : row.materi }];

      const availW = colWidths[0] - padX * 2;
      const wrappedLines = wrapRichRunsForCell(
        ctx,
        runs,
        availW,
        scale,
        BODY_PT
      );
      const uniformPx = Math.max(14, ptToPx(BODY_PT) * scale);
      const lineHeight = Math.round(uniformPx * 1.18);
      const minRowH = Math.round(uniformPx * 1.24 + padY);
      const textH = wrappedLines.length * lineHeight + padY * 2;
      return {
        row,
        wrappedLines,
        lineHeight,
        height: Math.max(minRowH, textH),
      };
    });

    const totalHeight =
      headerHeight +
      rowLayouts.reduce((sum, r) => sum + r.height, 0) +
      summaryHeight;

    return {
      x: tableX,
      y: tableY,
      width: tableWidth,
      height: totalHeight,
      scale,
      colWidths,
      headerHeight,
      summaryHeight,
      rowLayouts,
    };
  };

  let currentScale = tableFontScale;
  let geom = measureAtScale(currentScale);
  while (geom.height > tableMaxHeight && currentScale > 0.36) {
    const ratio = tableMaxHeight / geom.height;
    const nextScale = Math.max(
      0.35,
      currentScale * Math.min(0.95, Math.sqrt(ratio))
    );
    if (Math.abs(nextScale - currentScale) < 0.005) break;
    currentScale = nextScale;
    geom = measureAtScale(currentScale);
  }

  return geom;
}

function drawTranscriptTable(
  ctx: CanvasRenderingContext2D,
  student: StudentCertificate
): TableGeometry {
  const geom = computeTableLayout(ctx, student);
  const {
    x,
    y,
    width,
    height,
    scale,
    colWidths,
    headerHeight,
    summaryHeight,
    rowLayouts,
  } = geom;

  const padX = Math.max(8, Math.round(14 * scale));
  const colX = [
    x,
    x + colWidths[0],
    x + colWidths[0] + colWidths[1],
    x + colWidths[0] + colWidths[1] + colWidths[2],
    x + width,
  ];

  const calibriBold14 = `700 ${Math.max(15, ptToPx(14) * scale)}px "CalibriCert", Calibri, sans-serif`;
  const calibriBold12 = `700 ${Math.max(14, ptToPx(12) * scale)}px "CalibriCert", Calibri, sans-serif`;

  // 1. Header Row: Calibri Bold 14pt
  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = calibriBold14;
  const hdrMidY = y + headerHeight / 2;
  ctx.fillText("MATERI", colX[0] + colWidths[0] / 2, hdrMidY);
  ctx.fillText("NILAI", colX[1] + colWidths[1] / 2, hdrMidY);
  ctx.fillText("KETERANGAN", colX[2] + colWidths[2] / 2, hdrMidY);
  ctx.fillText("JP", colX[3] + colWidths[3] / 2, hdrMidY);

  const blackDividerYs: number[] = [];

  // 2. Data Rows
  let cursorY = y + headerHeight;
  for (let i = 0; i < rowLayouts.length; i++) {
    const { row, wrappedLines, lineHeight, height: rowH } = rowLayouts[i];

    if (row.kind !== "spacer") {
      const isSection = row.kind === "section";

      // Draw MATERI lines (Times New Roman 12pt; section uppercase bold; items regular + italic from Excel)
      const blockH = wrappedLines.length * lineHeight;
      const startTextY = cursorY + (rowH - blockH) / 2 + lineHeight * 0.74;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";

      wrappedLines.forEach((wl, li) => {
        let curX = colX[0] + padX;
        const lineY = startTextY + li * lineHeight;
        for (const tok of wl.tokens) {
          ctx.font = tok.font;
          ctx.fillStyle = "#000000";
          ctx.fillText(tok.text, curX, lineY);
          curX += tok.width;
        }
      });

      if (!isSection) {
        const midY = cursorY + rowH / 2;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#000000";
        ctx.font = calibriBold12;

        // NILAI (Calibri Bold 12pt)
        if (row.nilai !== null) {
          const valStr = Number.isInteger(row.nilai)
            ? String(row.nilai)
            : formatIndonesianDecimal(row.nilai, 2);
          ctx.fillText(valStr, colX[1] + colWidths[1] / 2, midY);
        }

        // KETERANGAN (Calibri Bold 12pt)
        if (row.keterangan) {
          ctx.fillText(row.keterangan, colX[2] + colWidths[2] / 2, midY);
        }

        // JP (Calibri Bold 12pt)
        if (row.jp !== null) {
          ctx.fillText(String(row.jp), colX[3] + colWidths[3] / 2, midY);
        }
      }
    }

    cursorY += rowH;

    if (i < rowLayouts.length - 1) {
      const nextRow = rowLayouts[i + 1].row;
      // Black box border above & below spacer rows, or right above a section header
      if (row.kind === "spacer" || nextRow.kind === "spacer" || nextRow.kind === "section") {
        blackDividerYs.push(cursorY);
      } else {
        ctx.strokeStyle = "#C8C8C8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, cursorY);
        ctx.lineTo(x + width, cursorY);
        ctx.stroke();
      }
    }
  }

  // 3. Summary / Total Row: Calibri Bold 12pt
  const sumMidY = cursorY + summaryHeight / 2;
  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = calibriBold12;

  ctx.fillText(
    formatIndonesianDecimal(student.averageScore, 2),
    colX[1] + colWidths[1] / 2,
    sumMidY
  );
  ctx.fillText(student.averageGrade, colX[2] + colWidths[2] / 2, sumMidY);
  ctx.fillText(String(student.durationHours), colX[3] + colWidths[3] / 2, sumMidY);

  // 4. Crisp Black Borders
  const borderW = Math.max(2.5, 3.5 * Math.min(1, scale + 0.15));
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = borderW;
  ctx.strokeRect(x, y, width, height);

  ctx.beginPath();
  ctx.moveTo(x, y + headerHeight);
  ctx.lineTo(x + width, y + headerHeight);
  ctx.moveTo(x, cursorY);
  ctx.lineTo(x + width, cursorY);
  for (const divY of blackDividerYs) {
    ctx.moveTo(x, divY);
    ctx.lineTo(x + width, divY);
  }
  for (let c = 1; c <= 3; c++) {
    ctx.moveTo(colX[c], y);
    ctx.lineTo(colX[c], y + height);
  }
  ctx.stroke();

  return geom;
}

function wrapPlainLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = current + " " + words[i];
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  lines.push(current);
  return lines;
}

export async function renderBackPage(
  canvas: HTMLCanvasElement,
  student: StudentCertificate,
  branch: BranchProfile
): Promise<TableGeometry | null> {
  await ensureCertificateFontsLoaded();
  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const [baseImg, tutwuriImg, pemdaImg, elipsImg, sigImg] = await Promise.all([
    loadImage("/assets/base-back.png"),
    loadImage("/assets/logo-tutwuri.png"),
    loadImage(branch.logoPemdaUrl),
    loadImage("/assets/logo-elips.png"),
    loadImage(branch.signatureUrl),
  ]);

  // 1. Background
  ctx.clearRect(0, 0, CERT_WIDTH, CERT_HEIGHT);
  ctx.drawImage(baseImg, 0, 0, CERT_WIDTH, CERT_HEIGHT);

  // 2. Top Logos + SK
  drawTopLogosAndSK(ctx, tutwuriImg, pemdaImg, elipsImg, branch);

  // 3. Title "TRANSKRIP NILAI": Exotc350 Bd BT 61pt (= 254.17px)
  ctx.fillStyle = COLOR_NAVY;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${ptToPx(61)}px "Exotc350 Bd BT", "Poppins", sans-serif`;
  ctx.fillText("TRANSKRIP NILAI", CERT_WIDTH / 2, 622);

  // 4. Certificate Number: Poppins SemiBold 21.4pt (= 89.17px)
  const certNo = formatCertificateNumber(student);
  ctx.font = `600 ${ptToPx(21.4)}px "Poppins", sans-serif`;
  ctx.fillStyle = COLOR_NAVY;
  ctx.fillText(certNo, CERT_WIDTH / 2, 756);
  const certNoW = Math.max(900, ctx.measureText(certNo).width + 100);
  const certNoBox: HitBox = {
    x: CERT_WIDTH / 2 - certNoW / 2,
    y: 668,
    w: certNoW,
    h: 112,
  };

  // 5. Transcript Table
  const tableGeom = drawTranscriptTable(ctx, student);
  tableGeom.overflowed = tableGeom.height > student.layout.tableMaxHeight;
  tableGeom.certNoBox = certNoBox;

  // 6. Right-side Metadata Block:
  //    Labels ("Nama", "Kursus", "Predikat", ":") -> Poppins SemiBold 16.1pt (= 67.08px)
  //    Values (fullName, courseName, predicate)   -> Poppins Black 16.1pt (= 67.08px), orange
  const metaScale = student.layout.metaFontScale;
  const metaSize = ptToPx(16.1) * metaScale;
  const metaLineStep = Math.round(78 * metaScale);
  const baseMetaX = 2144 + student.layout.metaOffsetX;
  const colonX = baseMetaX + Math.round(310 * metaScale);
  const valX = baseMetaX + Math.round(358 * metaScale);
  const maxValW = Math.max(360, CERT_WIDTH - 75 - valX);

  let rowY = 960 + student.layout.metaOffsetY;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  const metaEntries: Array<{
    key: "name" | "course" | "predicate";
    label: string;
    value: string;
  }> = [
    { key: "name", label: "Nama", value: student.fullName },
    { key: "course", label: "Kursus", value: student.courseName },
    { key: "predicate", label: "Predikat", value: student.predicate },
  ];
  const metaBoxes: Record<"name" | "course" | "predicate", HitBox> = {
    name: { x: baseMetaX, y: 895, w: 1260, h: 80 },
    course: { x: baseMetaX, y: 975, w: 1260, h: 80 },
    predicate: { x: baseMetaX, y: 1055, w: 1260, h: 80 },
  };

  for (const entry of metaEntries) {
    const startEntryY = rowY - metaSize * 0.9;
    ctx.fillStyle = COLOR_NAVY;
    ctx.font = `600 ${metaSize}px "Poppins", sans-serif`;
    ctx.fillText(entry.label, baseMetaX, rowY);

    ctx.fillStyle = COLOR_ORANGE;
    ctx.font = `600 ${metaSize}px "Poppins", sans-serif`;
    ctx.fillText(":", colonX, rowY);

    ctx.font = `900 ${metaSize}px "Poppins", sans-serif`;
    ctx.fillStyle = COLOR_ORANGE;
    if (ctx.measureText(entry.value).width > maxValW) {
      const wrapped = wrapPlainLines(ctx, entry.value, maxValW);
      wrapped.forEach((ln, li) => {
        ctx.fillText(ln, valX, rowY + li * Math.round(metaSize * 1.15));
      });
      const consumedH =
        metaLineStep + (wrapped.length - 1) * Math.round(metaSize * 1.15);
      metaBoxes[entry.key] = {
        x: baseMetaX - 10,
        y: startEntryY,
        w: CERT_WIDTH - 65 - (baseMetaX - 10),
        h: consumedH,
      };
      rowY += consumedH;
    } else {
      ctx.fillText(entry.value, valX, rowY);
      metaBoxes[entry.key] = {
        x: baseMetaX - 10,
        y: startEntryY,
        w: CERT_WIDTH - 65 - (baseMetaX - 10),
        h: metaLineStep,
      };
      rowY += metaLineStep;
    }
  }
  tableGeom.metaItemBoxes = metaBoxes;

  // 7. Signature Block
  drawSignatureBlock(ctx, sigImg, branch, "back");

  // 8. Bottom Expiry Text
  drawBottomExpiryPillText(ctx, student.expiryText);
  tableGeom.expiryBox = { x: 1357, y: 2373, w: 2090, h: 106 };

  return tableGeom;
}
