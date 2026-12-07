export interface InvitationSearch {
  invitation?: string;
}

export function invitationSearch(search: Record<string, unknown>): InvitationSearch {
  return typeof search["invitation"] === "string" && search["invitation"] !== ""
    ? { invitation: search["invitation"] }
    : {};
}
