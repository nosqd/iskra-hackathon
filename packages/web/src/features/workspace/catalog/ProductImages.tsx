import { maxProductImageBytes, maxProductImages, type Product } from "@iskra/shared";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Modal, Popconfirm, Tag } from "antd";
import { useState, type ChangeEvent } from "react";
import { m } from "../../../paraglide/messages.js";
import { ProductPhoto } from "../../store/components/product-photo";
import { useWorkspaceCredentials } from "../queries";
import { useCatalogWrite, workspaceImageOptions } from "./queries";

export function ProductImages({ product, close }: { product: Product; close: () => void }) {
  const write = useCatalogWrite();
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
        <label className="flex flex-col items-start gap-1">
          <span>{m.catalog_upload_photos()}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy || imageIds.length >= maxProductImages}
            onChange={(event) => void upload(event)}
          />
        </label>
        <span>{m.catalog_photo_limits()}</span>
        {invalidFile && <Alert type="error" title={m.catalog_invalid_upload()} />}
        {imageIds.map((imageId, index) => (
          <div className="grid grid-cols-[7rem_1fr] items-start gap-3" key={imageId}>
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
                <Tag color="blue">{m.catalog_cover()}</Tag>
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
