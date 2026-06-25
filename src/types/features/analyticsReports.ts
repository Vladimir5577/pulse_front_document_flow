/** Тип аналитики для `GET /spa/api/analytics/<type>/reports/list`. */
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

/** Ответ `GET /spa/api/analytics/<type>/reports/list`. */
export interface AnalyticsReportsListApiResponse {
  items: AnalyticsReportsListItem[];
  page: number;
  perPage: number;
  total: number;
}

export interface AnalyticsReportsListItem {
  id: number;
  boardId: number;
  boardVersionId: number;
  organization: {
    id: number;
    name: string;
  };
  period: {
    startDate: string;
    endDate: string;
  };
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsReportsState {
  reportType: AnalyticsReportTypeValue;
  reportsList: AnalyticsReportsListApiResponse | null;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
}
