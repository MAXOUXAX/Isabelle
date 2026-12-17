import { describe, expect, it } from 'vitest';
import { buildRoastPrompt } from './roast-prompt.js';

describe('buildRoastPrompt', () => {
  it('asks for web searches when the tool is available', () => {
    const prompt = buildRoastPrompt({ canSearchTheWeb: true });

    expect(prompt).toContain("outil 'web_search'");
    expect(prompt).toContain('4.  **Synthèse créative');
  });

  it('never mentions a search tool the model does not have', () => {
    const prompt = buildRoastPrompt({ canSearchTheWeb: false });

    expect(prompt).not.toContain('web_search');
    expect(prompt).toContain('3.  **Synthèse créative');
  });
});
