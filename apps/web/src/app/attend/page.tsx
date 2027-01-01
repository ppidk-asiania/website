import type { Metadata } from "next";
import { unlistedMetadata } from "@/i18n/localized";
import { AttendPage } from "./attend-page";

export const generateMetadata = (): Promise<Metadata> => unlistedMetadata((t) => t.attend.title);
export const instant = false;

export default function Page() {
  return <AttendPage code="" />;
}
