import type { Metadata } from "next";
import { unlistedMetadata } from "@/i18n/localized";
import { AttendPage } from "../attend-page";

export const generateMetadata = (): Promise<Metadata> => unlistedMetadata((t) => t.attend.title);
export const instant = false;

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AttendPage code={code.slice(0, 12)} />;
}
