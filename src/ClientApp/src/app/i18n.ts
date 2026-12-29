import connection from "../i18n/connection.de.json";
import { createI18n } from "../i18n/createI18n";
import { featureTexts } from "./featureTexts";

export const resources = { ...featureTexts, connection } as const;

export const i18n = await createI18n(resources);
