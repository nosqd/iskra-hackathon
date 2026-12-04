import { createHmac, timingSafeEqual } from "node:crypto";
import { Errors } from "moleculer";
import { z } from "zod";

const maxAgeSeconds = 60 * 60;
const futureToleranceSeconds = 30;
const telegramUser = z.object({
  id: z
    .int()
    .positive()
    .max(2 ** 52 - 1),
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().optional(),
});

function invalidInitData() {
  return new Errors.MoleculerClientError(
    "Invalid Telegram launch data",
    401,
    "INVALID_TELEGRAM_DATA",
  );
}

export function verifyInitData(initData: string, token: string) {
  const params = new URLSearchParams(initData);
  const fields = new Set(params.keys());
  const hash = params.get("hash");
  if (params.size !== fields.size || !hash || !/^[a-f0-9]{64}$/i.test(hash)) {
    throw invalidInitData();
  }
  params.delete("hash");
  if ([...params].some(([key, value]) => !/^[a-z_]+$/.test(key) || /[\r\n]/.test(value))) {
    throw invalidInitData();
  }
  params.sort();
  const data = [...params].map(([key, value]) => `${key}=${value}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(data).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex"))) throw invalidInitData();

  const authDate = params.get("auth_date") ?? "";
  const age = Math.floor(Date.now() / 1000) - Number(authDate);
  if (!/^\d{1,12}$/.test(authDate) || age < -futureToleranceSeconds || age > maxAgeSeconds) {
    throw invalidInitData();
  }

  let user: unknown;
  try {
    user = JSON.parse(params.get("user") ?? "");
  } catch {
    throw invalidInitData();
  }
  const parsed = telegramUser.safeParse(user);
  if (!parsed.success) throw invalidInitData();

  const { id, first_name, last_name } = parsed.data;
  return {
    telegramUserId: String(id),
    name: [first_name, last_name].filter(Boolean).join(" ").slice(0, 200),
  };
}
