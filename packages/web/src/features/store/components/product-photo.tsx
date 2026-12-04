import { theme } from "antd";
import { useState } from "react";
import { m } from "../../../paraglide/messages.js";

export function ProductPhoto({
  productId,
  imageId,
  name,
}: {
  productId: string;
  imageId?: string | null;
  name: string;
}) {
  const { token } = theme.useToken();
  const [failedId, setFailedId] = useState<string>();
  const showImage = imageId && imageId !== failedId;

  return (
    <div
      className="flex aspect-[4/3] items-center justify-center overflow-hidden"
      style={{
        background: token.colorFillQuaternary,
        color: token.colorTextSecondary,
        borderRadius: token.borderRadius,
      }}
    >
      {showImage ? (
        <img
          src={`/api/catalog/${productId}/images/${imageId}`}
          alt={name}
          loading="lazy"
          className="h-full w-full object-contain"
          onError={() => setFailedId(imageId)}
        />
      ) : (
        <span className="text-center text-sm">{m.catalog_no_photo()}</span>
      )}
    </div>
  );
}
