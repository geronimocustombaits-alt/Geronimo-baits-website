// Server-only helper for calling the Google Apps Script web app.
// Always sends the shared secret, so the script can refuse anyone else
// who finds the web app address.

// Text typed by a customer that starts with = + - or @ would be run by Google
// Sheets as a formula, which could read other cells (other customers' details)
// and send them away. A leading apostrophe makes Sheets treat it as plain text.
export const plainCell = (value: string) => (/^\s*[=+\-@]/.test(value) ? `'${value}` : value);

export async function callSheet(payload: Record<string, unknown>): Promise<Response> {
  const webhook = process.env.ORDERS_WEBHOOK_URL;
  const secret = process.env.ORDERS_WEBHOOK_SECRET;
  if (!webhook) throw new Error("ORDERS_WEBHOOK_URL missing");
  if (!secret) throw new Error("ORDERS_WEBHOOK_SECRET missing");
  return fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...payload, secret }),
    cache: "no-store",
  });
}

// Same, but parses the script's JSON answer.
export async function callSheetJson<T = Record<string, unknown>>(
  payload: Record<string, unknown>
): Promise<T & { success?: boolean; error?: string }> {
  const response = await callSheet(payload);
  return JSON.parse(await response.text());
}
