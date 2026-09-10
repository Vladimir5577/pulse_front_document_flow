export type VoicemailStatus = 'new' | 'in_progress' | 'spam' | 'done';

export interface VoicemailMailbox {
  mailbox: string;
  name: string;
  total: number;
}

export interface VoicemailMailboxesResponse {
  items: VoicemailMailbox[];
}

export interface VoicemailUserRef {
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
  playCount: number;
  status: VoicemailStatus;
  statusBy: VoicemailUserRef | null;
  statusAt: string | null;
  adminComment: string | null;
  commentBy: VoicemailUserRef | null;
  commentAt: string | null;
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

export interface VoicemailPlay {
  user: VoicemailUserRef;
  playedAt: string;
}

export interface VoicemailPlaysResponse {
  items: VoicemailPlay[];
  total: number;
}

export interface VoicemailPatchPayload {
  status?: VoicemailStatus;
  adminComment?: string;
  updatedByName?: string;
}

export interface VoicemailRow extends VoicemailMessage {
  audioUrl: string;
}

export interface VoicemailState {
  items: VoicemailRow[];
  mailboxes: VoicemailMailbox[];
  total: number;
  pages: number;
  loading: boolean;
  error: string | null;
  saving: boolean;
  selectedId: number | null;
  selected: VoicemailRow | null;
  playedByUsers: VoicemailPlay[];
  playsMessageId: number | null;
  playsLoading: boolean;
  playsError: string | null;
}
