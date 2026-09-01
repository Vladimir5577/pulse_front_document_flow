export type VoicemailStatus = 'new' | 'in_progress' | 'spam' | 'done';

export interface VoicemailMailbox {
  mailbox: string;
  name: string;
  total: number;
}

export interface VoicemailMailboxesResponse {
  items: VoicemailMailbox[];
}

export interface VoicemailUpdatedBy {
  id: number;
  name: string;
}

export interface VoicemailMessage {
  id: number;
  recordId: string;
  mailbox: string;
  mailboxName: string;
  callerNumber: string;
  callerName: string;
  receivedAt: string;
  durationSec: number;
  hasAudio: boolean;
  audioError?: string;
  status: VoicemailStatus;
  adminComment: string | null;
  updatedBy: VoicemailUpdatedBy | null;
  updatedAt: string | null;
}

export interface VoicemailPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface VoicemailMessagesResponse {
  items: VoicemailMessage[];
  pagination: VoicemailPagination;
}

export interface VoicemailMessageFilters {
  status?: string;
  mailbox?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface VoicemailPatchPayload {
  status?: VoicemailStatus;
  adminComment?: string;
  updatedByName?: string;
}

export interface VoicemailRow extends VoicemailMessage {
  audioUrl: string;
}
