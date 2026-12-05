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

const appUrl = makeValidator<string>((value) => {
  if (!value) return value;
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || ![parsed.origin, parsed.origin + "/"].includes(value)) {
    throw new Error("Expected an HTTPS app origin");
  }
  return parsed.href;
});

const telegramStoreUrl = makeValidator<string>((value) => {
  if (!value) return value;
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("Expected an HTTPS Store URL without credentials");
  }
  return parsed.href;
});

const telegramUserId = makeValidator<number | undefined>((value) => {
  if (!value) return undefined;
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error("Expected a positive Telegram user ID");
  }
  return id;
});

const natsUrl = makeValidator<string>((value) => {
  if (!value) return value;
  const parsed = new URL(value);
  if (!["nats:", "tls:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("Expected a NATS URL");
  }
  return value;
});

const s3UploadOrigin = makeValidator<string>((value) => {
  if (!value) return value;
  const parsed = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (
    !(parsed.protocol === "https:" || (local && parsed.protocol === "http:")) ||
    ![parsed.origin, parsed.origin + "/"].includes(value)
  ) {
    throw new Error("Expected an HTTPS S3 upload origin or a loopback HTTP origin");
  }
  return parsed.origin;
});

const googleRedirectUri = makeValidator<string>((value) => {
  if (!value) return value;
  const parsed = new URL(value);
  const local = ["127.0.0.1", "localhost"].includes(parsed.hostname);
  if (
    !(parsed.protocol === "https:" || (local && parsed.protocol === "http:")) ||
    parsed.pathname !== "/account/google" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("Expected an HTTPS /account/google callback or a loopback HTTP callback");
  }
  return value;
});

const config = cleanEnv(process.env, {
  GOOGLE_LOGIN_ENABLED: bool({ default: false }),
  GOOGLE_CLIENT_ID: str({ default: "" }),
  GOOGLE_CLIENT_SECRET: str({ default: "" }),
  GOOGLE_REDIRECT_URI: googleRedirectUri({ default: "" }),
  S3_UPLOAD_ORIGIN: s3UploadOrigin({ default: "" }),
  S3_ENDPOINT: str({ default: "" }),
  S3_BUCKET: str({ default: "" }),
  S3_ACCESS_KEY_ID: str({ default: "" }),
  S3_SECRET_ACCESS_KEY: str({ default: "" }),
  HOST: host({ default: "127.0.0.1" }),
  PORT: port({ default: 3000 }),
  MONGODB_URI: mongoUri(),
  ISKRA_SETUP_SECRET: makeValidator<string>((value) => {
    if (value && !/^[A-Za-z0-9_-]{32,256}$/.test(value)) {
      throw new Error("Expected an installation secret of 32 to 256 URL-safe characters");
    }
    return value;
  })({ default: "" }),
  ISKRA_MODULES: str({ default: "" }),
  JWT_ISSUER: url(),
  JWT_AUDIENCE: required(),
  JWT_SECRET: jwtSecret(),
  CORS_ORIGINS: corsOrigins(),
  TRUST_PROXY: bool({ default: false }),
  NODE_ENV: str({ choices: ["development", "test", "production"], default: "development" }),
  MOLECULER_NATS_URL: natsUrl({ default: "" }),
  MOLECULER_NAMESPACE: required({ default: "iskra" }),
  MOLECULER_NODE_ID: str({ default: "" }),
  TELEGRAM_BOT_TOKEN: telegramToken({ default: "" }),
  APP_URL: appUrl({ default: "" }),
  TELEGRAM_STORE_URL: telegramStoreUrl({ default: "" }),
  TELEGRAM_STATUS_USER_ID: telegramUserId({ default: undefined }),
});

const google = [config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET, config.GOOGLE_REDIRECT_URI];
if (config.GOOGLE_LOGIN_ENABLED && !google.every(Boolean)) {
  throw new Error("Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI together");
}

export const env = {
  ...config,
  CORS_ORIGINS: config.APP_URL
    ? [...new Set([...config.CORS_ORIGINS, new URL(config.APP_URL).origin])]
    : config.CORS_ORIGINS,
};

export function readAccountProvisioningEnv() {
  return cleanEnv(process.env, {
    EMPLOYEE_SUBJECT: required(),
    EMPLOYEE_ROLE: required(),
    EMPLOYEE_PASSWORD: required(),
  });
}

export function readDemoSeedEnv() {
  return cleanEnv(process.env, {
    DEMO_EMPLOYEE_PASSWORD: required(),
  });
}
