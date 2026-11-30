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

import type { Menu, MenuLink, ProblemDetails } from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Menus<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Menus
   * @name GetMenu
   * @request GET:/api/menus/{cabinetId}
   */
  getMenu = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<Menu, ProblemDetails>({
      path: `/api/menus/${cabinetId}`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Menus
   * @name GetMenuLink
   * @request GET:/api/menus/{cabinetId}/link
   */
  getMenuLink = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<MenuLink, ProblemDetails>({
      path: `/api/menus/${cabinetId}/link`,
      method: "GET",
      format: "json",
      ...params,
    });
}
