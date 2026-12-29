export type SafeJsonParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Parses JSON safely even when wrapped in a UTF-8 BOM, markdown code fences,
 * or brief surrounding prose (such as LLM outputs or proxy error pages).
 */
export function safeParseJson<T = unknown>(raw: string): SafeJsonParseResult<T> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Input is not a text string.' };
  }

  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { ok: false, error: 'Response was empty.' };
  }

  // Fast path: direct valid JSON
  try {
    return { ok: true, data: JSON.parse(cleaned) as T };
  } catch {
    // Fall through to fence/substring extraction
  }

  // Try extracting from markdown fenced block ```json ... ```
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return { ok: true, data: JSON.parse(fenceMatch[1].trim()) as T };
    } catch {
      // Fall through
    }
  }

  // Try extracting outermost JSON object or array
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let start = -1;
  let end = -1;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
    end = cleaned.lastIndexOf('}');
  } else if (firstBracket !== -1) {
    start = firstBracket;
    end = cleaned.lastIndexOf(']');
  }

  if (start !== -1 && end > start) {
    const slice = cleaned.slice(start, end + 1);
    try {
      return { ok: true, data: JSON.parse(slice) as T };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid JSON structure.',
      };
    }
  }

  return {
    ok: false,
    error: `Non-JSON response received: ${cleaned.slice(0, 80)}`,
  };
}

export type SafeFetchJsonResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; isNonJson: boolean; rawPreview: string };

/**
 * Fetches JSON safely without ever throwing SyntaxError when an upstream proxy,
 * server restart, or CDN returns plain text / HTML (e.g. "The page could not be found").
 */
export async function safeFetchJson<T = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<SafeFetchJsonResult<T>> {
  const response = await fetch(input, init);
  const status = response.status;
  const rawText = await response.text();
  const parsed = safeParseJson<T>(rawText);

  if (!parsed.ok) {
    return {
      ok: false,
      status,
      error: parsed.error,
      isNonJson: true,
      rawPreview: rawText.trim().slice(0, 120),
    };
  }

  if (!response.ok) {
    const errObj = parsed.data as { error?: unknown } | null;
    const msg =
      errObj && typeof errObj === 'object' && typeof errObj.error === 'string' && errObj.error.trim()
        ? errObj.error.trim()
        : `Request failed with HTTP ${status}.`;
    return {
      ok: false,
      status,
      error: msg,
      isNonJson: false,
      rawPreview: rawText.trim().slice(0, 120),
    };
  }

  return {
    ok: true,
    status,
    data: parsed.data,
  };
}
