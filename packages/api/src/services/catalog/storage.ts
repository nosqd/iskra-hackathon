import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { maxProductImageBytes } from "@iskra/shared";
import { Errors } from "moleculer";
import sharp from "sharp";
import { env } from "../../env.js";

const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;
const storage =
  S3_ENDPOINT && S3_BUCKET && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY
    ? new S3Client({
        endpoint: S3_ENDPOINT,
        region: "us-east-1",
        forcePathStyle: true,
        credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
      })
    : undefined;

function getStorage() {
  if (!storage) {
    throw new Errors.MoleculerClientError(
      "Image storage unavailable",
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
    );
  }
  return storage;
}

function objectKey(productId: string, imageId: string) {
  return `products/${productId}/${imageId}.webp`;
}

export async function prepareImage(base64: string) {
  if (!/^[\w+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return invalidImage();
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > maxProductImageBytes || bytes.toString("base64") !== base64)
    return invalidImage();

  try {
    const input = sharp(bytes, { limitInputPixels: 24_000_000 });
    const metadata = await input.metadata();
    if (
      !metadata.format ||
      !["jpeg", "png", "webp"].includes(metadata.format) ||
      (metadata.pages ?? 1) > 1
    ) {
      return invalidImage();
    }
    return await input
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp()
      .toBuffer();
  } catch {
    return invalidImage();
  }
}

function invalidImage(): never {
  throw new Errors.MoleculerClientError("Invalid product image", 422, "INVALID_PRODUCT_IMAGE");
}

export async function putImage(productId: string, imageId: string, body: Buffer) {
  await getStorage().send(
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey(productId, imageId),
      Body: body,
      ContentType: "image/webp",
    }),
    { abortSignal: AbortSignal.timeout(10_000) },
  );
}

export async function getImage(productId: string, imageId: string) {
  try {
    const { Body } = await getStorage().send(
      new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: objectKey(productId, imageId),
      }),
      { abortSignal: AbortSignal.timeout(10_000) },
    );
    if (!Body) throw new Error("Missing image body");
    return await Body.transformToString("base64");
  } catch (error) {
    if (error instanceof Error && error.name === "NoSuchKey") {
      throw new Errors.MoleculerClientError("Image not found", 404, "NOT_FOUND");
    }
    throw error;
  }
}

export async function deleteImage(productId: string, imageId: string) {
  await getStorage().send(
    new DeleteObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey(productId, imageId),
    }),
    { abortSignal: AbortSignal.timeout(10_000) },
  );
}
