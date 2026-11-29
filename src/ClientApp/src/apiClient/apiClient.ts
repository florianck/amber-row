import { Auth } from "./generated/Auth";
import { HttpClient } from "./generated/http-client";
import { Status } from "./generated/Status";

const httpClient = new HttpClient({ baseUrl: globalThis.location.origin });

export const authApi = new Auth(httpClient);
export const statusApi = new Status(httpClient);
