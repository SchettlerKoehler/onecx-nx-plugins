import type { OpenAPIUtil } from './openapi.utils';

const text = { type: 'string' as const };

function object(properties: Record<string, object>) {
  return { type: 'object' as const, properties };
}

function listOf(schema: string) {
  const items = { $ref: `#/components/schemas/${schema}` };
  return { type: 'array' as const, items };
}

/** The error payload the write operations answer with. */
export function addProblemDetailSchemas(apiUtil: OpenAPIUtil): void {
  apiUtil
    .schemas()
    .set(
      'ProblemDetailResponse',
      object({
        errorCode: text,
        detail: text,
        params: listOf('ProblemDetailParam'),
        invalidParams: listOf('ProblemDetailInvalidParam'),
      })
    )
    .set('ProblemDetailParam', object({ key: text, value: text }))
    .set('ProblemDetailInvalidParam', object({ name: text, message: text }));
}
