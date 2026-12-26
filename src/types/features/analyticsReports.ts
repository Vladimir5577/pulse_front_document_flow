/** Тип аналитики для фильтров дашбордов. */
export const AnalyticsReportType = {
  Summary: 'summary',
  Hr: 'hr',
  Finance: 'finance',
  CitizenAppeals: 'citizen-appeals',
  Tko: 'tko',
  Transport: 'mechanics',
  ClientsDepartment: 'clients-department',
} as const;

export type AnalyticsReportTypeValue = (typeof AnalyticsReportType)[keyof typeof AnalyticsReportType];

export type AnalyticsReportStatus = 'draft' | 'confirmed';

export interface AnalyticsReportBoardInfo {
  id: number;
  name: string;
  periodType: string;
  periodTypeLabel: string;
}

export interface AnalyticsReportPeriod {
  id: number;
  humanLabel: string;
  displayLabel: string;
  startDate: string;
  endDate: string;
}

export interface AnalyticsReportAvailablePeriod extends AnalyticsReportPeriod {
  isTaken: boolean;
}

export interface AnalyticsReportUserInfo {
  id: number;
  fullName: string;
}

export interface AnalyticsReportListItem {
  id: number;
  board: AnalyticsReportBoardInfo | null;
  period: AnalyticsReportPeriod | null;
  versionNumber: number | null;
  status: AnalyticsReportStatus;
  createdBy: AnalyticsReportUserInfo | null;
  approvedBy: AnalyticsReportUserInfo | null;
  approvedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  canEdit: boolean;
  canConfirm: boolean;
  canDelete: boolean;
}

export interface AnalyticsReportListPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface AnalyticsReportFilterOption {
  id: number;
  name: string;
}

export interface AnalyticsReportListFilterOptions {
  boards: AnalyticsReportFilterOption[];
}

export interface AnalyticsReportListFilters {
  boardId: number | null;
  status: AnalyticsReportStatus | '';
}

export interface AnalyticsReportsListApiResponse {
  items: AnalyticsReportListItem[];
  pagination: AnalyticsReportListPagination;
  filters: AnalyticsReportListFilterOptions;
}

export interface AnalyticsAvailableBoardItem {
  id: number;
  boardId: number;
  boardName: string;
  versionNumber: number;
  periodType: string;
  periodTypeLabel: string;
}

export interface AnalyticsAvailableBoardsApiResponse {
  items: AnalyticsAvailableBoardItem[];
}

export interface AnalyticsReportMetricItem {
  versionMetricId: number;
  metricId: number;
  name: string;
  type: string;
  unit: string;
  isRequired: boolean;
  depth: number;
}

export interface AnalyticsMetricNoteNode {
  key: string;
  value: string;
  children: AnalyticsMetricNoteNode[];
}

export interface AnalyticsReportTemplateApiResponse {
  board: AnalyticsReportBoardInfo;
  boardVersion: {
    id: number;
    versionNumber: number;
  };
  currentPeriod: AnalyticsReportPeriod | null;
  currentPeriodLabel: string;
  metrics: AnalyticsReportMetricItem[];
}

export interface AnalyticsReportDetailApiResponse {
  id: number;
  board: AnalyticsReportBoardInfo | null;
  boardVersion: {
    id: number;
    versionNumber: number;
  } | null;
  period: AnalyticsReportPeriod | null;
  status: AnalyticsReportStatus;
  createdBy: AnalyticsReportUserInfo | null;
  approvedBy: AnalyticsReportUserInfo | null;
  approvedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  canEdit: boolean;
  canConfirm: boolean;
  canDelete: boolean;
  canChangePeriod: boolean;
  metrics: AnalyticsReportMetricItem[];
  values: Record<string, string>;
  notes: Record<string, AnalyticsMetricNoteNode[]>;
  availablePeriods: AnalyticsReportAvailablePeriod[];
}

export interface AnalyticsReportCreateApiResponse {
  id: number;
  report: AnalyticsReportListItem;
}

export interface AnalyticsReportUpdateApiResponse {
  report: AnalyticsReportListItem;
}

export interface AnalyticsReportChangePeriodApiResponse {
  period: AnalyticsReportPeriod;
  availablePeriods: AnalyticsReportAvailablePeriod[];
}

export interface AnalyticsReportConfirmApiResponse {
  report: AnalyticsReportListItem;
}

export interface AnalyticsReportDeleteApiResponse {
  deleted: boolean;
}

export interface AnalyticsReportsState {
  items: AnalyticsReportListItem[];
  pagination: AnalyticsReportListPagination;
  filterOptions: AnalyticsReportListFilterOptions;
  filters: AnalyticsReportListFilters;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  availableBoards: AnalyticsAvailableBoardItem[];
  availableBoardsLoading: boolean;
  availableBoardsError: string | null;
  actionBusyIds: Record<number, boolean>;
}

export interface BulkReportExistingReport {
  id: number;
  status: AnalyticsReportStatus;
  statusLabel: string;
  values: Record<string, number>;
}

export interface BulkReportGeneratedItem {
  id: number;
  status: AnalyticsReportStatus;
  overwritten: boolean;
  periodLabel: string;
}

export type BulkReportGenerateResponse = {
  createdCount: number;
  overwrittenCount: number;
  reports: BulkReportGeneratedItem[];
};

export interface AccountReportPreviewAccount {
  code: string;
  name: string;
  hasChildren: boolean;
}

export interface AccountReportPreviewRow {
  metricKey: string;
  label: string;
  byAccount: Record<string, number>;
  total: number;
}

export interface AccountReportPreviewBranch {
  slug: string;
  label: string;
}

export interface AccountReportPreviewSection {
  rows: AccountReportPreviewRow[];
  accountTotals: Record<string, number>;
  grandTotal: number;
}

export interface BuhReportPreviewWeek {
  period: {
    startDate: string;
    endDate: string;
    humanLabel: string;
    displayLabel: string;
  };
  snapshotDate: string;
  debit: AccountReportPreviewSection;
  credit: AccountReportPreviewSection;
  salary: AccountReportPreviewSection;
  taxes: AccountReportPreviewSection;
  inflow: AccountReportPreviewSection;
  outflow: AccountReportPreviewSection;
  warnings: string[];
  existingReport: BulkReportExistingReport | null;
}

export interface BuhReportPreviewResponse {
  dateFrom: string;
  dateTo: string;
  debitAccounts: AccountReportPreviewAccount[];
  creditAccounts: AccountReportPreviewAccount[];
  salaryAccounts: AccountReportPreviewAccount[];
  taxesAccounts: AccountReportPreviewAccount[];
  cashflowAccounts: AccountReportPreviewAccount[];
  branches: AccountReportPreviewBranch[];
  weeks: BuhReportPreviewWeek[];
  warnings: string[];
}

export interface MechanicsReportPreviewWeek {
  period: {
    startDate: string;
    endDate: string;
    humanLabel: string;
    displayLabel: string;
  };
  fuel: AccountReportPreviewSection;
  lubricants: AccountReportPreviewSection;
  warnings: string[];
  existingReport: BulkReportExistingReport | null;
}

export interface MechanicsReportPreviewResponse {
  dateFrom: string;
  dateTo: string;
  fuelAccounts: AccountReportPreviewAccount[];
  lubricantsAccounts: AccountReportPreviewAccount[];
  branches: AccountReportPreviewBranch[];
  weeks: MechanicsReportPreviewWeek[];
  warnings: string[];
}

export interface ClientsDepartmentReportPreviewBranch {
  metricKey: string;
  label: string;
}

export interface ClientsDepartmentReportPreviewWeek {
  period: {
    startDate: string;
    endDate: string;
    humanLabel: string;
    displayLabel: string;
  };
  total: number;
  byBranch: Record<string, number>;
  existingReport: BulkReportExistingReport | null;
}

export interface ClientsDepartmentReportPreviewResponse {
  dateFrom: string;
  dateTo: string;
  branches: ClientsDepartmentReportPreviewBranch[];
  weeks: ClientsDepartmentReportPreviewWeek[];
  warnings: string[];
}

export type CitizenAppealsReportSectionKey =
  | 'publicRequests'
  | 'voicemail'
  | 'voicemailUnprocessed'
  | 'calls'
  | 'callsUnanswered';

export interface CitizenAppealsReportPreviewBranch {
  slug: string;
  label: string;
  publicRequestNote: string | null;
  voicemailNote: string;
}

export interface CitizenAppealsReportPreviewCallBranch {
  slug: string;
  label: string;
  note: string;
}

export interface CitizenAppealsReportBreakdownItem {
  label: string;
  count: number;
}

export interface CitizenAppealsReportPreviewSection {
  total: number;
  byBranch: Record<string, number>;
  breakdown: Record<string, CitizenAppealsReportBreakdownItem[]>;
}

export interface CitizenAppealsReportPreviewWeek {
  period: {
    startDate: string;
    endDate: string;
    humanLabel: string;
    displayLabel: string;
  };
  publicRequests: CitizenAppealsReportPreviewSection | null;
  voicemail: CitizenAppealsReportPreviewSection | null;
  voicemailUnprocessed: CitizenAppealsReportPreviewSection | null;
  calls: CitizenAppealsReportPreviewSection | null;
  callsUnanswered: CitizenAppealsReportPreviewSection | null;
  existingReport: BulkReportExistingReport | null;
}

export interface CitizenAppealsReportPreviewResponse {
  dateFrom: string;
  dateTo: string;
  sections: CitizenAppealsReportSectionKey[];
  branches: CitizenAppealsReportPreviewBranch[];
  callBranches: CitizenAppealsReportPreviewCallBranch[];
  weeks: CitizenAppealsReportPreviewWeek[];
  warnings: string[];
}

export interface HrReportPreviewBranch {
  slug: string;
  label: string;
}

export interface HrReportPreviewSection {
  total: number;
  byBranch: Record<string, number>;
}

export interface HrReportPreviewWeek {
  period: {
    startDate: string;
    endDate: string;
    humanLabel: string;
    displayLabel: string;
  };
  staffActual: HrReportPreviewSection;
  hired: HrReportPreviewSection;
  fired: HrReportPreviewSection;
  existingReport: BulkReportExistingReport | null;
}

export interface HrReportPreviewResponse {
  dateFrom: string;
  dateTo: string;
  branches: HrReportPreviewBranch[];
  weeks: HrReportPreviewWeek[];
  warnings: string[];
}
