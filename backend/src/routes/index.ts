import type { Handlers } from '../context.js';
import { accountHandlers } from './accounts.js';
import { adminHandlers } from './admin.js';
import { creatorHandlers } from './creator.js';
import { unavailableHandlers, unavailableOperations } from './unavailable.js';

/** Every implemented operation by `operationId`. Later tasks add their handler maps here. */
export const defaultHandlers: Handlers = {
  ...accountHandlers,
  ...creatorHandlers,
  ...adminHandlers,
  ...unavailableHandlers,
};

/** Operations that always answer 404 before authentication and validation. */
export const alwaysNotFound: ReadonlySet<string> = new Set(unavailableOperations);

/**
 * Contract operations that are not implemented yet: they answer the generic 404 for now.
 * T4b removes the public channel ones and the cover upload.
 */
export const pendingOperations: readonly string[] = [
  'listLiveChannels',
  'searchChannels',
  'getChannel',
  'sendHeartbeat',
  'uploadMyChannelCover',
];
