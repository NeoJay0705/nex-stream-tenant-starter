import { notFound } from '../problem.js';
import type { Handlers } from '../context.js';

/**
 * Operations that need SaaS parts without an API (S4 replays, S7 chat). Against this backend they
 * always answer 404 `not_found` (BD5): before authentication and validation, whoever asks.
 */
export const unavailableOperations = [
  'listChannelReplays',
  'createChatToken',
  'getReplay',
  'listMyReplays',
  'deleteMyReplay',
  'listChatBans',
  'banChatUser',
  'unbanChatUser',
  'deleteChatMessage',
] as const;

export const unavailableHandlers: Handlers = Object.fromEntries(
  unavailableOperations.map((id) => [
    id,
    () => {
      throw notFound('Resource');
    },
  ]),
);
