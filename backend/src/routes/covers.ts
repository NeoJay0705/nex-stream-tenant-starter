import type { FastifyInstance } from 'fastify';
import type { Ctx, Handlers } from '../context.js';
import type { Db } from '../db/index.js';
import { notFound, unauthenticated, validationFailed } from '../problem.js';
import { newId } from '../tokens.js';
import { creatorChannelView } from './creator.js';
import { lockOwnChannel } from './saas-actions.js';

export const MAX_COVER_BYTES = 5 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns the image MIME type when the magic bytes match JPEG, PNG or WebP (as the mock). */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const badCover = (message: string) => validationFailed([{ field: 'file', message }]);

export const coverHandlers = {
  async uploadMyChannelCover(ctx: Ctx) {
    if (!ctx.user) throw unauthenticated();
    const userId = ctx.user.id;
    const { req } = ctx;
    if (!req.isMultipart()) throw badCover('multipart/form-data with a `file` part is required');
    let part;
    try {
      part = await req.file({ limits: { fileSize: MAX_COVER_BYTES, files: 1 } });
    } catch {
      throw badCover('the multipart body is malformed');
    }
    if (!part || part.fieldname !== 'file') throw badCover('is required');
    let data: Buffer;
    try {
      data = await part.toBuffer();
    } catch {
      throw badCover('must be at most 5 MB');
    }
    const contentType = sniffImage(data);
    if (!contentType) throw badCover('must be a JPEG, PNG or WebP image');

    await ctx.app.db.transaction().execute(async (trx) => {
      await lockOwnChannel(trx, userId);
      const id = newId();
      await trx
        .insertInto('covers')
        .values({ id, channel_user_id: userId, content_type: contentType, bytes: data })
        .execute();
      await trx
        .updateTable('channels')
        .set({ cover_id: id })
        .where('user_id', '=', userId)
        .execute();
      // The new cover replaces the previous one (a new id also busts the immutable cache).
      await trx
        .deleteFrom('covers')
        .where('channel_user_id', '=', userId)
        .where('id', '!=', id)
        .execute();
    });
    return { status: 200, body: await creatorChannelView(ctx.app.db, userId) };
  },
} satisfies Handlers;

/** `GET /media/covers/{id}` (outside the contract, like the mock): the stored bytes. */
export function registerCoverRoute(app: FastifyInstance, db: Db): void {
  app.get<{ Params: { id: string } }>('/media/covers/:id', async (req, reply) => {
    const { id } = req.params;
    if (!UUID_RE.test(id)) throw notFound('Cover');
    const cover = await db
      .selectFrom('covers')
      .select(['content_type', 'bytes'])
      .where('id', '=', id.toLowerCase())
      .executeTakeFirst();
    if (!cover) throw notFound('Cover');
    return reply
      .type(cover.content_type)
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff')
      .send(cover.bytes);
  });
}
