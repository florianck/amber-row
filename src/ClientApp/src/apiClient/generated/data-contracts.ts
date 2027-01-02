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

export type SpiritCategory =
  | "whisky"
  | "brandy-and-cognac"
  | "rum"
  | "gin"
  | "vodka"
  | "tequila-and-mezcal"
  | "liqueur"
  | "other";

export type Smoke = "none" | "light" | "clear";

export type Richness = "light" | "medium" | "rich";

export type ProvableField =
  | "name"
  | "producer"
  | "spirit-category"
  | "style"
  | "country"
  | "region"
  | "age-in-years"
  | "alcohol-by-volume"
  | "volume-in-millilitres"
  | "description"
  | "nose"
  | "palate"
  | "finish";

export type ProofKind = "label" | "web" | "own-entry";

export type LookupStepName =
  | "searching"
  | "reading"
  | "checking"
  | "done"
  | "failed";

export type InvitationStatus = "open" | "accepted" | "withdrawn" | "expired";

export type FieldSource = "label" | "model-knowledge";

export interface AcceptedInvitation {
  /** @format uuid */
  cabinetId: string;
}

export interface AccountDeletion {
  username: string;
}

export interface AutofillAllowance {
  /** @format int32 */
  remaining: number;
  /** @format int32 */
  total: number;
  month: string;
  lookups: LookupsLeft;
}

export interface AutofillSuggestion {
  recognised: boolean;
  fields: SuggestedFields;
  allowance: AutofillAllowance;
  receipt: null | string;
}

export interface Bottle {
  /** @format uuid */
  id: string;
  /** @format uuid */
  cabinetId: string;
  name: string;
  producer: null | string;
  spiritCategory: SpiritCategory;
  style: null | string;
  country: null | string;
  region: null | string;
  /** @format int32 */
  ageInYears: null | number;
  /** @format double */
  alcoholByVolume: null | number;
  /** @format int32 */
  volumeInMillilitres: null | number;
  privateNote: null | string;
  /** @format int32 */
  stock: number;
  offMenu: boolean;
  finished: boolean;
  photos: BottlePhoto[];
  onMenu: boolean;
  sourceLanguage: string;
  texts: BottleTexts[];
  proofs: BottleProof[];
}

export interface BottleChanges {
  details?: null | NewBottle;
  offMenu?: null | boolean;
  finished?: null | boolean;
  /** @format uuid */
  cabinetId?: null | string;
  /** @default false */
  openNext?: boolean;
}

export interface BottlePhoto {
  key: string;
  url: string;
  main: boolean;
}

export interface BottleProof {
  field: ProvableField;
  kind: ProofKind;
  noAgeStatement: boolean;
  evidence: ProofEvidence[];
  /** @format date */
  readOn: null | string;
}

export interface BottleTexts {
  language: string;
  /** @maxLength 2000 */
  description?: null | string;
  /** @maxLength 500 */
  nose?: null | string;
  /** @maxLength 500 */
  palate?: null | string;
  /** @maxLength 500 */
  finish?: null | string;
}

export interface BottleToLookUp {
  name: string;
  /** @format double */
  alcoholByVolume?: null | number;
  producer?: null | string;
  style?: null | string;
  country?: null | string;
  region?: null | string;
  /** @format int32 */
  ageInYears?: null | number;
}

export interface Cabinet {
  /** @format uuid */
  id: string;
  name: string;
}

export interface CabinetRename {
  name: string;
}

export interface CreatedInvitation {
  /** @format uuid */
  id: string;
  token: string;
  /** @format date-time */
  expiresAt: string;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface Dram {
  /** @format uuid */
  id: string;
  /** @format uuid */
  bottleId: null | string;
  available: boolean;
  photoUrl: null | string;
  name: string;
  producer: null | string;
  style: null | string;
  country: null | string;
  region: null | string;
  /** @format int32 */
  ageInYears: null | number;
  /** @format double */
  alcoholByVolume: null | number;
  smoke: null | Smoke;
  richness: null | Richness;
  story: null | string;
  nose: null | string;
  palate: null | string;
  finish: null | string;
}

export interface ErrorReportingSettings {
  dsn: null | string;
  environment: string;
  release: string;
}

export interface FoundEvidence {
  quote: string;
  url: string;
}

/** @format binary */
export type IFormFile = File;

export interface Invitation {
  /** @format uuid */
  id: string;
  status: InvitationStatus;
  /** @format date-time */
  expiresAt: string;
  accepter: null | string;
  /** @format uuid */
  cabinetId: null | string;
  cabinetName: null | string;
}

export interface InvitationAcceptance {
  invitationToken: string;
}

export interface InvitationLookup {
  sender: null | string;
  cabinetName: null | string;
  status: InvitationStatus;
}

export interface InvitationPresentation {
  invitationToken: string;
}

export interface ListedBottle {
  /** @format uuid */
  id: string;
  name: string;
  spiritCategory: SpiritCategory;
  style: null | string;
  /** @format int32 */
  ageInYears: null | number;
  /** @format double */
  alcoholByVolume: null | number;
  offMenu: boolean;
  finished: boolean;
  onMenu: boolean;
  photoUrl: null | string;
}

export interface ListedDram {
  name: string;
  photoUrl: null | string;
}

export interface ListedTasting {
  /** @format uuid */
  id: string;
  title: string;
  /** @format int32 */
  tasters: number;
  /** @format date-time */
  createdAt: string;
  /** @format date-time */
  completedAt: null | string;
  drams: ListedDram[];
  favouriteName: null | string;
}

/** A null value says that a source proves there is no age statement. */
export interface LookedUpAge {
  /** @format int32 */
  value: null | number;
  evidence: FoundEvidence[];
}

export interface LookedUpFields {
  producer: null | LookedUpText;
  country: null | LookedUpText;
  region: null | LookedUpText;
  style: null | LookedUpText;
  ageInYears: null | LookedUpAge;
  alcoholByVolume: null | LookedUpStrength;
  description: null | LookedUpText;
  nose: null | LookedUpText;
  palate: null | LookedUpText;
  finish: null | LookedUpText;
}

export interface LookedUpStrength {
  /** @format double */
  value: number;
  evidence: FoundEvidence[];
}

export interface LookedUpText {
  value: string;
  evidence: FoundEvidence[];
}

export interface LookupAllowance {
  /** @format int32 */
  remaining: number;
  /** @format int32 */
  total: number;
  month: string;
}

export interface LookupResult {
  found: boolean;
  fields: LookedUpFields;
  receipt: string;
  allowance: LookupAllowance;
}

export interface LookupsLeft {
  /** @format int32 */
  remaining: number;
  /** @format int32 */
  total: number;
}

export interface LookupStep {
  step: LookupStepName;
  /** @format int32 */
  round: number;
  host: null | string;
  result: null | LookupResult;
}

export interface Member {
  /** @format uuid */
  ownerId: string;
  username: string;
  isYou: boolean;
}

export interface Menu {
  cabinetName: string;
  sections: MenuSection[];
}

export interface MenuBottle {
  /** @format uuid */
  id: string;
  name: string;
  producer: null | string;
  spiritCategory: SpiritCategory;
  style: null | string;
  country: null | string;
  region: null | string;
  /** @format int32 */
  ageInYears: null | number;
  /** @format double */
  alcoholByVolume: null | number;
  /** @format int32 */
  volumeInMillilitres: null | number;
  photoUrls: string[];
  description: null | string;
  nose: null | string;
  palate: null | string;
  finish: null | string;
}

export interface MenuLink {
  /** @format uri */
  address: string;
  qrCode: MenuQrCode;
}

export interface MenuQrCode {
  /** @format int32 */
  size: number;
  path: string;
}

export interface MenuSection {
  spiritCategory: SpiritCategory;
  bottles: MenuBottle[];
}

export interface NewBottle {
  /** @maxLength 100 */
  name: string;
  /** @maxLength 100 */
  producer?: null | string;
  spiritCategory?: null | SpiritCategory;
  /** @maxLength 60 */
  style?: null | string;
  country?: null | string;
  /** @maxLength 60 */
  region?: null | string;
  /** @format int32 */
  ageInYears?: null | number;
  /** @format double */
  alcoholByVolume?: null | number;
  /** @format int32 */
  volumeInMillilitres?: null | number;
  /** @maxLength 1000 */
  privateNote?: null | string;
  photos?: string[];
  mainPhoto?: null | string;
  /** @format int32 */
  stock?: null | number;
  texts?: BottleTexts[];
  /** @maxItems 10 */
  receipts?: null | string[];
}

export interface NewCabinet {
  name: string;
}

export interface NewCompletion {
  /** @format uuid */
  favouriteDramId?: null | string;
}

export interface NewLineUp {
  drams?: null | NewLineUpEntry[];
}

export interface NewLineUpEntry {
  /** @format uuid */
  dramId?: null | string;
  /** @format uuid */
  bottleId?: null | string;
}

export interface NewRecoveryCode {
  recoveryCode: string;
}

export interface NewSuggestedTasting {
  /** @format int32 */
  bottleCount?: null | number;
  /** @format int32 */
  tasters?: null | number;
  wish?: null | string;
}

export interface NewTasting {
  /** @maxLength 80 */
  title?: null | string;
  /** @format int32 */
  tasters?: null | number;
  bottleIds?: null | string[];
}

export interface NumberSuggestion {
  /** @format double */
  value: number;
  source: FieldSource;
  quote: null | string;
}

export interface Owner {
  /** @format uuid */
  id: string;
  username: string;
}

export interface OwnerRegistration {
  username: string;
  password: string;
  bootstrapCode?: null | string;
  invitationToken?: null | string;
}

export interface PasswordReset {
  username: string;
  recoveryCode: string;
  newPassword: string;
}

export interface PhotoChoice {
  key: string;
}

export interface PhotosToRead {
  photos: string[];
  /** @default false */
  labelOnly?: boolean;
}

export interface ProblemDetails {
  type?: null | string;
  title?: null | string;
  /** @format int32 */
  status?: null | number;
  detail?: null | string;
  instance?: null | string;
}

export interface ProofEvidence {
  quote: string;
  url: null | string;
}

export interface ReceivedInvitation {
  /** @format uuid */
  id: string;
  sender: null | string;
}

export interface Registration {
  owner: Owner;
  recoveryCode: string;
}

export interface SpiritCategorySuggestion {
  value: SpiritCategory;
  source: FieldSource;
  quote: null | string;
}

export interface StatusReport {
  version: string;
  schema: string;
}

export interface StoredPhoto {
  key: string;
}

export interface SuggestedFields {
  name: null | TextSuggestion;
  producer: null | TextSuggestion;
  spiritCategory: null | SpiritCategorySuggestion;
  style: null | TextSuggestion;
  country: null | TextSuggestion;
  region: null | TextSuggestion;
  ageInYears: null | NumberSuggestion;
  alcoholByVolume: null | NumberSuggestion;
  volumeInMillilitres: null | NumberSuggestion;
  description: null | TextSuggestion;
  nose: null | TextSuggestion;
  palate: null | TextSuggestion;
  finish: null | TextSuggestion;
}

export interface Tasting {
  /** @format uuid */
  id: string;
  /** @format uuid */
  cabinetId: string;
  title: string;
  thread: null | string;
  /** @format int32 */
  tasters: number;
  /** @format date-time */
  createdAt: string;
  /** @format date-time */
  completedAt: null | string;
  /** @format uuid */
  favouriteDramId: null | string;
  drams: Dram[];
}

export interface TastingAllowance {
  /** @format int32 */
  remaining: number;
  /** @format int32 */
  total: number;
  month: string;
}

export interface TextSuggestion {
  value: string;
  source: FieldSource;
  quote: null | string;
}
