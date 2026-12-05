import { maxProductImageBytes, maxProductImages, type Product } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Modal, Popconfirm, Tag, Typography } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useRef, useState, type ChangeEvent } from "react";
import { m } from "../../../paraglide/messages.js";
import { ProductPhoto } from "../../store/components/product-photo";
import { useWorkspaceCredentials } from "../queries";
import { useCatalogWrite, workspaceImageOptions } from "./queries";

export function ProductImages({ product, close }: { product: Product; close: () => void }) {
  const write = useCatalogWrite();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [invalidFile, setInvalidFile] = useState(false);
  const busy = uploading || write.isPending;
  const { id, imageIds, coverImageId, revision } = product;

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length || busy) return;
    const invalid =
      files.length + imageIds.length > maxProductImages ||
      files.some((file) => !file.size || file.size > maxProductImageBytes);
    setInvalidFile(invalid);
    if (invalid) return;

    setUploading(true);
    try {
      let nextRevision = revision;
      for (const file of files) {
        const updated = await write.mutateAsync({
          kind: "images",
          id,
          revision: nextRevision,
          file,
        });
        nextRevision = updated.revision;
      }
    } catch {
      return;
    } finally {
      setUploading(false);
    }
  }

  function save(nextIds: string[], nextCover: string | null) {
    write.mutate({
      kind: "gallery",
      id,
      body: { revision, imageIds: nextIds, coverImageId: nextCover },
    });
  }

  function move(index: number, offset: number) {
    const next = [...imageIds];
    const from = next[index];
    const to = next[index + offset];
    if (!from || !to) return;
    next[index] = to;
    next[index + offset] = from;
    save(next, coverImageId);
  }

  return (
    <Modal
      open
      width={620}
      title={m.catalog_gallery()}
      footer={
        <Button disabled={busy} onClick={close}>
          {m.catalog_close()}
        </Button>
      }
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: false }}
      onCancel={close}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            disabled={busy || imageIds.length >= maxProductImages}
            onChange={(event) => void upload(event)}
          />
          <Button
            icon={<UploadOutlined />}
            type="primary"
            size="middle"
            className="self-start"
            loading={uploading}
            disabled={busy || imageIds.length >= maxProductImages}
            onClick={() => fileInput.current?.click()}
          >
            {m.catalog_upload_photos()}
          </Button>
          <Typography.Text type="secondary">{m.catalog_photo_limits()}</Typography.Text>
        </div>
        {invalidFile && <Alert type="error" title={m.catalog_invalid_upload()} />}
        {imageIds.map((imageId, index) => (
          <div
            className="gallery-admin-row grid grid-cols-[minmax(80px,7rem)_minmax(0,1fr)] items-start gap-3"
            key={imageId}
          >
            <WorkspacePhoto productId={id} imageId={imageId} name={product.name} />
            <div className="flex flex-wrap items-center gap-2">
              <Button size="small" disabled={busy || index === 0} onClick={() => move(index, -1)}>
                {m.catalog_move_up()}
              </Button>
              <Button
                size="small"
                disabled={busy || index === imageIds.length - 1}
                onClick={() => move(index, 1)}
              >
                {m.catalog_move_down()}
              </Button>
              {coverImageId === imageId ? (
                <Tag>{m.catalog_cover()}</Tag>
              ) : (
                <Button size="small" disabled={busy} onClick={() => save(imageIds, imageId)}>
                  {m.catalog_set_cover()}
                </Button>
              )}
              <Popconfirm
                title={m.catalog_remove_photo_confirm()}
                okText={m.catalog_remove_photo()}
                cancelText={m.catalog_cancel()}
                onConfirm={() => {
                  const remaining = imageIds.filter((key) => key !== imageId);
                  save(remaining, coverImageId === imageId ? (remaining[0] ?? null) : coverImageId);
                }}
              >
                <Button danger size="small" disabled={busy}>
                  {m.catalog_remove_photo()}
                </Button>
              </Popconfirm>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function WorkspacePhoto({
  productId,
  imageId,
  name,
}: {
  productId: string;
  imageId: string;
  name: string;
}) {
  const credentials = useWorkspaceCredentials();
  const { data } = useQuery(workspaceImageOptions(credentials, productId, imageId));

  return (
    <ProductPhoto
      productId={productId}
      name={name}
      source={data ? `data:image/webp;base64,${data}` : null}
    />
  );
}
