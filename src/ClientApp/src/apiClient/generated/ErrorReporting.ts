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

import type { ErrorReportingSettings } from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class ErrorReporting<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags ErrorReporting
   * @name GetErrorReporting
   * @request GET:/api/error-reporting
   */
  getErrorReporting = (params: RequestParams = {}) =>
    this.http.request<ErrorReportingSettings, any>({
      path: `/api/error-reporting`,
      method: "GET",
      format: "json",
      ...params,
    });
}
