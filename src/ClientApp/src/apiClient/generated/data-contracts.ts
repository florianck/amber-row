/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export type InvitationStatus = "open" | "accepted" | "withdrawn" | "expired";

export interface AccountDeletion {
  username: string;
}

export interface Cabinet {
  /** @format uuid */
  id: string;
  name: string;
}

export interface CabinetRename {
  name: string;
}

export interface CreatedInvitation {
  /** @format uuid */
  id: string;
  token: string;
  /** @format date-time */
  expiresAt: string;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface ErrorReportingSettings {
  dsn: null | string;
  environment: string;
  release: string;
}

export interface Invitation {
  /** @format uuid */
  id: string;
  status: InvitationStatus;
  /** @format date-time */
  expiresAt: string;
  accepter: null | string;
}

export interface NewCabinet {
  name: string;
}

export interface NewRecoveryCode {
  recoveryCode: string;
}

export interface Owner {
  /** @format uuid */
  id: string;
  username: string;
}

export interface OwnerRegistration {
  username: string;
  password: string;
  bootstrapCode?: null | string;
  invitationToken?: null | string;
}

export interface PasswordReset {
  username: string;
  recoveryCode: string;
  newPassword: string;
}

export interface ProblemDetails {
  type?: null | string;
  title?: null | string;
  /**
   * @format int32
   * @pattern ^-?(?:0|[1-9]\d*)$
   */
  status?: null | number | string;
  detail?: null | string;
  instance?: null | string;
}

export interface ReceivedInvitation {
  /** @format uuid */
  id: string;
  sender: null | string;
}

export interface Registration {
  owner: Owner;
  recoveryCode: string;
}

export interface StatusReport {
  version: string;
  schema: string;
}
