import { Auth } from "./generated/Auth";
import { Autofill } from "./generated/Autofill";
import { Bottles } from "./generated/Bottles";
import { Cabinets } from "./generated/Cabinets";
import { ErrorReporting } from "./generated/ErrorReporting";
import { HttpClient } from "./generated/http-client";
import { Menus } from "./generated/Menus";
import { Status } from "./generated/Status";

const httpClient = new HttpClient({ baseUrl: globalThis.location.origin });

export const authApi = new Auth(httpClient);
export const autofillApi = new Autofill(httpClient);
export const bottlesApi = new Bottles(httpClient);
export const cabinetsApi = new Cabinets(httpClient);
export const errorReportingApi = new ErrorReporting(httpClient);
export const menusApi = new Menus(httpClient);
export const statusApi = new Status(httpClient);
