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
  Cabinet,
  CabinetRename,
  Member,
  NewCabinet,
  ProblemDetails,
} from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Cabinets<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Cabinets
   * @name ListCabinets
   * @request GET:/api/cabinets
   */
  listCabinets = (params: RequestParams = {}) =>
    this.http.request<Cabinet[], ProblemDetails>({
      path: `/api/cabinets`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name CreateCabinet
   * @request POST:/api/cabinets
   */
  createCabinet = (data: NewCabinet, params: RequestParams = {}) =>
    this.http.request<Cabinet, ProblemDetails>({
      path: `/api/cabinets`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name GetCabinet
   * @request GET:/api/cabinets/{id}
   */
  getCabinet = (id: string, params: RequestParams = {}) =>
    this.http.request<Cabinet, ProblemDetails>({
      path: `/api/cabinets/${id}`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name RenameCabinet
   * @request PATCH:/api/cabinets/{id}
   */
  renameCabinet = (
    id: string,
    data: CabinetRename,
    params: RequestParams = {},
  ) =>
    this.http.request<Cabinet, ProblemDetails>({
      path: `/api/cabinets/${id}`,
      method: "PATCH",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name DeleteCabinet
   * @request DELETE:/api/cabinets/{id}
   */
  deleteCabinet = (id: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/cabinets/${id}`,
      method: "DELETE",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name ListCabinetMembers
   * @request GET:/api/cabinets/{id}/members
   */
  listCabinetMembers = (id: string, params: RequestParams = {}) =>
    this.http.request<Member[], ProblemDetails>({
      path: `/api/cabinets/${id}/members`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Cabinets
   * @name EndCabinetMembership
   * @request DELETE:/api/cabinets/{id}/members/{ownerId}
   */
  endCabinetMembership = (
    id: string,
    ownerId: string,
    params: RequestParams = {},
  ) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/cabinets/${id}/members/${ownerId}`,
      method: "DELETE",
      ...params,
    });
}
