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

export interface Credentials {
  username: string;
  password: string;
}

export interface ErrorReportingSettings {
  dsn: null | string;
  environment: string;
  release: string;
}

export interface FirstOwnerRegistration {
  username: string;
  password: string;
  bootstrapCode: string;
}

export interface NewRecoveryCode {
  recoveryCode: string;
}

export interface Owner {
  /** @format uuid */
  id: string;
  username: string;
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

export interface Registration {
  owner: Owner;
  recoveryCode: string;
}

export interface StatusReport {
  version: string;
  schema: string;
}
