/**
 * services/llm/groq.js
 * Groq LLM client — calls Groq's chat completion API and returns a parsed JSON object.
 * Uses LangChain's ChatGroq wrapper.
 */

import { ChatGroq } from '@langchain/groq';
import { env } from '../../config/env.js';
import { LLM_MAX_RETRIES } from '../../config/constants.js';

/** Build a ChatGroq instance. */
function getGroqClient() {
  return new ChatGroq({
    apiKey: env.GROQ_API_KEY,
    model: env.GROQ_MODEL,
    temperature: 0,
    maxRetries: 0, // we handle retries ourselves
  });
}

/**
 * Call Groq and return a plain JS object parsed from the LLM's JSON response.
 * Retries up to LLM_MAX_RETRIES times with exponential backoff on rate-limit errors.
 *
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @returns {Promise<object>} Parsed JSON object
 * @throws {Error} if all retries are exhausted or response is not valid JSON
 */
export async function callGroq(systemPrompt, userPrompt) {
  console.log('[llm:groq] call started');
  const client = getGroqClient();
  let lastError;

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        console.log('[llm:groq] retrying after backoff', { attempt });
        // Exponential backoff: 1s, 2s, 4s…
        await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)));
      }

      const response = await client.invoke([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      console.log('[llm:groq] response received; parsing JSON');
      const text = response.content?.trim() ?? '';

      // Strip markdown code fences if present
      const json = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      return JSON.parse(json);
    } catch (err) {
      lastError = err;
      console.log('[llm:groq] attempt failed', {
        attempt,
        errorName: err?.name,
        status: err?.status ?? err?.response?.status ?? null,
      });

      // Only retry on rate-limit (429) or server errors (5xx)
      const status = err?.status ?? err?.response?.status;
      if (status !== 429 && !(status >= 500)) break;
    }
  }

  throw lastError ?? new Error('Groq: unknown error');
}
