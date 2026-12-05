import type { PublicProduct } from "@iskra/shared";
import { Button, Carousel } from "antd";
import type { CarouselRef } from "antd/es/carousel";
import { useRef, useState } from "react";
import { m } from "../../../paraglide/messages.js";
import { ProductPhoto } from "./product-photo";

export function ProductGallery({ product }: { product: PublicProduct }) {
  const carousel = useRef<CarouselRef>(null);
  const [index, setIndex] = useState(0);
  const { id, name, coverImageId } = product;
  const imageIds = coverImageId
    ? [coverImageId, ...product.imageIds.filter((imageId) => imageId !== coverImageId)]
    : product.imageIds;

  if (imageIds.length < 2) {
    return <ProductPhoto productId={id} imageId={imageIds[0] ?? null} name={name} />;
  }

  return (
    <section aria-label={m.catalog_gallery()} className="min-w-0">
      <Carousel
        ref={carousel}
        dots={false}
        draggable
        infinite={false}
        beforeChange={(_, next) => setIndex(next)}
      >
        {imageIds.map((imageId) => (
          <ProductPhoto key={imageId} productId={id} imageId={imageId} name={name} />
        ))}
      </Carousel>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Button size="small" disabled={index === 0} onClick={() => carousel.current?.prev()}>
          {m.catalog_previous_photo()}
        </Button>
        <span aria-live="polite">
          {m.catalog_photo_position({ current: index + 1, total: imageIds.length })}
        </span>
        <Button
          size="small"
          disabled={index === imageIds.length - 1}
          onClick={() => carousel.current?.next()}
        >
          {m.catalog_next_photo()}
        </Button>
      </div>
    </section>
  );
}
