import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject, type ValidateFunction } from 'ajv';
import addFormatsModule from 'ajv-formats';
import { parse } from 'yaml';
import type { FieldError } from './problem.js';

// ajv-formats is CommonJS: under NodeNext its default import is typed as the module namespace.
const addFormats = addFormatsModule as unknown as (ajv: Ajv) => Ajv;

const DOC_ID = 'https://contract.invalid/openapi';
const SCHEMA_REF = /^#\/components\/schemas\//;
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

type Json = Record<string, unknown>;

export interface ResponseSpec {
  /** media type → validator; empty when the response has no body. */
  content: Map<string, ValidateFunction>;
}

export interface Operation {
  operationId: string;
  method: string;
  /** Contract path, for example `/channels/{handle}`. */
  path: string;
  /** Fastify path without the base, for example `/channels/:handle`. */
  routePath: string;
  /** Security requirements exist and anonymous access is not one of them. */
  secured: boolean;
  /** A session is accepted but not required (`security` has the empty requirement `{}`). */
  optionalAuth: boolean;
  body: { required: boolean; kind: 'json' | 'multipart'; validate?: ValidateFunction } | null;
  parameters: { in: 'path' | 'query'; validate: ValidateFunction }[];
  responses: Map<string, ResponseSpec>;
}

export interface Contract {
  basePath: string;
  operations: Operation[];
}

function asObj(v: unknown): Json {
  return (v ?? {}) as Json;
}

export function loadContract(openapiPath: string): Contract {
  const doc = parse(readFileSync(openapiPath, 'utf8')) as Json;
  const ajv = new Ajv({ allErrors: true, strict: true });
  addFormats(ajv);
  // Component schemas are registered under `$defs` (Ajv would reject the OpenAPI root keywords in
  // strict mode); `#/components/schemas/X` references are rewritten to `#/$defs/X`.
  const rewrite = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(rewrite);
    if (node && typeof node === 'object') {
      return Object.fromEntries(
        Object.entries(node).map(([k, v]) => [
          k,
          k === '$ref' && typeof v === 'string' ? v.replace(SCHEMA_REF, '#/$defs/') : rewrite(v),
        ]),
      );
    }
    return node;
  };
  const components = asObj(doc.components);
  ajv.addSchema({ $id: DOC_ID, $defs: rewrite(components.schemas) });

  const resolveRef = <T = Json>(node: unknown): T => {
    let cur = asObj(node);
    while (typeof cur.$ref === 'string') {
      const pointer = cur.$ref;
      if (!pointer.startsWith('#/')) throw new Error(`Unsupported $ref ${pointer}`);
      let target: unknown = doc;
      for (const seg of pointer.slice(2).split('/')) {
        target = asObj(target)[seg.replace(/~1/g, '/').replace(/~0/g, '~')];
      }
      cur = asObj(target);
    }
    return cur as T;
  };

  const compileSchema = (schema: Json): ValidateFunction => {
    if (typeof schema.$ref === 'string') {
      return ajv.compile({ $ref: `${DOC_ID}${schema.$ref.replace(SCHEMA_REF, '#/$defs/')}` });
    }
    return ajv.compile(schema);
  };

  const servers = (doc.servers as { url: string }[] | undefined) ?? [];
  const basePath = servers[0]?.url ?? '';
  const rootSecurity = (doc.security as unknown[] | undefined) ?? [];
  const operations: Operation[] = [];

  for (const [path, item] of Object.entries(asObj(doc.paths))) {
    const pathItem = asObj(item);
    for (const method of METHODS) {
      if (!pathItem[method]) continue;
      const op = asObj(pathItem[method]);
      const operationId = String(op.operationId);

      const security = (op.security as unknown[] | undefined) ?? rootSecurity;
      const optionalAuth =
        security.length > 0 && security.some((r) => Object.keys(asObj(r)).length === 0);

      let body: Operation['body'] = null;
      if (op.requestBody) {
        const rb = resolveRef(op.requestBody);
        const content = asObj(rb.content);
        const required = rb.required === true;
        if (content['application/json']) {
          body = {
            required,
            kind: 'json',
            validate: compileSchema(asObj(asObj(content['application/json']).schema)),
          };
        } else if (content['multipart/form-data']) {
          body = { required, kind: 'multipart' };
        }
      }

      const parameters: Operation['parameters'] = [];
      const paramList = [
        ...((pathItem.parameters as unknown[]) ?? []),
        ...((op.parameters as unknown[]) ?? []),
      ];
      for (const p of paramList) {
        const param = resolveRef(p);
        const location = param.in;
        if (location !== 'path' && location !== 'query') continue;
        parameters.push({
          in: location,
          validate: ajv.compile({
            type: 'object',
            required: param.required === true ? [String(param.name)] : [],
            properties: { [String(param.name)]: asObj(param.schema) },
          }),
        });
      }

      const responses = new Map<string, ResponseSpec>();
      for (const [status, r] of Object.entries(asObj(op.responses))) {
        const resp = resolveRef(r);
        const content = new Map<string, ValidateFunction>();
        for (const [mediaType, media] of Object.entries(asObj(resp.content))) {
          content.set(mediaType, compileSchema(asObj(asObj(media).schema)));
        }
        responses.set(status, { content });
      }

      operations.push({
        operationId,
        method: method.toUpperCase(),
        path,
        routePath: path.replace(/\{([^}]+)\}/g, ':$1'),
        secured: security.length > 0 && !optionalAuth,
        optionalAuth,
        body,
        parameters,
        responses,
      });
    }
  }
  return { basePath, operations };
}

/** Converts Ajv errors to the contract's `errors[]` (`field`, `message`). */
export function toFieldErrors(
  errors: ErrorObject[] | null | undefined,
  root = 'body',
): FieldError[] {
  const out: FieldError[] = [];
  const seen = new Set<string>();
  for (const e of errors ?? []) {
    let field = e.instancePath.replace(/^\//, '').replace(/\//g, '.');
    if (e.keyword === 'required') field = join(field, String(e.params.missingProperty));
    else if (e.keyword === 'additionalProperties')
      field = join(field, String(e.params.additionalProperty));
    if (!field) field = root;
    const message = e.message ?? 'is invalid';
    const key = `${field}|${message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ field, message });
  }
  return out;
}

function join(a: string, b: string): string {
  return a ? `${a}.${b}` : b;
}
