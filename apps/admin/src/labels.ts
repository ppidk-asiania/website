import type { AuditAction, RevertRejection } from "@website/audit";
import type { NewsCategory } from "@website/domain/content";
import type { EventType } from "@website/domain/events";
import type {
  FormProfileField,
  FormStatus,
  FormUsage,
  RespondentMode,
  QuestionType,
} from "@website/domain/forms";
import type { ApplicationStatus } from "@website/domain/recruitment";
import type { DispositionStatus, IncomingStatus, LetterStatus } from "@website/domain/documents";
import type { MessageStatus } from "@website/domain/messaging";
import type { FinanceCategory, FinanceStatus } from "@website/domain/finance";
import type { ChapterRegion, ChapterRisk, OrgUnitType } from "@website/domain/organizations";
import type { AccountStatus } from "@website/permissions";
import type { HealthStatus, LpjDesk, LpjStatus, ProgramStatus } from "@website/domain/programs";

export type Label = { readonly id: string; readonly en: string };
export type Language = keyof Label;

export const USER_STATUS_LABELS = {
  active: { id: "Aktif", en: "Active" },
  inactive: { id: "Nonaktif", en: "Inactive" },
} as const satisfies Record<AccountStatus, Label>;

export const AUDIT_ACTION_LABELS = {
  CREATE: { id: "Dibuat", en: "Created" },
  UPDATE: { id: "Diubah", en: "Updated" },
  DELETE: { id: "Dihapus", en: "Deleted" },
  PUBLISH: { id: "Diterbitkan", en: "Published" },
  UNPUBLISH: { id: "Batal terbit", en: "Unpublished" },
  SEND: { id: "Dikirim", en: "Sent" },
  UPLOAD: { id: "Diunggah", en: "Uploaded" },
  REVERT: { id: "Dikembalikan", en: "Reverted" },
} as const satisfies Record<AuditAction, Label>;

export const REVERT_REJECTION_LABELS = {
  window_expired: { id: "Batas waktu pengembalian sudah lewat", en: "Revert window expired" },
  already_reverted: { id: "Sudah dikembalikan", en: "Already reverted" },
  is_revert: { id: "Pengembalian tidak dapat dikembalikan", en: "A revert cannot be reverted" },
  version_conflict: {
    id: "Data sudah berubah setelah entri ini",
    en: "The record changed after this entry",
  },
  not_revertible: {
    id: "Perubahan ini tidak dapat dikembalikan (e-mail terkirim, unggahan, atau peran)",
    en: "This change cannot be reverted (e-mail sent, upload or role change)",
  },
} as const satisfies Record<RevertRejection, Label>;

export const MESSAGE_STATUS_LABELS = {
  queued: { id: "Dalam antrean", en: "Queued" },
  sent: { id: "Terkirim", en: "Sent" },
  failed: { id: "Gagal", en: "Failed" },
  skipped: { id: "Dilewati (tanpa alamat)", en: "Skipped (no address)" },
  logged: { id: "Hanya dicatat (mode log)", en: "Logged only (log mode)" },
  blocked: { id: "Diblokir (bukan penerima uji)", en: "Blocked (not a test recipient)" },
} as const satisfies Record<MessageStatus, Label>;

export const NEWS_CATEGORY_LABELS = {
  general: { id: "Umum", en: "General" },
  academic: { id: "Akademik", en: "Academic" },
  community: { id: "Komunitas", en: "Community" },
  announcement: { id: "Pengumuman", en: "Announcement" },
  international: { id: "Internasional", en: "International" },
  career: { id: "Karier", en: "Career" },
} as const satisfies Record<NewsCategory, Label>;

export const EVENT_TYPE_LABELS = {
  general: { id: "Umum", en: "General" },
  seminar: { id: "Seminar", en: "Seminar" },
  webinar: { id: "Webinar", en: "Webinar" },
  discussion: { id: "Diskusi", en: "Discussion" },
  workshop: { id: "Lokakarya", en: "Workshop" },
  launch: { id: "Peluncuran", en: "Launch" },
  event: { id: "Acara", en: "Event" },
  festival: { id: "Festival", en: "Festival" },
  conference: { id: "Konferensi", en: "Conference" },
  exhibition: { id: "Pameran", en: "Exhibition" },
  meeting: { id: "Rapat", en: "Meeting" },
} as const satisfies Record<EventType, Label>;

export const ORG_UNIT_TYPE_LABELS = {
  sekretaris_jenderal: { id: "Sekretaris Jenderal", en: "Secretary General" },
  wakil_sekretaris_jenderal: { id: "Wakil Sekretaris Jenderal", en: "Deputy Secretary General" },
  sekretaris_eksekutif: { id: "Sekretaris Eksekutif", en: "Executive Secretary" },
  wakil_sekretaris_eksekutif: {
    id: "Wakil Sekretaris Eksekutif",
    en: "Deputy Executive Secretary",
  },
  bendahara: { id: "Bendahara Eksekutif", en: "Executive Treasurer" },
  wakil_bendahara: { id: "Wakil Bendahara Eksekutif", en: "Deputy Executive Treasurer" },
  direktorat: { id: "Direktorat", en: "Directorate" },
  biro: { id: "Biro", en: "Bureau" },
  bidang: { id: "Bidang", en: "Field" },
  divisi: { id: "Divisi", en: "Division" },
  staf: { id: "Staf", en: "Staff" },
} as const satisfies Record<OrgUnitType, Label>;

export const CHAPTER_RISK_LABELS = {
  none: { id: "Tidak ada risiko", en: "No risk" },
  needs_checking: { id: "Perlu dicek", en: "Needs checking" },
  at_risk: { id: "Berisiko kekosongan", en: "At risk of a vacuum" },
} as const satisfies Record<ChapterRisk, Label>;

export const CHAPTER_REGION_LABELS = {
  oceania: { id: "Oseania", en: "Oceania" },
  southeastAsia: { id: "Asia Tenggara", en: "South East Asia" },
  eastAsia: { id: "Asia Timur", en: "East Asia" },
  southAsia: { id: "Asia Selatan", en: "South Asia" },
  middleAsia: { id: "Asia Tengah", en: "Central Asia" },
  others: { id: "Lainnya", en: "Others" },
} as const satisfies Record<ChapterRegion, Label>;

export const FORM_USAGE_LABELS = {
  public: { id: "Formulir publik", en: "Public form" },
  recruitment: { id: "Formulir Oprec", en: "Recruitment form" },
} as const satisfies Record<FormUsage, Label>;

export const RESPONDENT_MODE_LABELS = {
  guest: { id: "Tamu (nama + e-mail)", en: "Guest (name + e-mail)" },
  anonymous: { id: "Anonim (identitas tidak disimpan)", en: "Anonymous (identity not stored)" },
  account: { id: "Akun yang masuk", en: "Signed-in account" },
  officers: { id: "Pengurus dengan jabatan aktif", en: "Officers with an active seat" },
} as const satisfies Record<RespondentMode, Label>;

export const PROFILE_FIELD_LABELS = {
  seat: { id: "Jabatan", en: "Seat" },
  whatsapp: { id: "WhatsApp", en: "WhatsApp" },
  chapter: { id: "Chapter", en: "Chapter" },
  campus: { id: "Kampus", en: "Campus" },
  birthPlace: { id: "Tempat lahir", en: "Place of birth" },
  birthDate: { id: "Tanggal lahir", en: "Date of birth" },
} as const satisfies Record<FormProfileField, Label>;

export const FORM_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  published: { id: "Dipublikasikan", en: "Published" },
  closed: { id: "Ditutup", en: "Closed" },
} as const satisfies Record<FormStatus, Label>;

export const QUESTION_TYPE_LABELS = {
  short_text: { id: "Jawaban singkat", en: "Short answer" },
  long_text: { id: "Paragraf", en: "Paragraph" },
  email: { id: "E-mail", en: "E-mail" },
  number: { id: "Angka", en: "Number" },
  date: { id: "Tanggal", en: "Date" },
  single_choice: { id: "Pilihan ganda", en: "Multiple choice (one)" },
  multi_choice: { id: "Kotak centang", en: "Checkboxes (several)" },
  file: { id: "Unggah berkas", en: "File upload" },
  consent: { id: "Persetujuan", en: "Consent" },
  section: { id: "Judul bagian (tanpa jawaban)", en: "Section heading (no answer)" },
  rating: { id: "Penilaian bintang (1-5)", en: "Star rating (1-5)" },
  scale: { id: "Skala linier (1-10)", en: "Linear scale (1-10)" },
  time: { id: "Waktu", en: "Time" },
  phone: { id: "Telepon", en: "Phone" },
  link: { id: "Tautan (https)", en: "Link (https)" },
  dropdown: { id: "Daftar pilihan (satu)", en: "Dropdown list (one)" },
} as const satisfies Record<QuestionType, Label>;

export const APPLICATION_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  submitted: { id: "Terkirim", en: "Submitted" },
  revision: { id: "Perlu revisi", en: "Revision requested" },
  admin_rejected: { id: "Gugur administrasi", en: "Failed document check" },
  interview: { id: "Wawancara", en: "Interview" },
  offered: { id: "Ditawari", en: "Offered" },
  accepted: { id: "Menerima tawaran", en: "Accepted" },
  declined: { id: "Menolak tawaran", en: "Declined" },
  approved: { id: "Penempatan disetujui", en: "Placement approved" },
  pakta_review: { id: "Pakta diperiksa", en: "Pact in review" },
  confirmed: { id: "Dikukuhkan", en: "Confirmed" },
  rejected: { id: "Tidak lolos", en: "Rejected" },
  withdrawn: { id: "Mengundurkan diri", en: "Withdrawn" },
} as const satisfies Record<ApplicationStatus, Label>;

export const LETTER_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  review: { id: "Direview", en: "In review" },
  corrected: { id: "Terkoreksi", en: "Corrected (to sign)" },
  approved: { id: "Disetujui", en: "Approved (to issue)" },
  awaiting_file: { id: "Menunggu berkas", en: "Waiting for the file" },
  issued: { id: "Terbit", en: "Issued" },
  cancelled: { id: "Dibatalkan", en: "Cancelled" },
} as const satisfies Record<LetterStatus, Label>;

export const INCOMING_STATUS_LABELS = {
  new: { id: "Baru", en: "New" },
  disposed: { id: "Didisposisi", en: "Disposed" },
  done: { id: "Selesai", en: "Done" },
  archived: { id: "Arsip", en: "Archived" },
} as const satisfies Record<IncomingStatus, Label>;

export const DISPOSITION_STATUS_LABELS = {
  waiting: { id: "Menunggu", en: "Waiting" },
  in_progress: { id: "Diproses", en: "In progress (forwarded)" },
  done: { id: "Selesai", en: "Done" },
} as const satisfies Record<DispositionStatus, Label>;

export const PROGRAM_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  proposed: { id: "Usulan", en: "Proposed" },
  approved: { id: "Disetujui", en: "Approved" },
  running: { id: "Berjalan", en: "Running" },
  finished: { id: "Selesai", en: "Finished" },
  cancelled: { id: "Dibatalkan", en: "Cancelled" },
} as const satisfies Record<ProgramStatus, Label>;

export const HEALTH_STATUS_LABELS = {
  on_track: { id: "Sesuai rencana", en: "On track" },
  at_risk: { id: "Berisiko", en: "At risk" },
  off_track: { id: "Melenceng", en: "Off track" },
} as const satisfies Record<HealthStatus, Label>;

export const LPJ_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  submitted: { id: "Diajukan", en: "Submitted" },
  returned: { id: "Dikembalikan", en: "Returned" },
  approved: { id: "Disetujui", en: "Approved" },
} as const satisfies Record<LpjStatus, Label>;

export const LPJ_DESK_LABELS = {
  secretariat: { id: "Sekretariat", en: "Secretariat review" },
  treasurer: { id: "Bendahara", en: "Treasurer review" },
  approval: { id: "Persetujuan", en: "Approval" },
} as const satisfies Record<LpjDesk, Label>;
export const FINANCE_STATUS_LABELS = {
  draft: { id: "Draf", en: "Draft" },
  submitted: { id: "Diajukan", en: "Submitted (treasurer)" },
  reviewed: { id: "Direview bendahara", en: "Reviewed (to authorise)" },
  authorized: { id: "Disetujui", en: "Authorised (to pay)" },
  paid: { id: "Dicairkan", en: "Paid" },
  done: { id: "Selesai", en: "Done" },
  revision: { id: "Perlu revisi", en: "Returned for changes" },
  rejected: { id: "Ditolak", en: "Rejected" },
} as const satisfies Record<FinanceStatus, Label>;

export const FINANCE_CATEGORY_LABELS = {
  receipt: { id: "Penerimaan Dana", en: "Receipt of funds" },
  disbursement: { id: "Pencairan Dana", en: "Disbursement" },
  reimbursement: { id: "Reimburse", en: "Reimbursement" },
  budget: { id: "Pengajuan Anggaran", en: "Budget request (plan, no money moves)" },
} as const satisfies Record<FinanceCategory, Label>;

export function label<K extends string>(
  map: Readonly<Record<K, Label>>,
  key: K,
  language: Language = "en",
): string {
  return map[key][language];
}
