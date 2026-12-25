"use client";

import { useEffect, useState } from "react";

export type GalleryImage = { id: string; url: string; alt?: string };

export function PropertyGallery({
  images,
  title,
}: {
  images: GalleryImage[];
  title: string;
}) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const current = images[active] ?? images[0];

  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowRight")
        setActive((index) => (index + 1) % images.length);
      if (event.key === "ArrowLeft")
        setActive((index) => (index - 1 + images.length) % images.length);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [images.length, lightbox]);

  if (!images.length) {
    return (
      <div
        className="property-gallery-empty"
        role="img"
        aria-label={`${title}: no photos yet`}
      >
        <span aria-hidden="true">⌂</span>
        <p>Photos coming soon</p>
      </div>
    );
  }

  return (
    <div className="property-gallery">
      <button
        type="button"
        className="property-gallery-main"
        onClick={() => setLightbox(true)}
        aria-label={`Open ${title} photo gallery`}
      >
        <img
          key={current.id}
          src={current.url}
          alt={current.alt ?? title}
          loading="eager"
        />
        <span className="property-gallery-count">
          {active + 1} / {images.length}
        </span>
        <span className="property-gallery-expand" aria-hidden="true">
          ⤢
        </span>
      </button>
      {images.length > 1 ? (
        <div className="property-gallery-thumbs" aria-label="Choose a photo">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={index === active ? "active" : ""}
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
            >
              <img src={image.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
      {lightbox ? (
        <div
          className="property-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} photo gallery`}
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            className="property-lightbox-close"
            onClick={() => setLightbox(false)}
            aria-label="Close gallery"
          >
            ×
          </button>
          <button
            type="button"
            className="property-lightbox-nav previous"
            onClick={(event) => {
              event.stopPropagation();
              setActive((index) => (index - 1 + images.length) % images.length);
            }}
            aria-label="Previous photo"
          >
            ‹
          </button>
          <img
            src={current.url}
            alt={current.alt ?? title}
            onClick={(event) => event.stopPropagation()}
          />
          <button
            type="button"
            className="property-lightbox-nav next"
            onClick={(event) => {
              event.stopPropagation();
              setActive((index) => (index + 1) % images.length);
            }}
            aria-label="Next photo"
          >
            ›
          </button>
        </div>
      ) : null}
    </div>
  );
}
