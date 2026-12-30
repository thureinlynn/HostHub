import {
  handleSerperSearch,
  type ApiRequestLike,
  type ApiResponseLike,
} from '../src/server/searchHandlers';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike) {
  await handleSerperSearch(req, res);
}
