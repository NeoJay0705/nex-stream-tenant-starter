import type { Handlers } from '../context.js';
import { accountHandlers } from './accounts.js';
import { unavailableHandlers, unavailableOperations } from './unavailable.js';

/** Every implemented operation by `operationId`. Later tasks add their handler maps here. */
export const defaultHandlers: Handlers = { ...accountHandlers, ...unavailableHandlers };

/** Operations that always answer 404 before authentication and validation. */
export const alwaysNotFound: ReadonlySet<string> = new Set(unavailableOperations);

/**
 * Contract operations that are not implemented yet: they answer the generic 404 for now.
 * T4a removes the account and creator ones, T4b the public channel ones.
 */
export const pendingOperations: readonly string[] = [
  'deleteAccount',
  'listLiveChannels',
  'searchChannels',
  'getChannel',
  'sendHeartbeat',
  'getMyChannel',
  'updateMyChannel',
  'uploadMyChannelCover',
  'getStreamKey',
  'resetStreamKey',
  'endBroadcast',
  'suspendUser',
  'unsuspendUser',
  'disableChannel',
  'enableChannel',
];
