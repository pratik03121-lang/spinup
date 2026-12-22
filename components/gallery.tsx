import Image from "next/image";
import type { LocationImage } from "@/lib/types";

export function Gallery({
  images,
  name,
}: {
  images: LocationImage[];
  name: string;
}) {
  return (
    <div className="gallery-grid">
      {images.map((image, index) => (
        <figure
          className="gallery-item"
          key={image.id}
          data-category={image.category}
        >
          <div className="gallery-item__media">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
              loading="lazy"
            />
            <span className="gallery-item__index">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>
          <figcaption className="gallery-item__caption">
            <span className="gallery-item__category">{image.category}</span>
            <span>{image.caption}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
