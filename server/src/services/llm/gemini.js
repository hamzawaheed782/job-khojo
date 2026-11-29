/**
 * services/llm/gemini.js
 * Gemini fallback LLM client — calls Google Gemini via LangChain and returns parsed JSON.
 */

import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { env } from '../../config/env.js';
import { LLM_MAX_RETRIES } from '../../config/constants.js';

/** Build a ChatGoogleGenerativeAI instance. */
function getGeminiClient() {
  return new ChatGoogleGenerativeAI({
    apiKey: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL,
    temperature: 0,
    maxRetries: 0,
  });
}

/**
 * Call Gemini and return a plain JS object parsed from the LLM's JSON response.
 * Retries up to LLM_MAX_RETRIES times with exponential backoff on rate-limit errors.
 *
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @returns {Promise<object>} Parsed JSON object
 * @throws {Error} if all retries are exhausted or response is not valid JSON
 */
export async function callGemini(systemPrompt, userPrompt) {
  const client = getGeminiClient();
  let lastError;

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)));
      }

      const response = await client.invoke([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      const text = response.content?.trim() ?? '';
      const json = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      return JSON.parse(json);
    } catch (err) {
      lastError = err;
      const status = err?.status ?? err?.response?.status;
      if (status !== 429 && !(status >= 500)) break;
    }
  }

  throw lastError ?? new Error('Gemini: unknown error');
}
