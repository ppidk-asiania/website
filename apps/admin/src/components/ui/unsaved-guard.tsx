"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "./confirm-dialog";

/** The in-app address a plain click on a link opens; null for a new tab, a download or another site. */
function leavingTo(event: MouseEvent): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }
  const link = (event.target as Element).closest("a");
  if (!link?.href || link.target === "_blank" || link.hasAttribute("download")) return null;
  const url = new URL(link.href);
  const samePage = url.pathname === location.pathname && url.search === location.search;
  return url.origin === location.origin && !samePage ? url.pathname + url.search + url.hash : null;
}

/**
 * Asks before a form with unsaved changes is left. `value` is everything the person can type; what
 * it holds when the form opens (`open` turns true) counts as saved. `leave(fn)` runs `fn` at once,
 * or after the person agrees; render `dialog` in the form.
 */
export function useUnsavedGuard(
  open: boolean,
  value: unknown,
): { leave: (run: () => void) => void; dialog: ReactNode } {
  const router = useRouter();
  const current = open ? JSON.stringify(value) : null;
  const [saved, setSaved] = useState<string | null>(null);
  if ((saved === null) !== (current === null)) setSaved(current);
  const unsaved = saved !== null && current !== null && saved !== current;
  const [pending, setPending] = useState<{ run: () => void } | null>(null);

  useEffect(() => {
    if (!unsaved) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const href = leavingTo(event);
      if (href === null) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ run: () => router.push(href) });
    };
    // The browser's Back and Forward inside the panel. A browser without the Navigation API just leaves.
    const history = "navigation" in window ? window.navigation : null;
    let agreed = false;
    const onTraverse = (event: NavigateEvent) => {
      if (agreed || event.navigationType !== "traverse" || !event.cancelable) return;
      event.preventDefault();
      const { key } = event.destination;
      setPending({
        run: () => {
          agreed = true;
          history?.traverseTo(key);
        },
      });
    };
    history?.addEventListener("navigate", onTraverse);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      history?.removeEventListener("navigate", onTraverse);
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [unsaved, router]);

  return {
    leave: (run) => (unsaved ? setPending({ run }) : run()),
    dialog: (
      <ConfirmDialog
        open={pending !== null}
        title="Leave without saving?"
        confirmLabel="Leave"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          setPending(null);
          pending?.run();
        }}
      >
        Your changes are not saved yet and will be lost.
      </ConfirmDialog>
    ),
  };
}
