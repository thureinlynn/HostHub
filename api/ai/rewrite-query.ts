import {
  handleRewriteQuery,
  type ApiRequestLike,
  type ApiResponseLike,
} from '../../src/server/searchHandlers';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike) {
  await handleRewriteQuery(req, res);
}
