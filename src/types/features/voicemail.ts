export interface VoicemailMailbox {
  mailbox: string;
  name: string;
  newCount: number;
  oldCount: number;
}

export interface VoicemailMailboxesResponse {
  totalNew: number;
  items: VoicemailMailbox[];
}

export interface VoicemailMessage {
  id: string;
  mailbox: string;
  folder: string;
  callerNumber: string;
  callerName: string;
  receivedEpoch: number;
  receivedAt: string;
  durationSec: number;
  audio: null;
  audioUrl: string;
  audioError?: string;
}

export interface VoicemailMessagesResponse {
  mailbox: string;
  count: number;
  truncated: boolean;
  items: VoicemailMessage[];
}

export interface VoicemailRow extends VoicemailMessage {
  mailboxName: string;
}
