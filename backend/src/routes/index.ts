import type { Handlers } from '../context.js';
import { accountHandlers } from './accounts.js';
import { adminHandlers } from './admin.js';
import { coverHandlers } from './covers.js';
import { creatorHandlers } from './creator.js';
import { publicHandlers } from './public.js';
import { unavailableHandlers, unavailableOperations } from './unavailable.js';

/** Every implemented operation by `operationId`. */
export const defaultHandlers: Handlers = {
  ...accountHandlers,
  ...creatorHandlers,
  ...coverHandlers,
  ...publicHandlers,
  ...adminHandlers,
  ...unavailableHandlers,
};

/** Operations that always answer 404 before authentication and validation. */
export const alwaysNotFound: ReadonlySet<string> = new Set(unavailableOperations);
