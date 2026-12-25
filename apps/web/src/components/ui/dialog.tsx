"use client";

import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
} from "react";

export type DialogProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  closeLabel?: string;
};

export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  restoreFocusRef,
  closeLabel = "Close dialog",
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const dialogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        (restoreFocusRef?.current ?? previousFocusRef.current)?.focus();
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const focusTarget = dialogRef.current?.querySelector<HTMLElement>(
      "[data-dialog-autofocus], button:not(:disabled), textarea:not(:disabled), input:not(:disabled)",
    );
    focusTarget?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, restoreFocusRef]);

  if (!open) return null;

  return (
    <div
      className="ui-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="ui-dialog"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
      >
        <header className="ui-dialog-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p id={descriptionId}>{description}</p> : null}
          </div>
          <button className="ui-dialog-close" type="button" onClick={onClose} aria-label={closeLabel}>
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export type ConfirmDialogProps = Omit<DialogProps, "children"> & {
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  busyLabel?: string;
  children?: ReactNode;
};

export function ConfirmDialog({
  confirmLabel,
  cancelLabel,
  busy = false,
  confirmDisabled = false,
  onConfirm,
  busyLabel = "Saving…",
  children,
  ...dialogProps
}: ConfirmDialogProps) {
  const canConfirm = !busy && !confirmDisabled;
  return (
    <Dialog {...dialogProps}>
      <div className="ui-dialog-body">{children}</div>
      <footer className="ui-dialog-actions">
        <button className="button ghost" type="button" onClick={dialogProps.onClose} disabled={busy}>
          {cancelLabel}
        </button>
        <button className="button primary" type="button" onClick={onConfirm} disabled={!canConfirm}>
          {busy ? busyLabel : confirmLabel}
        </button>
      </footer>
    </Dialog>
  );
}
