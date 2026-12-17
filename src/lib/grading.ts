import { StudentCertificate, TranscriptRow } from "@/types/certificate";
import { monthToRoman } from "./dates";

export function scoreToGradeLetter(score: number): string {
  if (score >= 95) return "A";
  if (score >= 90) return "AB";
  if (score >= 85) return "B";
  if (score >= 80) return "BC";
  if (score >= 75) return "C";
  if (score >= 70) return "D";
  return "E";
}

export function gradeLetterToPredicate(letter: string): string {
  const map: Record<string, string> = {
    A: "Istimewa",
    AB: "Sangat Baik",
    B: "Baik",
    BC: "Cukup Baik",
    C: "Cukup",
    D: "Kurang",
    E: "Kurang Sekali",
  };
  return map[letter.trim().toUpperCase()] ?? "Baik";
}

export function recomputeTranscriptMetrics(rows: TranscriptRow[]): {
  rows: TranscriptRow[];
  averageScore: number;
  averageGrade: string;
  predicate: string;
  totalJp: number;
} {
  let sumScore = 0;
  let scoreCount = 0;
  let totalJp = 0;

  const updatedRows = rows.map((row) => {
    if (row.kind !== "item") return row;
    let keterangan = row.keterangan;
    if (typeof row.nilai === "number" && Number.isFinite(row.nilai)) {
      sumScore += row.nilai;
      scoreCount += 1;
      keterangan = scoreToGradeLetter(row.nilai);
    }
    if (typeof row.jp === "number" && Number.isFinite(row.jp)) {
      totalJp += row.jp;
    }
    return {
      ...row,
      keterangan,
    };
  });

  const averageScore = scoreCount > 0 ? sumScore / scoreCount : 0;
  const averageGrade = scoreCount > 0 ? scoreToGradeLetter(averageScore) : "B";
  const predicate = gradeLetterToPredicate(averageGrade);

  return {
    rows: updatedRows,
    averageScore,
    averageGrade,
    predicate,
    totalJp,
  };
}

export function formatIndonesianDecimal(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace(".", ",");
}

// Canonical Indonesian front honorific/academic titles
const FRONT_TITLES: Record<string, string> = {
  dr: "Dr.",
  drs: "Drs.",
  dra: "Dra.",
  ir: "Ir.",
  prof: "Prof.",
  h: "H.",
  hj: "Hj.",
  kh: "K.H.",
  ust: "Ust.",
  ns: "Ns.",
};

// Canonical Indonesian & international trailing academic degrees (EYD/PUEBI)
const BACK_DEGREES: Record<string, string> = {
  sm: "S.M.",
  se: "S.E.",
  st: "S.T.",
  sh: "S.H.",
  sp: "S.P.",
  spt: "S.Pt.",
  spi: "S.Pi.",
  ss: "S.S.",
  sn: "S.Sn.",
  skom: "S.Kom.",
  spd: "S.Pd.",
  ssi: "S.Si.",
  spsi: "S.Psi.",
  ssos: "S.Sos.",
  sak: "S.Ak.",
  sakt: "S.Akt.",
  sars: "S.Ars.",
  sds: "S.Ds.",
  sag: "S.Ag.",
  sgz: "S.Gz.",
  sfarm: "S.Farm.",
  skep: "S.Kep.",
  skeb: "S.Keb.",
  skm: "S.K.M.",
  shut: "S.Hut.",
  sstat: "S.Stat.",
  smat: "S.Mat.",
  sip: "S.I.P.",
  sap: "S.A.P.",
  sei: "S.E.I.",
  shi: "S.H.I.",
  sikom: "S.I.Kom.",
  strkom: "S.Tr.Kom.",
  strt: "S.Tr.T.",
  strak: "S.Tr.Ak.",
  strpar: "S.Tr.Par.",
  mm: "M.M.",
  mt: "M.T.",
  mh: "M.H.",
  me: "M.E.",
  ma: "M.A.",
  mkom: "M.Kom.",
  mpd: "M.Pd.",
  msi: "M.Si.",
  mpsi: "M.Psi.",
  msos: "M.Sos.",
  mak: "M.Ak.",
  makt: "M.Akt.",
  mba: "M.B.A.",
  msc: "M.Sc.",
  meng: "M.Eng.",
  mhum: "M.Hum.",
  mkn: "M.Kn.",
  mfarm: "M.Farm.",
  mkep: "M.Kep.",
  mars: "M.Ars.",
  mkes: "M.Kes.",
  amd: "A.Md.",
  amdkom: "A.Md.Kom.",
  amdak: "A.Md.Ak.",
  amdt: "A.Md.T.",
  amdkep: "A.Md.Kep.",
  amdfarm: "A.Md.Farm.",
  phd: "Ph.D.",
  bsc: "B.Sc.",
  ba: "B.A.",
  beng: "B.Eng.",
  bcom: "B.Com.",
  apt: "Apt.",
  ak: "Ak.",
  ca: "CA",
  cpa: "CPA",
};

function normalizeDegreeKey(token: string): string {
  return token.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function formatDegreeToken(token: string): string {
  const key = normalizeDegreeKey(token);
  if (BACK_DEGREES[key]) return BACK_DEGREES[key];
  // Generic dotted degree fallback (e.g., "S.Tr.Pel.")
  if (token.includes(".")) {
    const parts = token.split(".").filter(Boolean);
    return (
      parts
        .map((seg) =>
          seg.length === 1
            ? seg.toUpperCase()
            : seg[0].toUpperCase() + seg.slice(1).toLowerCase()
        )
        .join(".") + "."
    );
  }
  return token[0].toUpperCase() + token.slice(1).toLowerCase();
}

export function smartTitleCase(input: string): string {
  const cleaned = input.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";

  const uppercaseTokens = new Set(["BIM", "UI", "UX", "SQL", "PHP", "HTML", "CSS", "AI"]);

  return cleaned
    .split(" ")
    .map((word) => {
      const bare = word.replace(/[^a-zA-Z0-9]/g, "");
      if (uppercaseTokens.has(bare.toUpperCase())) {
        return word.toUpperCase();
      }
      const key = normalizeDegreeKey(word);
      if (word.includes(".") && BACK_DEGREES[key]) {
        return BACK_DEGREES[key];
      }
      if (word.includes(".")) {
        const trailingDot = word.endsWith(".");
        const trailingComma = word.endsWith(",");
        const rawNoComma = trailingComma ? word.slice(0, -1) : word;
        const formatted = rawNoComma
          .split(".")
          .map((seg) => {
            if (!seg) return "";
            if (uppercaseTokens.has(seg.toUpperCase())) return seg.toUpperCase();
            return seg[0].toUpperCase() + seg.slice(1).toLowerCase();
          })
          .join(".");
        return formatted + (trailingComma ? "," : trailingDot && !formatted.endsWith(".") ? "." : "");
      }
      return word
        .split("-")
        .map((part) => {
          if (!part) return "";
          return part[0].toUpperCase() + part.slice(1).toLowerCase();
        })
        .join("-");
    })
    .join(" ");
}

/**
 * Formats an Indonesian full name including optional front honorifics (Dr., Ir., H., Prof.)
 * and back academic degrees (S.M., S.Kom., M.M., A.Md., etc.) with proper EYD punctuation.
 */
export function formatIndonesianNameWithDegrees(
  rawName: string,
  extraDegree?: string
): string {
  let combined = rawName.replace(/\s+/g, " ").trim();
  if (!combined) return "";

  if (extraDegree && extraDegree.trim()) {
    const cleanExtra = extraDegree.trim().replace(/^,?\s*/, "");
    if (!combined.toLowerCase().includes(cleanExtra.toLowerCase())) {
      combined = `${combined}, ${cleanExtra}`;
    }
  }

  // Split by comma into [baseNameAndFrontTitles, ...degreeChunks]
  const commaParts = combined
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  let basePart = commaParts[0] ?? "";
  const rawDegreeTokens: string[] = [];
  for (let i = 1; i < commaParts.length; i++) {
    for (const tk of commaParts[i].split(/\s+/)) {
      if (tk.trim()) rawDegreeTokens.push(tk.trim());
    }
  }

  // Also detect trailing degree tokens attached to basePart without comma (e.g. "BUDI SANTOSO S.KOM. M.M.")
  const baseWords = basePart.split(/\s+/).filter(Boolean);
  const extractedTrailingDegrees: string[] = [];
  while (baseWords.length > 1) {
    const last = baseWords[baseWords.length - 1];
    const key = normalizeDegreeKey(last);
    // Treat as back degree if in BACK_DEGREES and (has dot or is an explicit multi-char degree or follows comma pattern)
    const looksLikeDegree =
      Boolean(BACK_DEGREES[key]) && (last.includes(".") || key.length >= 2);
    // Avoid mistaking plain first/last name "St" or "Ma" without dot unless unambiguous (>= 3 chars like "Skom"/"Amd" or has dot)
    const unambiguous =
      last.includes(".") || (Boolean(BACK_DEGREES[key]) && key.length >= 3);
    if (looksLikeDegree && unambiguous) {
      extractedTrailingDegrees.unshift(baseWords.pop()!);
    } else {
      break;
    }
  }

  const allBackDegrees = [...extractedTrailingDegrees, ...rawDegreeTokens].map(
    formatDegreeToken
  );

  // Format front titles vs core name words
  const formattedBaseWords: string[] = [];
  let inFrontPrefix = true;
  for (let i = 0; i < baseWords.length; i++) {
    const w = baseWords[i];
    const key = normalizeDegreeKey(w);
    if (
      inFrontPrefix &&
      i < baseWords.length - 1 &&
      FRONT_TITLES[key] &&
      (w.includes(".") || key.length >= 2)
    ) {
      // Special: keep single-letter "H" only if followed by another word and has dot or is clearly "H."
      if (key === "h" && !w.includes(".")) {
        formattedBaseWords.push("H.");
      } else {
        formattedBaseWords.push(FRONT_TITLES[key]);
      }
      continue;
    }
    inFrontPrefix = false;
    formattedBaseWords.push(smartTitleCase(w));
  }

  const mainStr = formattedBaseWords.join(" ");
  if (allBackDegrees.length === 0) return mainStr;
  return `${mainStr}, ${allBackDegrees.join(", ")}`;
}

export function formatCertificateNumber(
  cert: Pick<
    StudentCertificate,
    "ecNumber" | "courseCode" | "issueMonth" | "branchCode" | "issueYear"
  >
): string {
  const ec = cert.ecNumber.trim() || "000000";
  const course = cert.courseCode.trim().toUpperCase() || "EC";
  const roman = monthToRoman(cert.issueMonth);
  const branch = cert.branchCode.trim().toUpperCase() || "SDA";
  const year = cert.issueYear || new Date().getFullYear();
  return `NO. EC / ${ec} / ${course} / ${roman} / ${branch} / ${year}`;
}

export function extractRawEcDigits(rawNoEc: string): string {
  const s = rawNoEc.trim();
  if (!s) return "";
  if (s.includes("/")) {
    const parts = s.split("/").map((p) => p.trim());
    if (parts.length >= 2 && parts[1]) return parts[1];
  }
  return s.replace(/^NO\.?\s*/i, "").replace(/^EC[\-\s:]*/i, "").trim();
}

export function extractFirstNameForFile(fullName: string): string {
  const clean = fullName.replace(/[<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "SERTIFIKAT";
  const tokens = clean.split(" ");
  // Skip front honorific like "Dr.", "Ir.", "H.", "Prof." when picking filename base
  for (const tok of tokens) {
    const key = normalizeDegreeKey(tok);
    if (FRONT_TITLES[key]) continue;
    const stripped = tok.replace(/[.,]+$/, "").toUpperCase();
    if (stripped) return stripped;
  }
  return tokens[0].replace(/[.,]+$/, "").toUpperCase() || "SERTIFIKAT";
}

export function assignUniqueFileBaseNames(
  students: StudentCertificate[]
): StudentCertificate[] {
  const counts = new Map<string, number>();
  return students.map((s) => {
    const base = (s.fileBaseName || extractFirstNameForFile(s.fullName))
      .trim()
      .toUpperCase();
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    const uniqueBase = seen === 0 ? base : `${base}-${seen + 1}`;
    return {
      ...s,
      fileBaseName: uniqueBase,
    };
  });
}

let measureCanvasCtx: CanvasRenderingContext2D | null = null;

function measureAnydoreWidth(text: string, fontSizePx = 348): number {
  if (typeof document !== "undefined") {
    if (!measureCanvasCtx) {
      const c = document.createElement("canvas");
      measureCanvasCtx = c.getContext("2d");
    }
    if (measureCanvasCtx) {
      measureCanvasCtx.font = `400 ${fontSizePx}px "Anydore", cursive`;
      return measureCanvasCtx.measureText(text).width;
    }
  }
  // Approximate fallback in non-DOM environments
  return text.length * (fontSizePx * 0.36);
}

const MUHAMMAD_RE = /^(muhammad|mohammad|mohamad|mochammad|muchammad|muhamad|mohamed|muh\.?|moh\.?|moch\.?)$/i;
const AHMAD_RE = /^(ahmad|achmad|akhmad)$/i;

/**
 * Shortens overly long student names so Anydore stays consistently at 83.6pt (348px):
 * 1. Preserves front titles (Dr., Ir., H., Prof.) and trailing degrees (S.M., S.Kom., M.M.).
 * 2. Prioritizes abbreviating Muhammad/Ahmad -> M./A. first (e.g. "Muhammad Bintang..." -> "M. Bintang...").
 * 3. If still too long, abbreviates remaining trailing/middle core words to initials.
 */
export function abbreviateLongName(
  name: string,
  maxWidthPx = 3040,
  fontSizePx = 348
): { displayName: string; wasAbbreviated: boolean } {
  const cleaned = formatIndonesianNameWithDegrees(name);
  if (!cleaned) return { displayName: "", wasAbbreviated: false };

  if (measureAnydoreWidth(cleaned, fontSizePx) <= maxWidthPx) {
    return { displayName: cleaned, wasAbbreviated: false };
  }

  // Separate trailing academic degrees after the first comma
  const commaIdx = cleaned.indexOf(",");
  const mainPart = (commaIdx >= 0 ? cleaned.slice(0, commaIdx) : cleaned).trim();
  const suffixPart = commaIdx >= 0 ? cleaned.slice(commaIdx) : "";

  const words = mainPart.split(" ").filter(Boolean);
  if (words.length <= 1) {
    return { displayName: cleaned, wasAbbreviated: false };
  }

  // Track which indices are front titles (do not re-abbreviate) vs core name words
  let firstCoreIdx = 0;
  while (
    firstCoreIdx < words.length - 1 &&
    FRONT_TITLES[normalizeDegreeKey(words[firstCoreIdx])]
  ) {
    firstCoreIdx++;
  }

  const working = [...words];
  let changed = false;

  // Pass 1: Abbreviate "Muhammad" variants -> "M." and "Ahmad/Achmad" variants -> "A." first!
  for (let i = firstCoreIdx; i < working.length; i++) {
    const w = working[i];
    if (MUHAMMAD_RE.test(w)) {
      working[i] = "M.";
      changed = true;
      const candidate = working.join(" ") + suffixPart;
      if (measureAnydoreWidth(candidate, fontSizePx) <= maxWidthPx) {
        return { displayName: candidate, wasAbbreviated: true };
      }
    } else if (AHMAD_RE.test(w)) {
      working[i] = "A.";
      changed = true;
      const candidate = working.join(" ") + suffixPart;
      if (measureAnydoreWidth(candidate, fontSizePx) <= maxWidthPx) {
        return { displayName: candidate, wasAbbreviated: true };
      }
    }
  }

  // Pass 2: If still too long, abbreviate remaining words from back toward front,
  // ensuring at least one full core given name remains (so e.g. "A. Zidan M. A." never becomes "A. Z. M. A.")
  let minKeepIdx = firstCoreIdx;
  if (/^[MA]\.$/.test(working[firstCoreIdx]) && firstCoreIdx + 1 < working.length) {
    minKeepIdx = firstCoreIdx + 1;
  }
  for (let i = working.length - 1; i > minKeepIdx; i--) {
    const w = working[i];
    if (/^[A-Za-z]\.?$/.test(w)) continue;
    working[i] = `${w[0].toUpperCase()}.`;
    changed = true;
    const candidate = working.join(" ") + suffixPart;
    if (measureAnydoreWidth(candidate, fontSizePx) <= maxWidthPx) {
      return { displayName: candidate, wasAbbreviated: true };
    }
  }

  return {
    displayName: working.join(" ") + suffixPart,
    wasAbbreviated: changed,
  };
}
