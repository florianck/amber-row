import { Auth } from "./generated/Auth";
import { Autofill } from "./generated/Autofill";
import { Bottles } from "./generated/Bottles";
import { Cabinets } from "./generated/Cabinets";
import { ErrorReporting } from "./generated/ErrorReporting";
import { HttpClient } from "./generated/http-client";
import { Menus } from "./generated/Menus";
import { Status } from "./generated/Status";
import { Tastings } from "./generated/Tastings";

let answered = (): void => {};

export const firstAnswer = new Promise<void>((resolve) => {
  answered = resolve;
});

const httpClient = new HttpClient({
  baseUrl: globalThis.location.origin,
  customFetch: (input, init) => fetch(input, init).finally(answered),
});

export const authApi = new Auth(httpClient);
export const autofillApi = new Autofill(httpClient);
export const bottlesApi = new Bottles(httpClient);
export const cabinetsApi = new Cabinets(httpClient);
export const errorReportingApi = new ErrorReporting(httpClient);
export const menusApi = new Menus(httpClient);
export const statusApi = new Status(httpClient);
export const tastingsApi = new Tastings(httpClient);
