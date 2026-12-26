/**
 * services/llm/gemini.js
 * Gemini fallback LLM client — calls Google Gemini via LangChain and returns parsed JSON.
 */

import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
//import { env } from '../../config/env.js';
import { LLM_MAX_RETRIES } from '../../config/constants.js';
import 'dotenv/config';
/** Build a ChatGoogleGenerativeAI instance. */
function getGeminiClient() {
  return new ChatGoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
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
  console.log('[llm:gemini] call started');
  const client = getGeminiClient();
  let lastError;

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        console.log('[llm:gemini] retrying after backoff', { attempt });
        await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)));
      }

      const response = await client.invoke([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      console.log('[llm:gemini] response received; parsing JSON');
      const text = response.content?.trim() ?? '';
      const json = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      return JSON.parse(json);
    } catch (err) {
      lastError = err;
      console.log('[llm:gemini] attempt failed', {
        attempt,
        errorName: err?.name,
        status: err?.status ?? err?.response?.status ?? null,
      });
      const status = err?.status ?? err?.response?.status;
      if (status !== 429 && !(status >= 500)) break;
    }
  }

  throw lastError ?? new Error('Gemini: unknown error');
}
