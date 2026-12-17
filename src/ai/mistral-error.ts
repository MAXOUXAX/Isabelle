import { APICallError, RetryError } from 'ai';

export type MistralFailureKind =
  | 'invalid-key'
  | 'allowance-exhausted'
  | 'rate-limited'
  | 'unavailable'
  | 'unknown';

export interface MistralFailure {
  kind: MistralFailureKind;
  /** Status, Mistral error code and message, for logs and development replies. */
  details: string | null;
}

const KIND_BY_STATUS: Partial<Record<number, MistralFailureKind>> = {
  401: 'invalid-key',
  // Mistral answers 402 once the plan's API allowance is spent (codes 2300, 2308, 2314).
  402: 'allowance-exhausted',
  429: 'rate-limited',
};

/** Mistral's error body: `{ message, code }` on most errors, `{ detail }` on some. */
function readErrorBody(responseBody: string | undefined): {
  code?: string;
  message?: string;
} {
  if (!responseBody) {
    return {};
  }
  try {
    const body = JSON.parse(responseBody) as Record<string, unknown>;
    const code = body.code;
    const message = body.message ?? body.detail;
    return {
      code:
        typeof code === 'string' || typeof code === 'number'
          ? String(code)
          : undefined,
      message: typeof message === 'string' ? message : undefined,
    };
  } catch {
    return { message: responseBody };
  }
}

/**
 * Classifies an error thrown by an AI SDK call to Mistral. Retryable errors
 * (429, 5xx) reach the caller wrapped in a `RetryError` once retries run out.
 */
export function classifyMistralError(error: unknown): MistralFailure {
  const cause = RetryError.isInstance(error) ? error.lastError : error;

  if (!APICallError.isInstance(cause)) {
    return {
      kind: 'unknown',
      details: cause instanceof Error ? cause.message : null,
    };
  }

  const { statusCode } = cause;
  const { code, message } = readErrorBody(cause.responseBody);
  const kind =
    statusCode === undefined
      ? 'unknown'
      : (KIND_BY_STATUS[statusCode] ??
        (statusCode >= 500 ? 'unavailable' : 'unknown'));

  const details = [
    statusCode === undefined ? undefined : `HTTP ${String(statusCode)}`,
    code === undefined ? undefined : `code ${code}`,
    message ?? cause.message,
  ]
    .filter(Boolean)
    .join(' - ');

  return { kind, details };
}
