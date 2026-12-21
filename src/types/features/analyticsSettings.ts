export interface AnalyticsOption {
  value: string;
  label: string;
}

export interface AnalyticsRoleOption {
  id: number;
  name: string;
  label: string;
}

export type AnalyticsVersionAction = {
  type: 'clone' | 'publish' | 'delete';
  versionId?: number;
} | null;

export interface AnalyticsAdminMetricItem {
  id: number;
  businessKey: string;
  name: string;
  category: string | null;
  categoryLabel: string | null;
  type: string;
  typeLabel: string;
  unit: string;
  aggregationType: string;
  aggregationTypeLabel: string;
  inputType: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AnalyticsAdminMetricPayload {
  businessKey: string;
  name: string;
  type: string;
  unit: string;
  aggregationType: string;
  inputType: string | null;
  category: string;
  isActive: boolean;
}

export interface AnalyticsAdminMetricsFilters {
  search: string;
  category: string;
  type: string;
  isActive: string;
}

export type AnalyticsAdminMetricsSortColumn = 'businessKey';
export type AnalyticsAdminMetricsSortOrder = 'asc' | 'desc';

export interface AnalyticsAdminMetricsSort {
  column: AnalyticsAdminMetricsSortColumn;
  order: AnalyticsAdminMetricsSortOrder;
}

export interface AnalyticsAdminMetricsMeta {
  categories: AnalyticsOption[];
  types: AnalyticsOption[];
  distinctTypes: string[];
  aggregationTypes: AnalyticsOption[];
  inputTypes: AnalyticsOption[];
}

export interface AnalyticsAdminMetricsPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface AnalyticsAdminMetricsListResponse {
  items: AnalyticsAdminMetricItem[];
  pagination: AnalyticsAdminMetricsPagination;
  meta: AnalyticsAdminMetricsMeta;
}

export interface AnalyticsAdminBoardVersionItem {
  id: number;
  versionNumber: number;
  isActive: boolean;
  metricsCount: number;
  reportsCount: number;
  canDelete: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AnalyticsAdminBoardItem {
  id: number;
  name: string;
  description: string | null;
  category: string;
  categoryLabel: string;
  periodType: string;
  periodTypeLabel: string;
  belongsToRole: AnalyticsRoleOption | null;
  activeVersionId: number | null;
  canChangeCategory: boolean;
  canChangePeriodType: boolean;
  versions: AnalyticsAdminBoardVersionItem[];
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AnalyticsAdminBoardPayload {
  name: string;
  description: string | null;
  category: string;
  periodType: string;
  belongsToRoleId: number | null;
}

export interface AnalyticsAdminBoardsMeta {
  categories: AnalyticsOption[];
  periodTypes: AnalyticsOption[];
  roles: AnalyticsRoleOption[];
}

export interface AnalyticsAdminBoardsListResponse {
  items: AnalyticsAdminBoardItem[];
  meta: AnalyticsAdminBoardsMeta;
}

export interface AnalyticsAdminBoardDetailResponse {
  item: AnalyticsAdminBoardItem;
  meta: AnalyticsAdminBoardsMeta;
}

export interface AnalyticsAdminVersionSelectedMetric {
  versionMetricId: number;
  metricId: number;
  businessKey: string;
  name: string;
  unit: string;
  type: string;
  category: string | null;
  categoryLabel: string | null;
  isActive: boolean;
  position: number;
  isRequired: boolean;
  parentMetricId: number | null;
  depth: number;
  hasReportValues: boolean;
}

export interface AnalyticsAdminVersionAvailableMetric {
  metricId: number;
  businessKey: string;
  name: string;
  unit: string;
  type: string;
  category: string | null;
  categoryLabel: string | null;
  isActive: boolean;
}

export interface AnalyticsAdminVersionEditorResponse {
  board: {
    id: number;
    name: string;
    category: string;
    categoryLabel: string;
    periodType: string;
    periodTypeLabel: string;
  };
  version: {
    id: number;
    versionNumber: number;
    isActive: boolean;
    createdAt: string | null;
    updatedAt: string | null;
  };
  selectedMetrics: AnalyticsAdminVersionSelectedMetric[];
  availableMetrics: AnalyticsAdminVersionAvailableMetric[];
}

export interface AnalyticsAdminVersionMetricWriteItem {
  metricId: number;
  position: number;
  isRequired: boolean;
  parentMetricId: number | null;
}
