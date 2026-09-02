export type ContractApplicationStatus =
  | 'new'
  | 'in_review'
  | 'contract_sent'
  | 'signed'
  | 'rejected'
  | 'other';

export type ContractApplicationConsumerType = 'legal' | 'ip' | 'person';

export interface ContractApplicationFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  sizeLabel: string;
  url: string;
}

/** Краткий объект из GET /spa/api/contract-applications */
export interface ContractApplicationListItem {
  id: number;
  publicId: string;
  consumerType: ContractApplicationConsumerType | string;
  consumerTypeLabel: string;
  consumerName: string;
  organization: string | null;
  status: ContractApplicationStatus | string;
  statusLabel: string;
  createdAt: string;
}

/** Полный объект из GET /spa/api/contract-applications/{id} */
export interface ContractApplicationDetail extends ContractApplicationListItem {
  primaryPhone: string | null;
  primaryEmail: string | null;
  adminComment: string | null;
  updatedAt: string;
  consumer: Record<string, unknown> | null;
  requisites: Record<string, unknown> | null;
  signer: Record<string, unknown> | null;
  waste: Record<string, unknown> | null;
  site: Record<string, unknown> | null;
  containers: Record<string, unknown> | null;
  extra: Record<string, unknown> | null;
  files: ContractApplicationFile[];
}

export interface ContractApplicationPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ContractApplicationListApiResponse {
  items: ContractApplicationListItem[];
  pagination: ContractApplicationPagination;
}

export interface ContractApplicationDetailApiResponse {
  data: ContractApplicationDetail;
}

export interface ContractApplicationFilters {
  search: string;
  status: string;
  consumerType: string;
  dateFrom: string;
  dateTo: string;
}

export interface ContractApplicationUpdatePayload {
  status?: string;
  adminComment?: string | null;
}

export interface ContractApplicationsState {
  items: ContractApplicationListItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: ContractApplicationFilters;
  loading: boolean;
  error: string | null;
  selectedApplicationId: number | null;
  detail: ContractApplicationDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  updateLoading: boolean;
  updateError: string | null;
}
