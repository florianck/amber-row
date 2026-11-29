export interface RepoFile {
  readonly path: string;
  readonly content: Buffer;
}

export interface Violation {
  readonly path: string;
  readonly rule: string;
  readonly message: string;
}

export type Rule = (file: RepoFile) => Violation[];
