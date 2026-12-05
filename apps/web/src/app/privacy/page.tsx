import { LegalPage } from "@/components/site-frame";
import { Localized, pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("privacy");

export default function PrivacyPage() {
  return <Localized render={(t) => <LegalPage {...t.privacy} />} />;
}
