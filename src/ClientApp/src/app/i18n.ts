import auth from "../features/auth/auth.de.json";
import autofill from "../features/autofill/autofill.de.json";
import bottles from "../features/bottles/bottles.de.json";
import cabinets from "../features/cabinets/cabinets.de.json";
import menus from "../features/menus/menus.de.json";
import newVersion from "../features/newVersion/newVersion.de.json";
import offline from "../features/offline/offline.de.json";
import status from "../features/status/status.de.json";
import connection from "../i18n/connection.de.json";
import { createI18n } from "../i18n/createI18n";

export const resources = { auth, autofill, bottles, cabinets, connection, menus, newVersion, offline, status } as const;

export const i18n = await createI18n(resources);
