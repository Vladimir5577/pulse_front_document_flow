/** Тип аналитики для `GET /spa/api/analytics/<type>/reports/list` и фильтров дашбордов. */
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

export interface AnalyticsReportOrganizationInfo {
  id: number;
  name: string;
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
  organization: AnalyticsReportOrganizationInfo | null;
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
  organizations: AnalyticsReportFilterOption[];
}

export interface AnalyticsReportListFilters {
  boardId: number | null;
  organizationId: number | null;
  status: AnalyticsReportStatus | '';
}

export interface AnalyticsReportsListApiResponse {
  hasOrganization: boolean;
  items: AnalyticsReportListItem[];
  pagination: AnalyticsReportListPagination;
  filters: AnalyticsReportListFilterOptions;
}

export interface AnalyticsAvailableBoardItem {
  id: number;
  boardId: number;
  boardName: string;
  organizationId: number;
  organizationName: string;
  isRequired: boolean;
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
  ownerOrganization: AnalyticsReportOrganizationInfo;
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
  organization: AnalyticsReportOrganizationInfo | null;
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
  recalculated: boolean;
}

export interface AnalyticsReportChangePeriodApiResponse {
  period: AnalyticsReportPeriod;
  availablePeriods: AnalyticsReportAvailablePeriod[];
  recalculated: boolean;
}

export interface AnalyticsReportConfirmApiResponse {
  report: AnalyticsReportListItem;
}

export interface AnalyticsReportDeleteApiResponse {
  deleted: boolean;
  recalculated: boolean;
}

export interface AnalyticsReportsState {
  hasOrganization: boolean;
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
