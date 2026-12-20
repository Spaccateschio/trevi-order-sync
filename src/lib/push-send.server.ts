import { pushMessage, pushSendResult } from "./push-send";

/** One request owns its retries; credentials and device tokens never leave server code. */
export async function sendPhonePush(input: Parameters<typeof pushMessage>[0]) {
  const key = process.env["LOVABLE_API_KEY"];
  const connection = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!key || !connection) throw new Error("PUSH_NOT_CONFIGURED");
  let result = pushSendResult(503, "");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "X-Connection-Api-Key": connection, "Content-Type": "application/json" },
        body: JSON.stringify(pushMessage(input)), signal: AbortSignal.timeout(4000),
      });
      const body = await response.text();
      result = pushSendResult(response.status, body);
      // Provider responses may repeat a device token: never log the raw body.
      if (!result.ok) console.error("Firebase delivery failed", { status: response.status, code: result.code });
    } catch {
      result = pushSendResult(503, "");
    }
    if (!result.retry || attempt === 2) break;
    await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 500));
  }
  return result;
}