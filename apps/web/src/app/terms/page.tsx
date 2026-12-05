import { LegalPage } from "@/components/site-frame";
import { Localized, pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("terms");

export default function TermsPage() {
  return <Localized render={(t) => <LegalPage {...t.terms} />} />;
}
