import { getDatabase, type Database } from "./store";
import type { DatabaseRole } from "../roles";

export {
  StoredTimestamp,
  getDatabase,
  type CollectionReference,
  type Database,
  type DocumentReference,
  type DocumentSnapshot,
  type Query,
  type QueryDocumentSnapshot,
  type Transaction,
} from "./store";
export { createSqlRateLimitStore } from "./rate-limit";
export {
  createSqlEventFeedReader,
  createSqlEventFeedStore,
  type EventFeedState,
  type SqlEventFeedReader,
  type SqlEventFeedStore,
} from "./event-feeds";
export { createSqlApiKeyStore, type ApiKeyRow, type SqlApiKeyStore } from "./api-keys";
export {
  createSqlAuditStore,
  createSqlAuditWriter,
  type AuditListQuery,
  type SqlAuditStore,
  type SqlAuditWriter,
  type RevertibleCollections,
  type RevertOutcome,
} from "./audit";
export { getDocumentsByIds } from "./batch";
export { deleteExpired, EXPIRING_COLLECTIONS } from "./expiry";
export { setFileOrigin, setQueryTrace, type QueryTrace } from "./store";
export {
  createSqlJobStore,
  JOB_BACKOFF_MS,
  JOB_LEASE_MS,
  JOB_MAX_ATTEMPTS,
  type ClaimedJob,
  type JobInput,
  type JobStatus,
  type SqlJobStore,
} from "./jobs";
export {
  createSqlVitalsStore,
  parseVitalBatch,
  VITAL_RETENTION_DAYS,
  VITAL_ROUTES_PER_DAY,
  type SqlVitalsStore,
} from "./web-vitals";
export {
  createSqlLogStore,
  LOG_RETENTION_DAYS,
  type LogEntryRow,
  type LogRecord,
  type SqlLogStore,
} from "./log-entries";
export {
  createSqlPageViewStore,
  periodsOf,
  SITE_PAGE,
  type PageViewHit,
  type PageViewKind,
  type PageViewStat,
  type SqlPageViewStore,
} from "./page-views";
export { nextNumbers } from "./counters";
export { createSqlSignatureStore } from "./signatures";
export {
  createSqlOrgDocumentReader,
  createSqlOrgDocumentStore,
  type SqlOrgDocumentReader,
  type SqlOrgDocumentStore,
} from "./org-documents";
export { createSqlUnitDocumentStore, type SqlUnitDocumentStore } from "./unit-documents";
export {
  createSqlIncomingStore,
  incomingSnapshot,
  type SqlIncomingStore,
  type IncomingAudit,
} from "./incoming";
export {
  createSqlLetterSettingsStore,
  createSqlLetterStore,
  createSqlLetterTypeStore,
  createSqlVerificationReader,
  createSqlLetterArchive,
  letterSnapshot,
  letterTypeSnapshot,
  type ArchiveGuest,
  type SqlLetterArchive,
  type SqlLetterSettingsStore,
  type SqlLetterStore,
  type SqlLetterTypeStore,
  type SqlVerificationReader,
  type LetterAudit,
  type LetterListQuery,
} from "./letters";
export {
  createSqlCertificateStore,
  type CertificateAudit,
  type SqlCertificateStore,
} from "./certificates";
export {
  cashEntrySnapshot,
  createSqlFinanceStore,
  financeSnapshot,
  type CashAudit,
  type FinanceAudit,
  type FinanceListQuery,
  type SqlFinanceStore,
} from "./finance";
export { createSqlPasskeyStore } from "./passkeys";
export { createSqlAuthAccountStore } from "./auth-accounts";
export { listOldAccounts, removeOldAccount } from "./old-accounts";
export {
  createSqlAccountEmailStore,
  EMAIL_CODE_ATTEMPTS,
  type AccountEmails,
  type EmailCodeCheck,
  type EmailCodeKind,
  type SqlAccountEmailStore,
} from "./account-emails";
export {
  checkFilePath,
  createDbFileStorage,
  createDiskFileStorage,
  fileContentType,
  FILE_LINK_PURPOSE,
  type FileVisibility,
} from "./storage";
export { createSqlWebhookEventStore } from "./webhooks";
export {
  createSqlContactReader,
  createSqlGroupNoticeReader,
  createSqlMessageLog,
  type SqlContactReader,
  type SqlMessageLog,
} from "./messages";
export {
  createSqlSubscriberReader,
  createSqlSubscriberStore,
  subscriberSnapshot,
  type SqlSubscriberReader,
  type SqlSubscriberStore,
  type SubscriberRow,
} from "./subscribers";
export {
  campaignSnapshot,
  createSqlCampaignStore,
  createSqlCampaignWebStore,
  type CampaignFields,
  type SqlCampaignStore,
  type SqlCampaignWebStore,
} from "./campaigns";
export {
  chapterSnapshot,
  createSqlChapterReader,
  createSqlChapterStore,
  type ChapterFields,
  type SqlChapterReader,
  type SqlChapterStore,
} from "./chapters";
export {
  appointmentSnapshot,
  createSqlAppointmentStore,
  type AppointmentAudit,
  type SqlAppointmentStore,
} from "./appointments";
export { createSqlMemberProfileStore, type SqlMemberProfileStore } from "./member-profiles";
export {
  createSqlUniversityStore,
  type SqlUniversityStore,
  type UniversityDecision,
} from "./universities";
export {
  createSqlOrgUnitReader,
  createSqlOrgUnitStore,
  orgUnitSnapshot,
  type SqlOrgUnitStore,
  type OrgUnitAudit,
  type OrgUnitFields,
} from "./org-units";
export {
  createSqlPeriodStore,
  periodSnapshot,
  type SqlPeriodStore,
  type PeriodFields,
  type PeriodStatusAudit,
} from "./periods";
export {
  albumSnapshot,
  createSqlGalleryReader,
  createSqlGalleryStore,
  type AlbumFields,
  type SqlGalleryReader,
  type SqlGalleryStore,
} from "./gallery";
export {
  createSqlEventReader,
  createSqlGatewayEventReader,
  createSqlEventStore,
  createSqlRegistrationStore,
  eventSnapshot,
  type EventFields,
  type CheckInAudit,
  type CheckInResult,
  type PaymentAudit,
  type PaymentCashAudit,
  type PaymentProof,
  type RegistrantRow,
  type SqlEventReader,
  type SqlEventStore,
  type SqlRegistrationStore,
} from "./events";
export {
  contentSnapshot,
  createSqlNewsReader,
  createSqlContentStore,
  type ContentFields,
  type SqlContentStore,
  type SqlNewsReader,
} from "./content";
export {
  createSqlFormStore,
  createSqlFormWebStore,
  formSnapshot,
  type OwnFormData,
  type SignedInAccount,
  type SqlFormStore,
  type SqlFormWebStore,
  type SavedResponse,
  type SubmitOutcome,
  type FormAudit,
  type FormFields,
  type FormSettings,
} from "./forms";
export {
  createSqlPersonalityStore,
  type SqlPersonalityStore,
  type PersonalityResult,
} from "./personality";
export {
  applicationSnapshot,
  createSqlApplicationStore,
  createSqlInterviewStore,
  createSqlRecruitmentStore,
  createSqlRecruitmentWebStore,
  recruitmentSnapshot,
  toApplication,
  type ApplicationAudit,
  type ApplyOutcome,
  type Decision,
  type InterviewBooking,
  type SqlApplicationStore,
  type SqlInterviewStore,
  type SqlRecruitmentStore,
  type SqlRecruitmentWebStore,
  type RecruitmentAudit,
  type RecruitmentFields,
} from "./recruitment";
export {
  createSqlAccountStore,
  createSqlRoleStore,
  createSqlUserStore,
  inviteId,
  type SqlAccountStore,
  type SqlRoleStore,
} from "./users";
export {
  createSqlObjectiveStore,
  createSqlProgramStore,
  createSqlLpjStore,
  createSqlPeriodReport,
  type SqlPeriodReport,
  lpjSnapshot,
  type LpjAudit,
  type SqlLpjStore,
  objectiveSnapshot,
  programSnapshot,
  type CheckinAudit,
  type ObjectiveAudit,
  type ObjectiveFields,
  type ProgramAudit,
  type RevisionAudit,
  type ProgramFields,
  type SqlObjectiveStore,
  type SqlProgramStore,
} from "./programs";
export {
  createSqlActionItemStore,
  createSqlMeetingStore,
  meetingSnapshot,
  type ActionItemAudit,
  type SqlActionItemStore,
  type MeetingAudit,
  type MeetingFields,
  type SqlMeetingStore,
} from "./meetings";
export {
  createSqlShortLinkStore,
  type ShortLinkAudit,
  type ShortLinkFields,
  type SqlShortLinkStore,
} from "./links";
export {
  createSqlZoomStore,
  zoomSnapshot,
  type SqlZoomStore,
  type ZoomAudit,
  type ZoomRequestFields,
} from "./zoom";
export { createSqlAiStore, type SqlAiStore } from "./ai";
export { createSqlAnalysisStore, type SqlAnalysisStore } from "./analyses";
export { createSqlSurveyStore, type SqlSurveyStore } from "./surveys";
export {
  createSqlConversationStore,
  type Conversation,
  type SqlConversationStore,
} from "./conversations";
export { createSqlTaskShareStore, type SqlTaskShareStore } from "./task-shares";
export { createSqlCalendarStore, type SqlCalendarStore } from "./calendar";
export { createSqlChapterRecordStore, type SqlChapterRecordStore } from "./chapter-records";

if ("window" in globalThis) {
  throw new Error("@website/db must never be bundled into browser code.");
}

export interface DatabaseRoleConfig {
  readonly role: DatabaseRole;
  readonly url: string;
  readonly connectionLimit?: number | undefined;
}

export function getDatabaseForRole(config: DatabaseRoleConfig): Database {
  return getDatabase({ url: config.url, connectionLimit: config.connectionLimit });
}
export {
  createSqlOpportunityApplicationStore,
  createSqlOpportunityApplicationWebStore,
  type OpportunityApplicationAudit,
  type SqlOpportunityApplicationStore,
  type SqlOpportunityApplicationWebStore,
} from "./opportunity-applications";
export {
  createSqlOpportunityReader,
  createSqlOpportunityStore,
  opportunitySnapshot,
  type OpportunityFields,
  type SqlOpportunityReader,
  type SqlOpportunityStore,
} from "./opportunities";
export {
  createSqlSponsorReader,
  createSqlSponsorStore,
  sponsorSnapshot,
  type DirectorySponsorFields,
  type SqlSponsorReader,
  type SqlSponsorStore,
} from "./sponsors";
export { createSqlPublicPageStore, type SqlPublicPageStore } from "./public-page";
export {
  createSqlInventoryReader,
  createSqlInventoryStore,
  itemSnapshot,
  toItem,
  writeLog,
  type ItemAudit,
  type SqlInventoryReader,
  type SqlInventoryStore,
} from "./inventory";
export {
  createSqlLoanStore,
  createSqlLoanWebStore,
  toLoan,
  type LoanAudit,
  type SqlLoanStore,
  type SqlLoanWebStore,
} from "./loans";
export {
  createSqlContributionWebStore,
  createSqlFlowStore,
  type FlowAudit,
  type Procurement,
  type SqlContributionWebStore,
  type SqlFlowStore,
} from "./inventory-flows";
export {
  channelSnapshot,
  createSqlDonationStore,
  createSqlDonationWebStore,
  type DonationChannelFields,
  type DonationRow,
  type SqlDonationStore,
  type SqlDonationWebStore,
} from "./donations";
export {
  createSqlCommitteeStore,
  type CommitteeAudit,
  type SqlCommitteeStore,
  type StoredCommittee,
  type StoredDecision,
} from "./event-committees";
export {
  createSqlSubmissionReader,
  type SqlSubmissionReader,
  type SubmissionRow,
} from "./submissions";
