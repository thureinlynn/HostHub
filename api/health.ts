import { handleHealth, type ApiRequestLike, type ApiResponseLike } from '../src/server/searchHandlers';

export default function handler(req: ApiRequestLike, res: ApiResponseLike) {
  handleHealth(req, res);
}
