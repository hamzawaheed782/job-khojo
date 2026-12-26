/**
 * services/llm/index.js
 * Facade: tries Groq first, falls back to Gemini if Groq fails.
 * Validates the JSON output against a Zod schema.
 *
 * Usage:
 *   import { generateJson } from '../services/llm/index.js';
 *   const result = await generateJson({ systemPrompt, userPrompt, schema, task });
 */

import { callGroq } from './groq.js';
import { callGemini } from './gemini.js';

/**
 * Generate structured JSON from an LLM.
 * Tries Groq (primary) first; on any failure falls back to Gemini.
 * Validates the output with the provided Zod schema.
 *
 * @param {object} options
 * @param {string} options.systemPrompt - System prompt sent to the LLM.
 * @param {string} options.userPrompt  - User prompt (resume text, job desc, etc.).
 * @param {import('zod').ZodTypeAny} options.schema - Zod schema to validate the output.
 * @param {string} [options.task]     - Short label for error messages (e.g. 'resume_parse').
 * @returns {Promise<{ data: object, provider: string }>}
 * @throws {Error} if both providers fail or output fails Zod validation twice.
 */
export async function generateJson({ systemPrompt, userPrompt, schema, task = 'llm' }) {
  console.log(`[llm] ${task} generation started`);
  // --- Try Groq ---
  let groqData;
  let groqError;
  try {
    groqData = await callGroq(systemPrompt, userPrompt);
  } catch (err) {
    console.log(`[llm] ${task} Groq call failed`, {
      errorName: err?.name,
      status: err?.status ?? err?.response?.status ?? null,
    });
    groqError = err;
  }

  if (groqData !== undefined) {
    const parsed = schema.safeParse(groqData);
    if (parsed.success) {
      console.log(`[llm] ${task} Groq output validated`);
      return { data: parsed.data, provider: 'groq' };
    }
    // Zod validation failed — log and fall through to Gemini
    console.log(`[llm] ${task} Groq output failed schema validation`);
    groqError = new Error(`${task}: Groq output failed schema validation: ${parsed.error.message}`);
  }

  // --- Fall back to Gemini ---
  console.log(`[llm] ${task} falling back to Gemini`);
  let geminiData;
  try {
    geminiData = await callGemini(systemPrompt, userPrompt);
  } catch (err) {
    console.log(`[llm] ${task} Gemini call failed`, {
      errorName: err?.name,
      status: err?.status ?? err?.response?.status ?? null,
    });
    // Both providers failed — throw combined error
    throw new Error(
      `${task}: both LLM providers failed. Groq: ${groqError?.message}. Gemini: ${err?.message}`
    );
  }

  const parsed = schema.safeParse(geminiData);
  if (parsed.success) {
    console.log(`[llm] ${task} Gemini output validated`);
    return { data: parsed.data, provider: 'gemini' };
  }

  console.log(`[llm] ${task} Gemini output failed schema validation`);
  throw new Error(
    `${task}: Gemini output also failed schema validation: ${parsed.error.message}. Groq error: ${groqError?.message}`
  );
}
