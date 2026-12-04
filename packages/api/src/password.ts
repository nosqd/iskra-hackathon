import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { Errors } from "moleculer";

const hashOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const hashPattern = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{64})$/;
const dummySalt = Buffer.alloc(16);
const dummyDigest = Buffer.alloc(32);
let activeVerifications = 0;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, hashOptions, (error, digest) => {
      if (error) return reject(error);
      resolve(digest);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const digest = await deriveKey(password, salt);
  return ["scrypt-v1", salt.toString("hex"), digest.toString("hex")].join("$");
}

export async function verifyPassword(password: string, storedHash?: string): Promise<boolean> {
  if (activeVerifications >= 2) {
    throw new Errors.MoleculerClientError("Too many login requests", 429, "RATE_LIMITED");
  }

  const [, saltHex, digestHex] = hashPattern.exec(storedHash ?? "") ?? [];
  const salt = saltHex ? Buffer.from(saltHex, "hex") : dummySalt;
  const expected = digestHex ? Buffer.from(digestHex, "hex") : dummyDigest;
  activeVerifications++;
  try {
    const digest = await deriveKey(password, salt);
    return timingSafeEqual(digest, expected) && digestHex !== undefined;
  } finally {
    activeVerifications--;
  }
}
