interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => unknown;
}

export default function handler(_req: unknown, res: VercelLikeResponse) {
  res.status(200).json({ ok: true });
}
