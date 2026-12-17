import JSZip from "jszip";
import { CellTextStyle, TranscriptRichRun } from "@/types/certificate";

export interface ExtractedCellInfo {
  style: CellTextStyle;
  richRuns?: TranscriptRichRun[];
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function parseColorAttr(xmlBlock: string): string | undefined {
  const rgbMatch = xmlBlock.match(/<color[^>]*\brgb="([0-9A-Fa-f]{6,8})"/);
  if (rgbMatch) {
    const hex = rgbMatch[1];
    // OOXML ARGB -> RGB
    const rgb = hex.length === 8 ? hex.slice(2) : hex;
    return `#${rgb}`;
  }
  return undefined;
}

function parseFontTag(
  fontXml: string,
  fallback?: CellTextStyle
): CellTextStyle {
  const nameMatch =
    fontXml.match(/<(?:name|rFont)[^>]*\bval="([^"]+)"/) ?? null;
  const szMatch = fontXml.match(/<sz[^>]*\bval="([^"]+)"/) ?? null;
  const bold = /<b(?:\s+val="true"|\s*\/|>)/.test(fontXml) &&
    !/<b\s+val="false"/.test(fontXml);
  const italic = /<i(?:\s+val="true"|\s*\/|>)/.test(fontXml) &&
    !/<i\s+val="false"/.test(fontXml);
  const underline = /<u(?:\s+val="(?!none)[^"]*"|\s*\/|>)/.test(fontXml);

  return {
    fontFamily: nameMatch?.[1] ?? fallback?.fontFamily ?? "Calibri",
    fontSizePt: szMatch ? Number(szMatch[1]) || 11 : fallback?.fontSizePt ?? 11,
    bold: nameMatch || szMatch ? bold : bold || (fallback?.bold ?? false),
    italic: nameMatch || szMatch ? italic : italic || (fallback?.italic ?? false),
    underline,
    colorHex: parseColorAttr(fontXml) ?? fallback?.colorHex,
  };
}

function parseSharedStrings(ssXml: string): Array<TranscriptRichRun[] | null> {
  const results: Array<TranscriptRichRun[] | null> = [];
  const siMatches = ssXml.matchAll(/<si>([\s\S]*?)<\/si>/g);
  for (const m of siMatches) {
    const body = m[1];
    if (!body.includes("<r>")) {
      results.push(null);
      continue;
    }
    const runs: TranscriptRichRun[] = [];
    const rMatches = body.matchAll(/<r>([\s\S]*?)<\/r>/g);
    for (const rm of rMatches) {
      const rBody = rm[1];
      const rPr = rBody.match(/<rPr>([\s\S]*?)<\/rPr>/)?.[1] ?? "";
      const tMatch = rBody.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/);
      const text = tMatch ? decodeXmlEntities(tMatch[1]) : "";
      if (!text) continue;
      const st = rPr
        ? parseFontTag(rPr)
        : {
            fontFamily: "__CELL__",
            fontSizePt: 0,
            bold: false,
            italic: false,
          };
      runs.push({ ...st, text });
    }
    results.push(runs.length > 0 ? runs : null);
  }
  return results;
}

export async function extractWorkbookCellStyles(
  buffer: ArrayBuffer
): Promise<Map<string, Map<string, ExtractedCellInfo>>> {
  const sheetStylesMap = new Map<string, Map<string, ExtractedCellInfo>>();

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return sheetStylesMap;
  }

  const stylesFile = zip.file("xl/styles.xml");
  const wbFile = zip.file("xl/workbook.xml");
  const relsFile = zip.file("xl/_rels/workbook.xml.rels");
  if (!stylesFile || !wbFile || !relsFile) return sheetStylesMap;

  const [stylesXml, wbXml, relsXml] = await Promise.all([
    stylesFile.async("string"),
    wbFile.async("string"),
    relsFile.async("string"),
  ]);

  // 1. Parse <fonts>
  const fontsBlock = stylesXml.match(/<fonts[^>]*>([\s\S]*?)<\/fonts>/)?.[1] ?? "";
  const fonts: CellTextStyle[] = [];
  for (const fm of fontsBlock.matchAll(/<font>([\s\S]*?)<\/font>/g)) {
    fonts.push(parseFontTag(fm[1]));
  }

  // 2. Parse <cellXfs> -> fontId per style index
  const xfsBlock =
    stylesXml.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "";
  const xfFontIds: number[] = [];
  const xfMatches = xfsBlock.matchAll(/<xf\b([^>]*)(?:\/>|>([\s\S]*?)<\/xf>)/g);
  for (const xm of xfMatches) {
    const fid = Number(xm[1].match(/\bfontId="(\d+)"/)?.[1] ?? 0);
    xfFontIds.push(fid);
  }

  // 3. Parse sharedStrings rich-text runs if present
  const ssFile = zip.file("xl/sharedStrings.xml");
  const richStrings = ssFile
    ? parseSharedStrings(await ssFile.async("string"))
    : [];

  // 4. Map rId -> target path
  const relMap = new Map<string, string>();
  for (const rm of relsXml.matchAll(
    /<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bTarget="([^"]+)"/g
  )) {
    const target = rm[2].replace(/^\//, "");
    relMap.set(rm[1], target.startsWith("xl/") ? target : `xl/${target}`);
  }
  for (const rm of relsXml.matchAll(
    /<Relationship\b[^>]*\bTarget="([^"]+)"[^>]*\bId="([^"]+)"/g
  )) {
    const target = rm[1].replace(/^\//, "");
    relMap.set(rm[2], target.startsWith("xl/") ? target : `xl/${target}`);
  }

  // 5. Map sheet name -> sheet XML path and extract cell styles
  const sheetEntries: Array<{ name: string; target: string }> = [];
  for (const sm of wbXml.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const attrs = sm[1];
    const name = decodeXmlEntities(
      attrs.match(/\bname="([^"]+)"/)?.[1] ?? ""
    );
    const rId = attrs.match(/\br:id="([^"]+)"/)?.[1] ?? "";
    const target = relMap.get(rId);
    if (name && target) {
      sheetEntries.push({ name, target });
    }
  }

  await Promise.all(
    sheetEntries.map(async ({ name, target }) => {
      const sf = zip.file(target);
      if (!sf) return;
      const xml = await sf.async("string");
      const cellMap = new Map<string, ExtractedCellInfo>();

      const cellRegex =
        /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      for (const cm of xml.matchAll(cellRegex)) {
        const attrs = cm[1];
        const inner = cm[2] ?? "";
        const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
        if (!ref) continue;

        const sIdx = Number(attrs.match(/\bs="(\d+)"/)?.[1] ?? 0);
        const fontId = xfFontIds[sIdx] ?? 0;
        const baseStyle: CellTextStyle = fonts[fontId] ?? {
          fontFamily: "Calibri",
          fontSizePt: 11,
          bold: false,
          italic: false,
        };

        const typeAttr = attrs.match(/\bt="([^"]+)"/)?.[1];
        let richRuns: TranscriptRichRun[] | undefined;
        if (typeAttr === "s") {
          const vStr = inner.match(/<v>(\d+)<\/v>/)?.[1];
          if (vStr !== undefined) {
            const rawRuns = richStrings[Number(vStr)];
            if (rawRuns) {
              richRuns = rawRuns.map((run) =>
                run.fontFamily === "__CELL__"
                  ? {
                      ...baseStyle,
                      text: run.text,
                    }
                  : {
                      ...run,
                      fontSizePt: run.fontSizePt || baseStyle.fontSizePt,
                    }
              );
            }
          }
        }

        cellMap.set(ref, {
          style: baseStyle,
          richRuns,
        });
      }

      sheetStylesMap.set(name, cellMap);
    })
  );

  return sheetStylesMap;
}
