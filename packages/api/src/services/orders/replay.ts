import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { ZodType } from "zod";
import { env } from "../../env.js";

const encryptionKey = createHash("sha256")
  .update("iskra-order-replay-v1")
  .update(env.JWT_SECRET)
  .digest();

export function encryptResponse(response: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(response)), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decryptResponse<T>(value: string, schema: ZodType<T>): T {
  const [iv, tag, encrypted] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !encrypted) throw new Error("Invalid encrypted order response");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey, iv);
  decipher.setAuthTag(tag);
  return schema.parse(
    JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8")),
  );
}
