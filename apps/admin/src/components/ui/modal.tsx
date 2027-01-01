"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, FormEvent, MouseEvent, ReactNode } from "react";
import { Icon } from "./icon";

export interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  className?: string;
  hideClose?: boolean;
  style?: CSSProperties;
  /**
   * A form popup, built like Article Settings: the body and footer are one `<form>` (the footer's
   * submit button runs native validation), on the cream side panel, 548px wide, without the X
   * (the footer has Back). `onSubmit` is for forms read with `FormData`; otherwise the submit
   * button's `onClick` does the work.
   */
  asForm?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  asForm = false,
  width = asForm ? 548 : 560,
  className,
  hideClose = asForm,
  style,
  onSubmit,
}: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }); // after every render: Escape closes the native dialog, also when the parent keeps the popup open

  if (!open) return null;

  // Escape and the back gesture close the native dialog (-> `close`); a click on the backdrop lands on the dialog
  // itself, outside its box (`closedby="any"` is not in Safari).
  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (
      e.target === e.currentTarget &&
      (e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom)
    )
      onClose();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={["admin-modal", asForm ? "admin-modal--side" : "", className]
        .filter(Boolean)
        .join(" ")}
      style={{ maxWidth: width, ...style }}
      onClose={onClose}
      onClick={onBackdrop}
    >
      <div className="admin-modal__header">
        <div>
          <div className="admin-modal__title">{title}</div>
          {subtitle ? <div className="admin-modal__subtitle">{subtitle}</div> : null}
        </div>
        {!hideClose ? (
          <button type="button" className="admin-modal__close" onClick={onClose} aria-label="Close">
            <Icon name="x" size={20} />
          </button>
        ) : null}
      </div>
      {asForm ? (
        <form
          className="admin-modal__form"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit?.(event);
          }}
        >
          <div className="admin-modal__body">{children}</div>
          {footer ? <div className="admin-modal__footer">{footer}</div> : null}
        </form>
      ) : (
        <>
          <div className="admin-modal__body">{children}</div>
          {footer ? <div className="admin-modal__footer">{footer}</div> : null}
        </>
      )}
    </dialog>
  );
}
