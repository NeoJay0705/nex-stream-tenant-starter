import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { ValidateFunction } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

// ajv-formats is CommonJS: under NodeNext its default import is typed as the module namespace.
const addFormats = addFormatsModule as unknown as (ajv: Ajv2020) => Ajv2020;

const SCHEMA_ID = 'urn:nexlive:chat-protocol';

export interface ChatValidators {
  /** Any server frame. */
  serverFrame: ValidateFunction;
  authFrame: ValidateFunction;
  postFrame: ValidateFunction;
  chatReplayResponse: ValidateFunction;
}

/** Compiles `api/chat-protocol.schema.json` (JSON Schema 2020-12). */
export function loadChatSchema(path: string): ChatValidators {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  ajv.addSchema(JSON.parse(readFileSync(path, 'utf8')) as object);
  const def = (name: string): ValidateFunction => {
    const validate = ajv.getSchema(`${SCHEMA_ID}#/$defs/${name}`);
    if (!validate) throw new Error(`chat schema has no definition ${name}`);
    return validate;
  };
  return {
    serverFrame: def('ServerFrame'),
    authFrame: def('AuthFrame'),
    postFrame: def('PostFrame'),
    chatReplayResponse: def('ChatReplayResponse'),
  };
}
