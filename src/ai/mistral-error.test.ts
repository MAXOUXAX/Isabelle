import { APICallError, RetryError } from 'ai';
import { describe, expect, it } from 'vitest';
import { classifyMistralError } from './mistral-error.js';

function mistralError(statusCode: number, responseBody: string): APICallError {
  return new APICallError({
    message: 'Mistral call failed',
    url: 'https://api.mistral.ai/v1/chat/completions',
    requestBodyValues: {},
    statusCode,
    responseBody,
  });
}

function afterRetries(error: unknown): RetryError {
  return new RetryError({
    message: 'Failed after 3 attempts',
    reason: 'maxRetriesExceeded',
    errors: [error, error, error],
  });
}

describe('classifyMistralError', () => {
  it('reports a rejected key', () => {
    expect(
      classifyMistralError(mistralError(401, '{"detail":"Invalid API Key"}\n')),
    ).toEqual({ kind: 'invalid-key', details: 'HTTP 401 - Invalid API Key' });
  });

  it.each(['2300', '2308', 2314])(
    'reports a spent allowance on a 402 with code %s',
    (code) => {
      const body = JSON.stringify({
        object: 'error',
        message: 'Monthly API allowance exhausted',
        type: 'payment_required',
        param: null,
        code,
      });

      expect(classifyMistralError(mistralError(402, body))).toEqual({
        kind: 'allowance-exhausted',
        details: `HTTP 402 - code ${String(code)} - Monthly API allowance exhausted`,
      });
    },
  );

  it('unwraps a rate limit that outlasted the retries', () => {
    const body =
      '{"object":"error","message":"Requests rate limit exceeded","type":"rate_limited","param":null,"code":"1300"}';

    expect(classifyMistralError(afterRetries(mistralError(429, body)))).toEqual(
      {
        kind: 'rate-limited',
        details: 'HTTP 429 - code 1300 - Requests rate limit exceeded',
      },
    );
  });

  it('treats server errors as a temporary outage, even with a plain-text body', () => {
    expect(
      classifyMistralError(afterRetries(mistralError(503, 'upstream timeout'))),
    ).toEqual({ kind: 'unavailable', details: 'HTTP 503 - upstream timeout' });
  });

  it('leaves other API errors unclassified but keeps their details', () => {
    expect(
      classifyMistralError(
        mistralError(
          400,
          '{"object":"error","message":"Invalid model: mistral-large-9-9","type":"invalid_model","param":null,"code":"1500","raw_status_code":400}',
        ),
      ),
    ).toEqual({
      kind: 'unknown',
      details: 'HTTP 400 - code 1500 - Invalid model: mistral-large-9-9',
    });
  });

  it('keeps the message of errors that never reached Mistral', () => {
    expect(classifyMistralError(new Error('socket hang up'))).toEqual({
      kind: 'unknown',
      details: 'socket hang up',
    });
  });
});
