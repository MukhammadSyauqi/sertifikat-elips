import { NextRequest, NextResponse } from "next/server";

export interface AiAssistCourseInput {
  rawCourseName: string;
  currentCode: string;
  matchedLocally: boolean;
}

export interface AiAssistRequestBody {
  courses: AiAssistCourseInput[];
  existingRules: Array<{ code: string; label: string; keywords: string[] }>;
  uniqueMateriTexts: string[];
}

export interface AiCourseSuggestion {
  rawCourseName: string;
  suggestedCode: string;
  suggestedCourseName: string;
  isNewCode: boolean;
  reason: string;
}

export interface AiTypoSuggestion {
  original: string;
  corrected: string;
  note: string;
}

export interface AiAssistResponse {
  providerUsed: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  courseSuggestions: AiCourseSuggestion[];
  typoSuggestions: AiTypoSuggestion[];
}

function sanitizeErrorText(raw: string): string {
  return raw
    .replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[REDACTED]")
    .replace(/\b(AIza[0-9A-Za-z_\-]{10,}|sk-[0-9A-Za-z_\-]{10,})/g, "[REDACTED]")
    .slice(0, 180);
}

function getEnvConfig() {
  const rawBaseUrl = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com")
    .trim()
    .replace(/\/$/, "");
  const deepseekBaseUrl = /^https?:\/\//i.test(rawBaseUrl)
    ? rawBaseUrl
    : "https://api.deepseek.com";

  return {
    deepseekKey: (process.env.DEEPSEEK_API_KEY || "").trim(),
    deepseekModel: (process.env.DEEPSEEK_MODEL || "deepseek-flash").trim(),
    deepseekBaseUrl,
    geminiKey: (process.env.GEMINI_API_KEY || "").trim(),
    geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
  };
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3-flash-preview",
];

function getGeminiThinkingConfig(model: string): Record<string, unknown> {
  // Note: gemini-3.8-flash rejects thinkingLevel="minimal" (HTTP 400); only pass for models verified to support it.
  if (model === "gemini-3-flash-preview" || model === "gemini-3.5-flash") {
    return { thinkingConfig: { thinkingLevel: "minimal" } };
  }
  return {};
}

function buildPrompts(body: AiAssistRequestBody) {
  const systemPrompt =
    "Anda adalah asisten admin lembaga kursus komputer & teknik (Elips Academy) di Indonesia. " +
    "Tugas Anda HANYA mengembalikan JSON valid tanpa teks tambahan atau markdown code fence.";

  const userPrompt = JSON.stringify({
    instruksi: [
      "1. Periksa daftar 'courses'. Untuk kursus yang belum cocok (matchedLocally=false) atau penulisannya berantakan (misal 'autocad 2d 3d', 'RAB', 'skechup'), sarankan kode kursus yang paling tepat dari 'existingRules' jika relevan, atau buat kode singkatan baru (2-4 huruf kapital, misal 'RAB') jika belum ada di existingRules (set isNewCode=true). Sarankan juga penulisan 'suggestedCourseName' yang rapi dalam Title Case (misal 'AutoCAD 2D & 3D', 'Rencana Anggaran Biaya (RAB)'). Jika kursus sudah rapi dan kodenya sudah benar, tidak perlu dimasukkan.",
      "2. Periksa daftar 'uniqueMateriTexts' untuk menemukan typo ejaan Bahasa Indonesia/Inggris yang jelas (contoh: 'Pengunaan' -> 'Penggunaan', 'Statical' -> 'Statistical', 'Scructure' -> 'Structure'). JANGAN mengubah struktur penomoran, spasi indentasi bullet ('    - '), atau tanda kurung/daftar fungsi jika sudah benar. Jika tidak ada typo pada suatu baris, JANGAN masukkan ke hasil.",
    ],
    formatOutputJson: {
      courseSuggestions: [
        {
          rawCourseName: "string persis dari input",
          suggestedCode: "string huruf besar",
          suggestedCourseName: "string rapi Title Case",
          isNewCode: "boolean",
          reason: "alasan singkat bahasa Indonesia",
        },
      ],
      typoSuggestions: [
        {
          original: "string persis dari uniqueMateriTexts",
          corrected: "string hasil perbaikan typo",
          note: "daftar kata yang diperbaiki",
        },
      ],
    },
    existingRules: body.existingRules.map((r) => ({
      code: r.code,
      label: r.label,
      keywords: r.keywords.slice(0, 6),
    })),
    courses: body.courses,
    uniqueMateriTexts: body.uniqueMateriTexts.slice(0, 60),
  });

  return { systemPrompt, userPrompt };
}

function extractJsonObject(rawText: string): {
  courseSuggestions: AiCourseSuggestion[];
  typoSuggestions: AiTypoSuggestion[];
} {
  let cleaned = rawText.trim();
  // Strip optional markdown ```json fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(cleaned);
  const rawCourses = Array.isArray(parsed?.courseSuggestions)
    ? parsed.courseSuggestions
    : [];
  const rawTypos = Array.isArray(parsed?.typoSuggestions)
    ? parsed.typoSuggestions
    : [];

  const courseSuggestions: AiCourseSuggestion[] = rawCourses
    .filter(
      (c: unknown): c is Record<string, unknown> =>
        Boolean(c) &&
        typeof c === "object" &&
        typeof (c as Record<string, unknown>).rawCourseName === "string" &&
        typeof (c as Record<string, unknown>).suggestedCode === "string" &&
        typeof (c as Record<string, unknown>).suggestedCourseName === "string"
    )
    .map((c: Record<string, unknown>) => ({
      rawCourseName: String(c.rawCourseName).trim(),
      suggestedCode: String(c.suggestedCode).trim().toUpperCase().slice(0, 12),
      suggestedCourseName: String(c.suggestedCourseName).trim(),
      isNewCode: Boolean(c.isNewCode),
      reason: typeof c.reason === "string" ? c.reason.trim() : "",
    }));

  const typoSuggestions: AiTypoSuggestion[] = rawTypos
    .filter(
      (t: unknown): t is Record<string, unknown> =>
        Boolean(t) &&
        typeof t === "object" &&
        typeof (t as Record<string, unknown>).original === "string" &&
        typeof (t as Record<string, unknown>).corrected === "string"
    )
    .map((t: Record<string, unknown>) => ({
      original: String(t.original),
      corrected: String(t.corrected),
      note: typeof t.note === "string" ? t.note.trim() : "Perbaikan ejaan",
    }));

  return { courseSuggestions, typoSuggestions };
}

async function callDeepSeek(
  apiKey: string,
  baseUrl: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const requestPayload = JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const postCompletions = (url: string) =>
      fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: requestPayload,
        signal: controller.signal,
      });

    let res = await postCompletions(`${baseUrl}/chat/completions`);
    // Handle OpenAI-compatible gateways whose base URL requires /v1
    if (res.status === 404 && !/\/v1$/i.test(baseUrl)) {
      res = await postCompletions(`${baseUrl}/v1/chat/completions`);
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${sanitizeErrorText(errBody)}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error("Respons DeepSeek kosong");
    }
    return extractJsonObject(content);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Timeout (25s)");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiSingleModel(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs: number
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          ...getGeminiThinkingConfig(model),
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const err = new Error(`HTTP ${res.status}: ${sanitizeErrorText(errBody)}`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text || typeof text !== "string") {
      throw new Error("Respons Gemini kosong");
    }
    return extractJsonObject(text);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Timeout (${Math.round(timeoutMs / 1000)}s)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiWithModelRetry(
  apiKey: string,
  primaryModel: string,
  systemPrompt: string,
  userPrompt: string
): Promise<{
  result: {
    courseSuggestions: AiCourseSuggestion[];
    typoSuggestions: AiTypoSuggestion[];
  };
  modelUsed: string;
}> {
  const candidates = Array.from(
    new Set([primaryModel, ...GEMINI_FALLBACK_MODELS].filter(Boolean))
  );
  const errors: string[] = [];

  for (let idx = 0; idx < candidates.length; idx++) {
    const model = candidates[idx];
    const hasMore = idx < candidates.length - 1;
    // Fail fast on slow/overloaded primary models so fallback can complete quickly
    const timeoutMs = hasMore ? 12000 : 25000;

    try {
      const result = await callGeminiSingleModel(
        apiKey,
        model,
        systemPrompt,
        userPrompt,
        timeoutMs
      );
      return { result, modelUsed: model };
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      const msg = err instanceof Error ? err.message : String(err);
      if (status === 401 || status === 403 || /API key not valid/i.test(msg)) {
        throw err;
      }
      errors.push(`${model} (${msg.slice(0, 90)})`);
    }
  }

  throw new Error(errors.join(" -> "));
}

export async function GET() {
  const cfg = getEnvConfig();
  return NextResponse.json({
    configured: {
      deepseek: Boolean(cfg.deepseekKey),
      gemini: Boolean(cfg.geminiKey),
    },
    models: {
      deepseek: cfg.deepseekModel,
      gemini: cfg.geminiModel,
    },
  });
}

export async function POST(req: NextRequest) {
  const cfg = getEnvConfig();
  if (!cfg.deepseekKey && !cfg.geminiKey) {
    return NextResponse.json(
      {
        error: "API key belum dikonfigurasi di server.",
        missingKeys: true,
      },
      { status: 400 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== "object") {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const parsedInput = rawBody as Partial<AiAssistRequestBody>;
  if (
    !Array.isArray(parsedInput.courses) ||
    !Array.isArray(parsedInput.existingRules) ||
    !Array.isArray(parsedInput.uniqueMateriTexts)
  ) {
    return NextResponse.json(
      { error: "Format payload AI tidak lengkap." },
      { status: 400 }
    );
  }

  const body: AiAssistRequestBody = {
    courses: parsedInput.courses.slice(0, 50),
    existingRules: parsedInput.existingRules.slice(0, 100),
    uniqueMateriTexts: parsedInput.uniqueMateriTexts
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .slice(0, 60),
  };

  const { systemPrompt, userPrompt } = buildPrompts(body);
  let deepseekReason: string | undefined;

  // Provider 1: DeepSeek
  if (cfg.deepseekKey) {
    try {
      const parsed = await callDeepSeek(
        cfg.deepseekKey,
        cfg.deepseekBaseUrl,
        cfg.deepseekModel,
        systemPrompt,
        userPrompt
      );
      const response: AiAssistResponse = {
        providerUsed: `DeepSeek (${cfg.deepseekModel})`,
        fallbackUsed: false,
        ...parsed,
      };
      return NextResponse.json(response);
    } catch (err) {
      deepseekReason = sanitizeErrorText(
        err instanceof Error ? err.message : String(err)
      );
    }
  } else {
    deepseekReason = "DEEPSEEK_API_KEY belum diisi";
  }

  // Provider 2 (Automatic Failover): Google Gemini
  if (cfg.geminiKey) {
    try {
      const { result, modelUsed } = await callGeminiWithModelRetry(
        cfg.geminiKey,
        cfg.geminiModel,
        systemPrompt,
        userPrompt
      );
      const response: AiAssistResponse = {
        providerUsed: `Gemini (${modelUsed})`,
        fallbackUsed: true,
        fallbackReason: deepseekReason,
        ...result,
      };
      return NextResponse.json(response);
    } catch (err) {
      const geminiReason = sanitizeErrorText(
        err instanceof Error ? err.message : String(err)
      );
      return NextResponse.json(
        {
          error: `Semua provider AI gagal dihubungi. DeepSeek: ${deepseekReason} | Gemini: ${geminiReason}`,
        },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    {
      error: `DeepSeek gagal (${deepseekReason}) dan GEMINI_API_KEY cadangan belum diisi.`,
    },
    { status: 502 }
  );
}
