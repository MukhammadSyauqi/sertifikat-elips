const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_ALIASES: Record<string, number> = {
  januari: 1,
  january: 1,
  jan: 1,
  februari: 2,
  february: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  june: 6,
  jun: 6,
  juli: 7,
  july: 7,
  jul: 7,
  agustus: 8,
  august: 8,
  agu: 8,
  aug: 8,
  ags: 8,
  september: 9,
  sept: 9,
  sep: 9,
  oktober: 10,
  october: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nopember: 11,
  nop: 11,
  desember: 12,
  december: 12,
  des: 12,
  dec: 12,
};

const ROMAN_MONTHS = [
  "",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

export function monthToRoman(month: number): string {
  return ROMAN_MONTHS[month] ?? "I";
}

export function getMonthNameId(month: number): string {
  return MONTHS_ID[month - 1] ?? "Januari";
}

export interface ParsedDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function parseIndonesianOrExcelDate(
  raw: unknown
): ParsedDateParts | null {
  if (raw == null || raw === "") return null;

  // Handle JS Date (e.g. from SheetJS cellDates)
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return {
      year: raw.getFullYear(),
      month: raw.getMonth() + 1,
      day: raw.getDate(),
    };
  }

  // Handle Excel serial number
  if (typeof raw === "number" && raw > 20000 && raw < 90000) {
    // Excel epoch: 1899-12-30 UTC
    const utcDays = Math.floor(raw);
    const d = new Date(Date.UTC(1899, 11, 30 + utcDays));
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
    };
  }

  // Clean stray apostrophes, multiple spaces, commas, slashes, dashes
  const cleaned = String(raw)
    .replace(/['"`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  // Format: YYYY-MM-DD
  const iso = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return {
      year: Number(iso[1]),
      month: Number(iso[2]),
      day: Number(iso[3]),
    };
  }

  // Format: DD/MM/YYYY or DD-MM-YYYY
  const dmyNum = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyNum) {
    return {
      day: Number(dmyNum[1]),
      month: Number(dmyNum[2]),
      year: Number(dmyNum[3]),
    };
  }

  // Format: "1 SEPTEMBER 2026" or "31 AGUSTUS 2026" or "02 Juni 2026"
  const dmyText = cleaned.match(/^(\d{1,2})[\s\-\/]+([a-zA-Z]+)[\s,\-\/]+(\d{2,4})$/);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const mKey = dmyText[2].toLowerCase();
    const month = MONTH_ALIASES[mKey];
    let year = Number(dmyText[3]);
    if (year < 100) year += 2000;
    if (month && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  return null;
}

export function toIsoDate(parts: ParsedDateParts | null): string | null {
  if (!parts) return null;
  const mm = String(parts.month).padStart(2, "0");
  const dd = String(parts.day).padStart(2, "0");
  return `${parts.year}-${mm}-${dd}`;
}

export function formatIndonesianDate(parts: ParsedDateParts): string {
  const dd = String(parts.day).padStart(2, "0");
  const monthName = getMonthNameId(parts.month);
  return `${dd} ${monthName} ${parts.year}`;
}

export function addYearsToIso(isoDate: string | null, years: number): ParsedDateParts | null {
  if (!isoDate) return null;
  const parsed = parseIndonesianOrExcelDate(isoDate);
  if (!parsed) return null;
  const targetYear = parsed.year + years;
  // Handle Feb 29 leap year edge case
  const maxDay = new Date(targetYear, parsed.month, 0).getDate();
  return {
    year: targetYear,
    month: parsed.month,
    day: Math.min(parsed.day, maxDay),
  };
}

export function buildExpirySentence(finishIso: string | null): string {
  const expiryParts = addYearsToIso(finishIso, 3);
  if (!expiryParts) {
    return "Sertifikat Ini Berlaku Untuk 3 ( Tiga ) Tahun. Berlaku s/d -";
  }
  return `Sertifikat Ini Berlaku Untuk 3 ( Tiga ) Tahun. Berlaku s/d ${formatIndonesianDate(expiryParts)}`;
}
