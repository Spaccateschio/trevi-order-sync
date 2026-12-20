export function pushSendResult(status: number, body: string) {
  const invalid = (status === 400 && body.includes("INVALID_ARGUMENT")) || (status === 404 && body.includes("UNREGISTERED"));
  return { ok: status >= 200 && status < 300, invalid, retry: status === 429 || status >= 500, code: invalid ? "TOKEN_INVALID" : `FCM_${status}` };
}

export function pushMessage(input: { token: string; title: string; body: string; deliveryId: string; path: string }) {
  return { message: { token: input.token, data: { title: input.title, body: input.body, deliveryId: input.deliveryId, path: input.path }, webpush: { headers: { TTL: "7200", Urgency: "high" } } } };
}