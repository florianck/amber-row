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
  ListedTasting,
  NewCompletion,
  NewLineUp,
  NewSuggestedTasting,
  NewTasting,
  ProblemDetails,
  Tasting,
  TastingAllowance,
} from "./data-contracts";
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
  /**
   * No description
   *
   * @tags Tastings
   * @name ListTastings
   * @request GET:/api/cabinets/{cabinetId}/tastings
   */
  listTastings = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<ListedTasting[], ProblemDetails>({
      path: `/api/cabinets/${cabinetId}/tastings`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name LineUpTasting
   * @request POST:/api/cabinets/{cabinetId}/tastings
   */
  lineUpTasting = (
    cabinetId: string,
    data: NewTasting,
    params: RequestParams = {},
  ) =>
    this.http.request<Tasting, ProblemDetails>({
      path: `/api/cabinets/${cabinetId}/tastings`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name SuggestTasting
   * @request POST:/api/cabinets/{cabinetId}/tastings/suggested
   */
  suggestTasting = (
    cabinetId: string,
    data: NewSuggestedTasting,
    params: RequestParams = {},
  ) =>
    this.http.request<Tasting, ProblemDetails>({
      path: `/api/cabinets/${cabinetId}/tastings/suggested`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name GetTasting
   * @request GET:/api/tastings/{id}
   */
  getTasting = (id: string, params: RequestParams = {}) =>
    this.http.request<Tasting, ProblemDetails>({
      path: `/api/tastings/${id}`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name DeleteTasting
   * @request DELETE:/api/tastings/{id}
   */
  deleteTasting = (id: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/tastings/${id}`,
      method: "DELETE",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name SetTastingLineUp
   * @request PUT:/api/tastings/{id}/line-up
   */
  setTastingLineUp = (
    id: string,
    data: NewLineUp,
    params: RequestParams = {},
  ) =>
    this.http.request<Tasting, ProblemDetails>({
      path: `/api/tastings/${id}/line-up`,
      method: "PUT",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Tastings
   * @name CompleteTasting
   * @request PUT:/api/tastings/{id}/completion
   */
  completeTasting = (
    id: string,
    data: NewCompletion,
    params: RequestParams = {},
  ) =>
    this.http.request<Tasting, ProblemDetails>({
      path: `/api/tastings/${id}/completion`,
      method: "PUT",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
}
