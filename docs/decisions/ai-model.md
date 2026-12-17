# AI model: GLM 5.3 Flash on Mistral

Decided on 2026-12-17. The roast and the agenda assistant both run on GLM 5.3
Flash (`zai-glm-5-3-flash`), served by Mistral's Chat API. The model and its
settings live in
[`mistral-models.wrapped.ts`](../../src/ai/models/mistral-models.wrapped.ts),
[`roast-generator.ts`](../../src/modules/roast/command/services/roast-generator.ts)
and [`agenda-assistant.ts`](../../src/modules/agenda/services/ai/agenda-assistant.ts).

## Why

We compared it with Mistral Large 4 on the same roast prompt:

- **Refusals:** GLM 5.3 Flash roasted 8 times out of 8. Large 4 refused 3
  times out of 4.
- **Latency:** about 5.6 s per roast against 16 s, and 1.2 s per agenda rewrite
  against 13.5 s.
- **Cost:** about $0.0007 per roast.
- **Privacy:** the model is generally available, so the account's "no
  training" setting applies to it.

## Web search through Exa

Mistral rejects its built-in connectors for this model (error code 3004), but
the model supports function calling, so the roast searches the web through
our own Exa tool, [`web-search.tool.ts`](../../src/ai/tools/web-search.tool.ts).

## Rule: no preview or labs models

Mistral's preview and labs models ignore the "no training" setting, so the
roasted students' messages could end up in training data. Only use generally
available models.
