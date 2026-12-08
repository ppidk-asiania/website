"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { FieldIcon } from "@/components/site-field-icon";
import type { Dictionary } from "@/i18n/dictionaries";
import { parseAccount, readAccount, rememberAccount } from "@/lib/remembered-account";

type Labels = Dictionary["account"];

/** `forget` is set when the server answered "signed out": the remembered account is dropped. */
export function LoginChip(props: { t: Labels; forget?: boolean }) {
  useEffect(() => {
    if (props.forget) rememberAccount(null);
  }, [props.forget]);
  return (
    <a className="site-account-chip" href="/login">
      {props.t.login}
    </a>
  );
}

const onStorage = (change: () => void) => {
  window.addEventListener("storage", change);
  return () => window.removeEventListener("storage", change);
};

/** Shown while the server checks the session: the last signed-in account, else the login chip. */
export function AccountFallback(props: { t: Labels }) {
  const raw = useSyncExternalStore(onStorage, readAccount, () => null);
  const account = useMemo(() => parseAccount(raw), [raw]);
  return account ? <SiteAccount {...account} t={props.t} /> : <LoginChip t={props.t} />;
}

function Avatar(props: { initials: string; picture: string | null }) {
  return props.picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- provider photo, any host
    <img
      className="site-account-avatar"
      src={props.picture}
      alt=""
      width={40}
      height={40}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className="site-account-avatar" aria-hidden="true">
      {props.initials}
    </span>
  );
}

export function SiteAccount(props: {
  name: string;
  initials: string;
  picture: string | null;
  email?: string | null;
  /** Set only for people who can open the admin app: adds its Dashboard to the menu. */
  adminUrl?: string | null;
  t: Labels;
}) {
  const [open, setOpen] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const router = useRouter();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { name, initials, picture, email } = props;

  useEffect(
    () => rememberAccount({ name, initials, picture, email: email ?? null }),
    [name, initials, picture, email],
  );

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      setOpen(false);
      buttonRef.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  async function signOut() {
    setSignOutFailed(false);
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error(String(response.status));
      setOpen(false);
      router.refresh();
    } catch {
      setSignOutFailed(true);
    }
  }

  return (
    <div ref={rootRef} className="site-account">
      <button
        ref={buttonRef}
        type="button"
        className="site-account-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${props.t.menu}: ${props.name}`}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar initials={initials} picture={picture} />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={props.t.menu}
          className="site-account-menu"
          onKeyDown={onMenuKeyDown}
        >
          <div className="site-account-head">
            <Avatar initials={initials} picture={picture} />
            <div>
              <p className="site-account-name">{name}</p>
              {email && email !== name ? <p className="site-account-email">{email}</p> : null}
            </div>
          </div>
          {props.adminUrl ? (
            <a role="menuitem" href={props.adminUrl}>
              <FieldIcon name="monitor" />
              {props.t.dashboard}
            </a>
          ) : null}
          <a role="menuitem" href="/settings/profile">
            <FieldIcon name="user" />
            {props.t.profile}
          </a>
          <a role="menuitem" href="/settings/account">
            <FieldIcon name="gear" />
            {props.t.account}
          </a>
          <button role="menuitem" type="button" onClick={() => void signOut()}>
            <FieldIcon name="logout" />
            {props.t.logout}
          </button>
        </div>
      )}
      {signOutFailed && (
        <p role="alert" className="site-account-error">
          {props.t.signOutFailed}
        </p>
      )}
    </div>
  );
}
