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

import type { StatusReport } from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Status<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Status
   * @name GetStatus
   * @request GET:/api/status
   */
  getStatus = (params: RequestParams = {}) =>
    this.http.request<StatusReport, any>({
      path: `/api/status`,
      method: "GET",
      format: "json",
      ...params,
    });
}
