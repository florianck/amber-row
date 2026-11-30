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
  Credentials,
  FirstOwnerRegistration,
  NewRecoveryCode,
  Owner,
  PasswordReset,
  ProblemDetails,
  Registration,
} from "./data-contracts";
import { ContentType, HttpClient, type RequestParams } from "./http-client";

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
  register = (data: FirstOwnerRegistration, params: RequestParams = {}) =>
    this.http.request<Registration, ProblemDetails>({
      path: `/api/auth/register`,
      method: "POST",
      body: data,
      type: ContentType.Json,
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
      type: ContentType.Json,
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
      type: ContentType.Json,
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
}
