import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { maxProductImageBytes } from "@iskra/shared";
import { Errors } from "moleculer";
import sharp from "sharp";
import { env } from "../../env.js";

const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;
function createStorage(endpoint: string) {
  if (!endpoint || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) return undefined;
  return new S3Client({
    endpoint,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
  });
}

const storage = createStorage(S3_ENDPOINT);
const uploadStorage = createStorage(env.S3_UPLOAD_ORIGIN);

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

export async function prepareImage(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > maxProductImageBytes) return invalidImage();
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

function uploadKey(uploadId: string) {
  return `products/uploads/${uploadId}`;
}

export async function presignImageUpload(uploadId: string, expiresIn: number) {
  if (!uploadStorage) {
    throw new Errors.MoleculerClientError(
      "Direct image upload unavailable",
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
    );
  }
  return createPresignedPost(uploadStorage, {
    Bucket: S3_BUCKET,
    Key: uploadKey(uploadId),
    Conditions: [["content-length-range", 1, maxProductImageBytes]],
    Expires: expiresIn,
  });
}

export async function readImageUpload(uploadId: string) {
  const { Body, ContentLength } = await getStorage()
    .send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: uploadKey(uploadId) }), {
      abortSignal: AbortSignal.timeout(10_000),
    })
    .catch((error: unknown) => {
      if (error instanceof Error && error.name === "NoSuchKey") {
        throw new Errors.MoleculerClientError("Image upload missing", 422, "IMAGE_UPLOAD_MISSING");
      }
      throw error;
    });
  if (!Body) throw new Error("Missing upload body");
  if (ContentLength === undefined || ContentLength < 1 || ContentLength > maxProductImageBytes) {
    if ("destroy" in Body) Body.destroy();
    return invalidImage();
  }
  return Body.transformToByteArray();
}

export async function deleteImageUpload(uploadId: string) {
  await getStorage().send(
    new DeleteObjectCommand({
      Bucket: S3_BUCKET,
      Key: uploadKey(uploadId),
    }),
    { abortSignal: AbortSignal.timeout(10_000) },
  );
}
