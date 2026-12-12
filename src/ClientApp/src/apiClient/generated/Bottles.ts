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
  Bottle,
  BottleChanges,
  IFormFile,
  ListedBottle,
  NewBottle,
  PhotoChoice,
  ProblemDetails,
  StoredPhoto,
} from "./data-contracts";
import { HttpClient, type RequestParams } from "./http-client";

export class Bottles<SecurityDataType = unknown> {
  http: HttpClient<SecurityDataType>;

  constructor(http: HttpClient<SecurityDataType>) {
    this.http = http;
  }

  /**
   * No description
   *
   * @tags Bottles
   * @name ListBottles
   * @request GET:/api/cabinets/{cabinetId}/bottles
   */
  listBottles = (cabinetId: string, params: RequestParams = {}) =>
    this.http.request<ListedBottle[], ProblemDetails>({
      path: `/api/cabinets/${cabinetId}/bottles`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name AddBottle
   * @request POST:/api/cabinets/{cabinetId}/bottles
   */
  addBottle = (
    cabinetId: string,
    data: NewBottle,
    params: RequestParams = {},
  ) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/cabinets/${cabinetId}/bottles`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name GetBottle
   * @request GET:/api/bottles/{id}
   */
  getBottle = (id: string, params: RequestParams = {}) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}`,
      method: "GET",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name EditBottle
   * @request PATCH:/api/bottles/{id}
   */
  editBottle = (id: string, data: BottleChanges, params: RequestParams = {}) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}`,
      method: "PATCH",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name DeleteBottle
   * @request DELETE:/api/bottles/{id}
   */
  deleteBottle = (id: string, params: RequestParams = {}) =>
    this.http.request<void, ProblemDetails>({
      path: `/api/bottles/${id}`,
      method: "DELETE",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name AddBottlePhoto
   * @request POST:/api/bottles/{id}/photos
   */
  addBottlePhoto = (
    id: string,
    data: PhotoChoice,
    params: RequestParams = {},
  ) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}/photos`,
      method: "POST",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name RemoveBottlePhoto
   * @request DELETE:/api/bottles/{id}/photos/{key}
   */
  removeBottlePhoto = (id: string, key: string, params: RequestParams = {}) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}/photos/${key}`,
      method: "DELETE",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name ReplaceBottlePhoto
   * @request PUT:/api/bottles/{id}/photos/{key}
   */
  replaceBottlePhoto = (
    id: string,
    key: string,
    data: PhotoChoice,
    params: RequestParams = {},
  ) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}/photos/${key}`,
      method: "PUT",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name MarkBottleMainPhoto
   * @request PUT:/api/bottles/{id}/main-photo
   */
  markBottleMainPhoto = (
    id: string,
    data: PhotoChoice,
    params: RequestParams = {},
  ) =>
    this.http.request<Bottle, ProblemDetails>({
      path: `/api/bottles/${id}/main-photo`,
      method: "PUT",
      body: data,
      type: "application/json",
      format: "json",
      ...params,
    });
  /**
   * No description
   *
   * @tags Bottles
   * @name StorePhoto
   * @request POST:/api/photos
   */
  storePhoto = (
    data: {
      photo?: IFormFile;
    },
    params: RequestParams = {},
  ) =>
    this.http.request<StoredPhoto, ProblemDetails>({
      path: `/api/photos`,
      method: "POST",
      body: data,
      type: "multipart/form-data",
      format: "json",
      ...params,
    });
}
