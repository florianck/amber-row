import { ErrorReporting } from "./generated/ErrorReporting";
import { HttpClient } from "./generated/http-client";
import { Status } from "./generated/Status";

const httpClient = new HttpClient({ baseUrl: globalThis.location.origin });

export const statusApi = new Status(httpClient);

export const errorReportingApi = new ErrorReporting(httpClient);
