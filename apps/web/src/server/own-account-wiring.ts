import "server-only";
import { createHash, randomInt } from "node:crypto";
import { lazyEnv } from "@website/config/env";
import {
  createSqlAccountEmailStore,
  createSqlMemberProfileStore,
  createSqlSignatureStore,
} from "@website/db/sql";
import { logSecurityEvent } from "@website/observability";
import { webDb, webStorage } from "./db";
import { messenger } from "./messaging";
import { createOwnAccount } from "./own-account";
import { accountAdmin, passkeyStore } from "./passkeys";
import { logger, users, withinAddressLimit } from "./session";

export const ownAccount = lazyEnv(() =>
  createOwnAccount({
    admin: accountAdmin(),
    emails: createSqlAccountEmailStore(webDb()),
    passkeys: passkeyStore(),
    profiles: createSqlMemberProfileStore(webDb()),
    signatures: createSqlSignatureStore(webDb()),
    users: users(),
    storage: webStorage(),
    send: (message, key) => messenger().send(message, key),
    // a 6-digit code lives 15 minutes and allows 5 tries; the hash only keeps it out of plain sight
    hash: (uid, code) => createHash("sha256").update(`email-code:${uid}:${code}`).digest("hex"),
    randomInt,
    withinLimit: (email) => withinAddressLimit("email-code", email, 5),
    now: () => new Date(),
    securityEvent: (event) => logSecurityEvent(logger(), event),
  }),
);
