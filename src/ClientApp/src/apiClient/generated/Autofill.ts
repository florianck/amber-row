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
  AutofillAllowance,
  AutofillSuggestion,
  BottleToLookUp,
  LookupStep,
  PhotosToRead,
  ProblemDetails,
} from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Autofill<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Autofill
   * @name AutofillBottle
   * @request POST:/api/autofill
   */
  autofillBottle = (data: PhotosToRead, params: RequestParams = {}) =>
    this.http.request<AutofillSuggestion, ProblemDetails>({
      path: `/api/autofill`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Autofill
   * @name GetAutofillAllowance
   * @request GET:/api/autofill/allowance
   */
  getAutofillAllowance = (params: RequestParams = {}) =>
    this.http.request<AutofillAllowance, ProblemDetails>({
      path: `/api/autofill/allowance`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Autofill
   * @name LookUpBottle
   * @request POST:/api/autofill/lookup
   */
  lookUpBottle = (data: BottleToLookUp, params: RequestParams = {}) =>
    this.http.request<LookupStep, ProblemDetails>({
      path: `/api/autofill/lookup`,
      method: "POST",
      body: data,
      type: "application/json",
      ...params,
    });
}
