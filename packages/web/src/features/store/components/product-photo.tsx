import { PictureOutlined } from "@ant-design/icons";
import { theme } from "antd";
import { useState } from "react";
import { m } from "../../../paraglide/messages.js";

export function ProductPhoto({
  productId,
  imageId,
  name,
  source,
}: {
  productId: string;
  imageId?: string | null;
  source?: string | null;
  name: string;
}) {
  const { token } = theme.useToken();
  const [failedSource, setFailedSource] = useState<string>();
  const url =
    source === undefined && imageId ? `/api/catalog/${productId}/images/${imageId}` : source;
  const showImage = url && url !== failedSource;

  return (
    <div
      className="flex aspect-[4/3] items-center justify-center overflow-hidden"
      style={{
        background: token.colorFillTertiary,
        color: token.colorTextSecondary,
        borderRadius: token.borderRadius,
        border: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      {showImage ? (
        <img
          src={url}
          alt={name}
          loading="lazy"
          className="h-full w-full object-contain"
          onError={() => setFailedSource(url)}
        />
      ) : (
        <span className="flex flex-col items-center gap-1 text-center text-xs">
          <PictureOutlined style={{ fontSize: 20, color: token.colorTextTertiary }} />
          {m.catalog_no_photo()}
        </span>
      )}
    </div>
  );
}
