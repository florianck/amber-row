import auth from "../features/auth/auth.de.json";
import status from "../features/status/status.de.json";
import { createI18n } from "../i18n/createI18n";

export const resources = { auth, status } as const;

export const i18n = await createI18n(resources);
