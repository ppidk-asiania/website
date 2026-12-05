import "server-only";
import { createAccountAdmin } from "@website/auth";
import { lazyEnv } from "@website/config/env";
import {
  createDbFileStorage,
  createSqlAccountStore,
  createSqlAuthAccountStore,
  createSqlApplicationStore,
  createSqlAppointmentStore,
  createSqlAuditStore,
  createSqlAuditWriter,
  createSqlCertificateStore,
  createSqlVerificationReader,
  createSqlCampaignStore,
  createSqlChapterStore,
  createSqlChapterRecordStore,
  createSqlContentStore,
  createSqlEventStore,
  createSqlEventFeedStore,
  createSqlRegistrationStore,
  createSqlFinanceStore,
  createSqlFormStore,
  createSqlIncomingStore,
  createSqlInterviewStore,
  createSqlLetterSettingsStore,
  createSqlLetterStore,
  createSqlLetterArchive,
  createSqlLetterTypeStore,
  createSqlGalleryStore,
  createSqlMemberProfileStore,
  createSqlContactReader,
  createSqlMessageLog,
  createSqlOrgDocumentStore,
  createSqlInventoryStore,
  createSqlFlowStore,
  createSqlLoanStore,
  createSqlOpportunityApplicationStore,
  createSqlOpportunityStore,
  createSqlPublicPageStore,
  createSqlSponsorStore,
  createSqlCommitteeStore,
  createSqlDonationStore,
  createSqlOrgUnitStore,
  createSqlPasskeyStore,
  createSqlPeriodStore,
  createSqlPersonalityStore,
  createSqlRecruitmentStore,
  createSqlSignatureStore,
  createSqlRoleStore,
  createSqlUniversityStore,
  createSqlApiKeyStore,
  createSqlUnitDocumentStore,
  createSqlSubscriberReader,
  createSqlSubscriberStore,
  getDatabaseForRole,
  createSqlObjectiveStore,
  createSqlMeetingStore,
  createSqlActionItemStore,
  createSqlShortLinkStore,
  createSqlAiStore,
  createSqlAnalysisStore,
  createSqlZoomStore,
  createSqlSurveyStore,
  createSqlConversationStore,
  createSqlTaskShareStore,
  createSqlCalendarStore,
  createSqlJobStore,
  createSqlLogStore,
  createSqlVitalsStore,
  createSqlProgramStore,
  createSqlLpjStore,
  createSqlPeriodReport,
  setFileOrigin,
} from "@website/db/sql";
import { createLogger, type LogSinkEntry } from "@website/observability";
import { getAdminEnv } from "./env";

// Declared with its types so the lazy import of wiring.ts does not make adminStores' type circular.
// Security events have their own trail (audit).
async function recordLog(entry: LogSinkEntry): Promise<void> {
  if (entry.message === "security_event") return;
  await (await import("./wiring")).logRecorder()(entry);
}

export const adminDb = lazyEnv(() => {
  const env = getAdminEnv();
  setFileOrigin(env.WEB_URL ?? "");
  return getDatabaseForRole({
    role: "admin_rw",
    url: env.DATABASE_URL,
    connectionLimit: env.DATABASE_CONNECTION_LIMIT,
  });
});

export const imageStorage = lazyEnv(() => {
  const env = getAdminEnv();
  return createDbFileStorage({
    db: adminDb(),
    baseUrl: env.WEB_URL ?? "",
    secret: env.LINK_SIGNING_SECRET,
  });
});

export const adminStores = lazyEnv(() => {
  const env = getAdminEnv();
  const db = adminDb();
  return {
    accounts: createSqlAccountStore(db),
    roles: createSqlRoleStore(db),
    passkeys: createSqlPasskeyStore(db),
    audit: createSqlAuditWriter(db),
    auditLog: createSqlAuditStore(db),
    messageLog: createSqlMessageLog(db),
    jobs: createSqlJobStore(db),
    contacts: createSqlContactReader(db),
    content: createSqlContentStore(db),
    events: createSqlEventStore(db),
    eventFeeds: createSqlEventFeedStore(db),
    eventRegistrations: createSqlRegistrationStore(db),
    forms: createSqlFormStore(db),
    recruitments: createSqlRecruitmentStore(db),
    applications: createSqlApplicationStore(db),
    interviews: createSqlInterviewStore(db),
    personality: createSqlPersonalityStore(db),
    letters: createSqlLetterStore(db),
    letterTypes: createSqlLetterTypeStore(db),
    letterSettings: createSqlLetterSettingsStore(db),
    letterArchive: createSqlLetterArchive(db),
    incoming: createSqlIncomingStore(db),
    signatures: createSqlSignatureStore(db),
    certificates: createSqlCertificateStore(db),
    verification: createSqlVerificationReader(db),
    galleries: createSqlGalleryStore(db),
    chapters: createSqlChapterStore(db),
    chapterRecords: createSqlChapterRecordStore(db),
    periods: createSqlPeriodStore(db),
    orgUnits: createSqlOrgUnitStore(db),
    orgDocuments: createSqlOrgDocumentStore(db),
    sponsors: createSqlSponsorStore(db),
    publicPage: createSqlPublicPageStore(db),
    opportunities: createSqlOpportunityStore(db),
    opportunityApplications: createSqlOpportunityApplicationStore(db),
    inventory: createSqlInventoryStore(db),
    loans: createSqlLoanStore(db),
    flows: createSqlFlowStore(db),
    donations: createSqlDonationStore(db),
    committees: createSqlCommitteeStore(db),
    unitDocuments: createSqlUnitDocumentStore(db),
    memberProfiles: createSqlMemberProfileStore(db),
    universities: createSqlUniversityStore(db),
    apiKeys: createSqlApiKeyStore(db),
    appointments: createSqlAppointmentStore(db),
    campaigns: createSqlCampaignStore(db),
    subscribers: {
      ...createSqlSubscriberReader(db),
      ...createSqlSubscriberStore(db),
    },
    authAdmin: createAccountAdmin(createSqlAuthAccountStore(db)),
    logs: createSqlLogStore(db),
    vitals: createSqlVitalsStore(db),
    logger: createLogger({
      service: "admin",
      level: env.LOG_LEVEL,
      sink: recordLog,
    }),
    objectives: createSqlObjectiveStore(db),
    meetings: createSqlMeetingStore(db),
    actionItems: createSqlActionItemStore(db),
    shortLinks: createSqlShortLinkStore(db),
    zoom: createSqlZoomStore(db),
    ai: createSqlAiStore(db),
    analyses: createSqlAnalysisStore(db),
    surveys: createSqlSurveyStore(db),
    conversations: createSqlConversationStore(db),
    taskShares: createSqlTaskShareStore(db),
    calendar: createSqlCalendarStore(db),
    programs: createSqlProgramStore(db),
    lpj: createSqlLpjStore(db),
    periodReport: createSqlPeriodReport(db),
    finance: createSqlFinanceStore(db),
  };
});
