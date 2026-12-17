import { CourseCodeRule } from "@/types/certificate";

export const DEFAULT_COURSE_CODE_RULES: CourseCodeRule[] = [
  {
    code: "AU",
    label: "AutoCAD / Mechanical / Electrical / Bangunan",
    keywords: [
      "AUTOCAD",
      "AUTOCAD MESIN",
      "AUTOCAD MECHANICAL",
      "AUTOCAD ELECTRICAL",
      "AUTOCAD BANGUNAN",
    ],
  },
  {
    code: "CAD",
    label: "AutoCAD (Kode Alternatif CDR)",
    keywords: ["CAD"],
  },
  {
    code: "RVT",
    label: "Revit / Revit Structure / Revit BIM",
    keywords: ["REVIT", "REVIT STRUCTURE", "REVIT SCRUCTURE", "REVIT BIM"],
  },
  {
    code: "SC",
    label: "SketchUp",
    keywords: ["SKETCHUP", "SKECHUP"],
  },
  {
    code: "SW",
    label: "SolidWorks",
    keywords: ["SOLIDWORK", "SOLIDWORKS"],
  },
  {
    code: "WP",
    label: "Web Programming",
    keywords: ["WEB PROGRAMMING", "PEMROGRAMAN WEB"],
  },
  {
    code: "CP",
    label: "Coding Python",
    keywords: ["CODING PYTHON", "PYTHON"],
  },
  {
    code: "FS",
    label: "Fullstack Development",
    keywords: ["FULLSTACK", "FULLSTACK DEVELOPMENT"],
  },
  {
    code: "DG",
    label: "Desain Grafis",
    keywords: ["DESAIN GRAFIS", "GRAPHIC DESIGN"],
  },
  {
    code: "CD",
    label: "CorelDRAW",
    keywords: ["CORELDRAW", "COREL DRAW"],
  },
  {
    code: "PS",
    label: "Photoshop",
    keywords: ["PHOTOSHOP", "ADOBE PHOTOSHOP"],
  },
  {
    code: "AI",
    label: "Adobe Illustrator",
    keywords: ["ILUSTRATOR", "ILLUSTRATOR", "ADOBE ILLUSTRATOR"],
  },
  {
    code: "AK",
    label: "Akuntansi",
    keywords: ["AKUNTANSI", "ACCOUNTING"],
  },
  {
    code: "PJ",
    label: "Perpajakan",
    keywords: ["PERPAJAKAN", "PAJAK", "BREVET"],
  },
  {
    code: "DM",
    label: "Digital Marketing",
    keywords: ["DIGITAL MARKETING"],
  },
  {
    code: "MO",
    label: "Microsoft Office (Word, Excel, PowerPoint)",
    keywords: ["MICROSOFT OFFICE", "MS OFFICE", "OFFICE"],
  },
  {
    code: "ME",
    label: "Microsoft Excel / Excel Advance",
    keywords: ["MICROSOFT EXCEL", "EXCEL ADVANCE", "MS EXCEL", "EXCEL"],
  },
  {
    code: "MP",
    label: "Microsoft Project / Planner",
    keywords: ["MICROSOFT PROJECT", "MICROSOFT PLANNER", "MS PROJECT"],
  },
];

export function matchCourseCode(
  courseName: string,
  rules: CourseCodeRule[] = DEFAULT_COURSE_CODE_RULES
): { code: string; matched: boolean } {
  const upper = courseName.trim().toUpperCase();
  if (!upper) return { code: "EC", matched: false };

  // 1. Exact keyword match first
  for (const rule of rules) {
    if (rule.keywords.some((kw) => kw.toUpperCase() === upper)) {
      return { code: rule.code, matched: true };
    }
  }

  // 2. Longest substring keyword match (so "EXCEL ADVANCE" matches "ME" before "MO")
  let bestRule: CourseCodeRule | null = null;
  let bestLen = 0;
  for (const rule of rules) {
    for (const kw of rule.keywords) {
      const k = kw.toUpperCase();
      if (upper.includes(k) && k.length > bestLen) {
        bestRule = rule;
        bestLen = k.length;
      }
    }
  }

  if (bestRule) {
    return { code: bestRule.code, matched: true };
  }

  // Fallback: initials of words
  const words = upper.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? words
          .slice(0, 3)
          .map((w) => w[0])
          .join("")
      : upper.slice(0, 2);
  return { code: initials || "EC", matched: false };
}
