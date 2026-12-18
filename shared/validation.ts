import type { ContextWarRequest, PlacementDocument } from './types.ts';

export const LIMITS = {
  MAX_BODY_BYTES: 1_048_576, // 1 MB
  MAX_DOCUMENTS: 30,
  MAX_DOC_CONTENT_CHARS: 20_000,
  MAX_QUESTION_CHARS: 2_000,
  MAX_DOC_ID_CHARS: 64,
  MAX_EVIDENCE_IDS: 5,
} as const;

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

export interface ValidationFailure {
  ok: false;
  status: number;
  error: string;
  code: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateContextWarPayload(raw: unknown): ValidationResult<ContextWarRequest> {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      status: 400,
      error: 'Request body must be a JSON object with question and documents.',
      code: 'INVALID_BODY',
    };
  }

  const { question, documents, evaluationDate } = raw;

  if (typeof question !== 'string' || question.trim().length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Field "question" must be a non-empty string.',
      code: 'INVALID_QUESTION',
    };
  }

  if (question.length > LIMITS.MAX_QUESTION_CHARS) {
    return {
      ok: false,
      status: 400,
      error: `Field "question" exceeds maximum length of ${LIMITS.MAX_QUESTION_CHARS} characters.`,
      code: 'QUESTION_TOO_LONG',
    };
  }

  if (!Array.isArray(documents)) {
    return {
      ok: false,
      status: 400,
      error: 'Field "documents" must be an array.',
      code: 'INVALID_DOCUMENTS',
    };
  }

  if (documents.length > LIMITS.MAX_DOCUMENTS) {
    return {
      ok: false,
      status: 400,
      error: `Field "documents" exceeds maximum allowed count of ${LIMITS.MAX_DOCUMENTS}.`,
      code: 'TOO_MANY_DOCUMENTS',
    };
  }

  if (evaluationDate !== undefined) {
    if (typeof evaluationDate !== 'string' || !ISO_DATE_RE.test(evaluationDate.trim())) {
      return {
        ok: false,
        status: 400,
        error: 'Field "evaluationDate" must use YYYY-MM-DD format.',
        code: 'INVALID_EVALUATION_DATE',
      };
    }
  }

  const seenIds = new Set<string>();
  const validatedDocs: PlacementDocument[] = [];

  for (let i = 0; i < documents.length; i++) {
    const entry = documents[i];
    if (!isPlainObject(entry)) {
      return {
        ok: false,
        status: 400,
        error: `Document at index ${i} must be an object with "id" and "content".`,
        code: 'INVALID_DOCUMENT_ENTRY',
      };
    }

    const rawId = entry.id;
    const rawContent = entry.content;

    if (typeof rawId !== 'string' || rawId.trim().length === 0) {
      return {
        ok: false,
        status: 400,
        error: `Document at index ${i} has an invalid or empty "id".`,
        code: 'INVALID_DOCUMENT_ID',
      };
    }

    const id = rawId.trim();
    if (id.length > LIMITS.MAX_DOC_ID_CHARS) {
      return {
        ok: false,
        status: 400,
        error: `Document ID "${id.slice(0, 24)}..." exceeds maximum length of ${LIMITS.MAX_DOC_ID_CHARS} characters.`,
        code: 'DOCUMENT_ID_TOO_LONG',
      };
    }

    const normalizedId = id.toLowerCase();
    if (seenIds.has(normalizedId)) {
      return {
        ok: false,
        status: 400,
        error: `Duplicate document ID detected: "${id}". Every document must have a unique ID.`,
        code: 'DUPLICATE_DOCUMENT_ID',
      };
    }
    seenIds.add(normalizedId);

    if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
      return {
        ok: false,
        status: 400,
        error: `Document "${id}" must have non-empty string "content".`,
        code: 'INVALID_DOCUMENT_CONTENT',
      };
    }

    if (rawContent.length > LIMITS.MAX_DOC_CONTENT_CHARS) {
      return {
        ok: false,
        status: 400,
        error: `Document "${id}" exceeds maximum content length of ${LIMITS.MAX_DOC_CONTENT_CHARS} characters.`,
        code: 'DOCUMENT_CONTENT_TOO_LONG',
      };
    }

    validatedDocs.push({
      id,
      content: rawContent,
    });
  }

  return {
    ok: true,
    data: {
      question: question.trim(),
      documents: validatedDocs,
      evaluationDate: typeof evaluationDate === 'string' ? evaluationDate.trim() : undefined,
    },
  };
}

export function sanitizeEvidenceOutput(evidence: string[], validDocIds: Set<string>): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of evidence) {
    if (typeof id === 'string' && validDocIds.has(id) && !seen.has(id)) {
      seen.add(id);
      unique.push(id);
      if (unique.length >= LIMITS.MAX_EVIDENCE_IDS) {
        break;
      }
    }
  }
  return unique;
}
