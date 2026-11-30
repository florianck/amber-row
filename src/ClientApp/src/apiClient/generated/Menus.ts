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
   * @name GetMenuPage
   * @request GET:/api/bottles/{bottleId}/menu-page
   */
  getMenuPage = (bottleId: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/bottles/${bottleId}/menu-page`,
      method: "GET",
      ...params,
    });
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
  /**
   * No description
   *
   * @tags Menus
   * @name GetPrintedMenu
   * @request GET:/api/menus/{cabinetId}/printed-menu
   */
  getPrintedMenu = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/menus/${cabinetId}/printed-menu`,
      method: "GET",
      ...params,
    });
  /**
   * No description
   *
   * @tags Menus
   * @name GetCoverPage
   * @request GET:/api/menus/{cabinetId}/cover-page
   */
  getCoverPage = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/menus/${cabinetId}/cover-page`,
      method: "GET",
      ...params,
    });
}
