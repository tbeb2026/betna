"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { readUploadError, uploadErrorMessage } from "./upload-utils";

export type MediaPurpose = "LISTING" | "INSPECTION_EVIDENCE";

type UploadTarget = {
  mediaId: string;
  uploadUrl: string;
  headers?: Record<string, string>;
  maxBytes: number;
};

type MediaUploaderProps = {
  propertyId: string;
  purpose?: MediaPurpose;
  maxBytes?: number;
};

type SavedMedia = {
  id: string;
  status: "PENDING" | "CLEAN";
  isPublic: boolean;
  contentType: string;
  url?: string | null;
};

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

/** Stages images in the browser, then uploads bytes directly to signed storage. */
export function MediaUploader({
  propertyId,
  purpose = "LISTING",
  maxBytes = DEFAULT_MAX_BYTES,
}: MediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("portal.media");
  const [selected, setSelected] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadingName, setUploadingName] = useState("");
  const [saved, setSaved] = useState<SavedMedia[]>([]);
  const savedRequestRef = useRef(0);
  const previews = useMemo(
    () => selected.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [selected],
  );

  useEffect(
    () => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)),
    [previews],
  );

  const loadSaved = useCallback(async (showError = true) => {
    const requestId = savedRequestRef.current + 1;
    savedRequestRef.current = requestId;
    try {
      const response = await fetch(`/api/bff/media/property/${encodeURIComponent(propertyId)}`, {
        headers: { Accept: "application/json" },
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await readUploadError(response, t("loadFailed")));
      const body = (await response.json()) as SavedMedia[];
      setSaved(Array.isArray(body) ? body : []);
    } catch (error) {
      if (showError && requestId === savedRequestRef.current) {
        setMessage(uploadErrorMessage(error, t("loadFailed"), t("networkFailed")));
      }
    }
  }, [propertyId, t]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  function chooseFiles(files: FileList | File[]) {
    const next = Array.from(files);
    const invalid = next.find(
      (file) =>
        !file.type.startsWith("image/") ||
        file.size <= 0 ||
        file.size > maxBytes,
    );
    if (invalid) {
      setMessage(t("invalidImage", { name: invalid.name }));
      return;
    }
    setMessage("");
    setSelected((current) => {
      const existing = new Set(
        current.map((file) => `${file.name}:${file.size}:${file.lastModified}`),
      );
      return [
        ...current,
        ...next.filter(
          (file) =>
            !existing.has(`${file.name}:${file.size}:${file.lastModified}`),
        ),
      ];
    });
  }

  function removeFile(fileToRemove: File) {
    if (uploading) return;
    setSelected((files) => files.filter((file) => file !== fileToRemove));
  }

  async function upload() {
    if (!selected.length || uploading) return;
    savedRequestRef.current += 1;
    setUploading(true);
    setMessage("");
    let remaining = [...selected];
    try {
      for (const file of selected) {
        setUploadingName(file.name);
        const targetResponse = await fetch("/api/bff/media/upload-target", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            propertyId,
            purpose,
            contentType: file.type,
            sizeBytes: file.size,
            fileName: file.name,
          }),
        });
        if (!targetResponse.ok) {
          throw new Error(
            await readUploadError(targetResponse, t("prepareFailed")),
          );
        }
        const target = (await targetResponse.json()) as UploadTarget;
        const uploadResponse = await fetch(target.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type, ...(target.headers ?? {}) },
          body: file,
        });
        if (!uploadResponse.ok) {
          throw new Error(
            await readUploadError(
              uploadResponse,
              t("uploadFailed", { name: file.name }),
            ),
          );
        }
        const completeResponse = await fetch(
          `/api/bff/media/${encodeURIComponent(target.mediaId)}/complete`,
          {
            method: "POST",
            headers: { Accept: "application/json" },
            credentials: "include",
          },
        );
        if (!completeResponse.ok) {
          throw new Error(
            await readUploadError(
              completeResponse,
              t("scanFailed", { name: file.name }),
            ),
          );
        }
        const completion = (await completeResponse
          .json()
          .catch(() => null)) as { status?: string } | null;
        remaining = remaining.filter((candidate) => candidate !== file);
        setSelected(remaining);
        if (completion?.status === "REJECTED")
          throw new Error(t("rejected", { name: file.name }));
      }
      if (inputRef.current) inputRef.current.value = "";
      await loadSaved(false);
      setMessage(t("complete"));
    } catch (error) {
      setMessage(uploadErrorMessage(error, t("failed"), t("networkFailed")));
    } finally {
      setUploadingName("");
      setUploading(false);
    }
  }

  return (
    <section
      aria-labelledby="media-uploader-title"
      className="form-section media-uploader"
    >
      <div className="media-uploader-heading">
        <div>
          <h3 id="media-uploader-title">{t("title")}</h3>
          <p className="form-help">{t("help")}</p>
        </div>
        <span className="media-count">{selected.length}/20</span>
      </div>
      <label
        className="media-dropzone"
        htmlFor="property-media"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          chooseFiles(event.dataTransfer.files);
        }}
      >
        <span className="media-dropzone-icon" aria-hidden="true">
          ＋
        </span>
        <span className="media-dropzone-title">{t("choose")}</span>
        <span className="form-help">{t("dropHelp")}</span>
        <input
          ref={inputRef}
          id="property-media"
          name="property-media"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          onChange={(event) => chooseFiles(event.target.files ?? [])}
          disabled={uploading}
        />
      </label>
      {selected.length ? (
        <div className="media-preview-grid" aria-label={t("previewLabel")}>
          {previews.map(({ file, url }) => (
            <figure
              className="media-preview"
              key={`${file.name}:${file.size}:${file.lastModified}`}
            >
              <img src={url} alt="" />
              <figcaption title={file.name}>{file.name}</figcaption>
              <button
                type="button"
                onClick={() => removeFile(file)}
                disabled={uploading}
                aria-label={t("remove", { name: file.name })}
              >
                ×
              </button>
            </figure>
          ))}
        </div>
      ) : null}
      {saved.length ? (
        <div className="media-saved" aria-label={t("savedLabel")}>
          <div className="media-uploader-heading">
            <strong>{t("savedTitle")}</strong>
            <span className="media-count">{saved.length}</span>
          </div>
          <div className="media-preview-grid media-saved-grid">
            {saved.map((media, index) => (
              <figure className="media-preview media-saved-card" key={media.id}>
                {media.url ? (
                  <img src={media.url} alt={t("savedImageAlt", { index: index + 1 })} />
                ) : (
                  <span className="media-status">{t("processing")}</span>
                )}
              </figure>
            ))}
          </div>
        </div>
      ) : null}
      {uploadingName ? (
        <p className="form-help" role="status">
          {t("uploadingFile", { name: uploadingName })}
        </p>
      ) : null}
      <div className="media-uploader-actions">
        <button
          className="button secondary"
          type="button"
          onClick={upload}
          disabled={!selected.length || uploading}
        >
          {uploading ? t("uploading") : t("upload")}
        </button>
        {selected.length ? (
          <span className="form-help">
            {t("ready", { count: selected.length })}
          </span>
        ) : null}
      </div>
      {message ? (
        <p
          role="status"
          className={
            /failed|could not|unavailable|rejected/i.test(message)
              ? "form-error"
              : "form-success"
          }
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}
