import { bool, cleanEnv, host, makeValidator, port, str, url } from "envalid";

const required = makeValidator<string>((value) => {
  if (!value.trim()) throw new Error("A value is required");
  return value;
});

const mongoUri = makeValidator<string>((value) => {
  if (!/^mongodb(?:\+srv)?:\/\/.+/.test(value)) throw new Error("Expected a MongoDB URI");
  return value;
});

const jwtSecret = makeValidator<Uint8Array>((value) => {
  const secret = new TextEncoder().encode(value);
  if (secret.length < 32) throw new Error("JWT secret must be at least 32 bytes");
  return secret;
});

const corsOrigins = makeValidator<string[]>((value) =>
  value.split(",").map((entry) => {
    const origin = entry.trim();
    const parsed = new URL(origin);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new Error("Expected a comma-separated list of HTTP(S) origins");
    }
    return origin;
  }),
);

const telegramToken = makeValidator<string>((value) => {
  if (value && !/^\d+:[\w-]+$/.test(value)) throw new Error("Invalid Telegram bot token");
  return value;
});

export const env = cleanEnv(process.env, {
  HOST: host({ default: "127.0.0.1" }),
  PORT: port({ default: 3000 }),
  MONGODB_URI: mongoUri(),
  JWT_ISSUER: url(),
  JWT_AUDIENCE: required(),
  JWT_SECRET: jwtSecret(),
  CORS_ORIGINS: corsOrigins(),
  TRUST_PROXY: bool({ default: false }),
  NODE_ENV: str({ choices: ["development", "test", "production"], default: "development" }),
  TELEGRAM_BOT_TOKEN: telegramToken({ default: "" }),
});
