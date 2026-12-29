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

import type { ProblemDetails, TastingAllowance } from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Tastings<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Tastings
   * @name GetTastingAllowance
   * @request GET:/api/tastings/allowance
   */
  getTastingAllowance = (params: RequestParams = {}) =>
    this.http.request<TastingAllowance, ProblemDetails>({
      path: `/api/tastings/allowance`,
      method: "GET",
      format: "json",
      ...params,
    });
}
