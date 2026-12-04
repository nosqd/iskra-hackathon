import { objectIdSchema, productImageIdSchema, productRevisionSchema } from "@iskra/shared";
import { errors as jwtErrors, jwtVerify, SignJWT } from "jose";
import { Errors } from "moleculer";
import { env } from "../../env.js";

const audience = `${env.JWT_AUDIENCE}:product-image-upload`;
const typ = "iskra-product-image-upload+jwt";
const claims = productRevisionSchema.extend({
  productId: objectIdSchema,
  uploadId: productImageIdSchema,
});
export const uploadFormLifetimeSeconds = 120;

export function issueUploadTicket(
  employeeId: string,
  productId: string,
  uploadId: string,
  revision: number,
) {
  return new SignJWT({ productId, uploadId, revision })
    .setProtectedHeader({ alg: "HS256", typ })
    .setIssuer(env.JWT_ISSUER)
    .setAudience(audience)
    .setSubject(employeeId)
    .setExpirationTime("10m")
    .sign(env.JWT_SECRET);
}

export async function readUploadTicket(ticket: string, employeeId: string, productId: string) {
  try {
    const { payload } = await jwtVerify(ticket, env.JWT_SECRET, {
      issuer: env.JWT_ISSUER,
      audience,
      subject: employeeId,
      typ,
      algorithms: ["HS256"],
      requiredClaims: ["exp"],
    });
    const parsed = claims.safeParse({
      productId: payload.productId,
      uploadId: payload.uploadId,
      revision: payload.revision,
    });
    if (parsed.success && parsed.data.productId === productId) return parsed.data;
  } catch (error) {
    if (!(error instanceof jwtErrors.JOSEError)) throw error;
  }
  throw new Errors.MoleculerClientError("Invalid image upload ticket", 422, "INVALID_IMAGE_UPLOAD");
}
