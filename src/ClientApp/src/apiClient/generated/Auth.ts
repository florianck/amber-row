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

import type {
  AcceptedInvitation,
  AccountDeletion,
  CreatedInvitation,
  Credentials,
  Invitation,
  InvitationAcceptance,
  InvitationLookup,
  InvitationPresentation,
  NewRecoveryCode,
  Owner,
  OwnerRegistration,
  PasswordReset,
  ProblemDetails,
  ReceivedInvitation,
  Registration,
} from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Auth<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Auth
   * @name Register
   * @request POST:/api/auth/register
   */
  register = (data: OwnerRegistration, params: RequestParams = {}) =>
    this.http.request<Registration, ProblemDetails>({
      path: `/api/auth/register`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name SignIn
   * @request POST:/api/auth/sign-in
   */
  signIn = (data: Credentials, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/auth/sign-in`,
      method: "POST",
      body: data,
      type: "application/json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name ResetPassword
   * @request POST:/api/auth/password-reset
   */
  resetPassword = (data: PasswordReset, params: RequestParams = {}) =>
    this.http.request<NewRecoveryCode, ProblemDetails>({
      path: `/api/auth/password-reset`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name SignOut
   * @request POST:/api/auth/sign-out
   */
  signOut = (params: RequestParams = {}) =>
    this.http.request<void, any>({
      path: `/api/auth/sign-out`,
      method: "POST",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name GetMe
   * @request GET:/api/auth/me
   */
  getMe = (params: RequestParams = {}) =>
    this.http.request<Owner, ProblemDetails>({
      path: `/api/auth/me`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name DeleteAccount
   * @request POST:/api/auth/account-deletion
   */
  deleteAccount = (data: AccountDeletion, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/auth/account-deletion`,
      method: "POST",
      body: data,
      type: "application/json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name LookUpInvitation
   * @request POST:/api/auth/invitations/lookup
   */
  lookUpInvitation = (
    data: InvitationPresentation,
    params: RequestParams = {},
  ) =>
    this.http.request<InvitationLookup, ProblemDetails>({
      path: `/api/auth/invitations/lookup`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name CreateInvitation
   * @request POST:/api/auth/invitations
   */
  createInvitation = (
    query?: {
      /** @format uuid */
      cabinetId?: string;
    },
    params: RequestParams = {},
  ) =>
    this.http.request<CreatedInvitation, ProblemDetails>({
      path: `/api/auth/invitations`,
      method: "POST",
      query: query,
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name ListInvitations
   * @request GET:/api/auth/invitations
   */
  listInvitations = (params: RequestParams = {}) =>
    this.http.request<Invitation[], ProblemDetails>({
      path: `/api/auth/invitations`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name AcceptInvitation
   * @request POST:/api/auth/invitations/acceptance
   */
  acceptInvitation = (data: InvitationAcceptance, params: RequestParams = {}) =>
    this.http.request<AcceptedInvitation, ProblemDetails>({
      path: `/api/auth/invitations/acceptance`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name ListReceivedInvitations
   * @request GET:/api/auth/invitations/received
   */
  listReceivedInvitations = (params: RequestParams = {}) =>
    this.http.request<ReceivedInvitation[], ProblemDetails>({
      path: `/api/auth/invitations/received`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Auth
   * @name WithdrawInvitation
   * @request DELETE:/api/auth/invitations/{id}
   */
  withdrawInvitation = (id: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/auth/invitations/${id}`,
      method: "DELETE",
      ...params,
    });
}
