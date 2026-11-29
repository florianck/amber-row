export const generatedApiClient = "src/ClientApp/src/apiClient/generated/";
export const efMigrations = "src/AmberRow.Infrastructure/Persistence/Migrations/";

const fileName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

export const isUnder = (path: string, folder: string): boolean => path.startsWith(folder);

export const hasFileName = (path: string, ...names: string[]): boolean => names.includes(fileName(path));

export const isBinary = (content: Buffer): boolean => content.subarray(0, 8_000).includes(0);

export const catalogueDefinition = "tools/repo-gates/";

export const isMarkdownPath = (path: string): boolean => /\.(?:md|mdx|markdown)$/i.test(path);

export const isGenerated = (path: string): boolean => isUnder(path, generatedApiClient) || isUnder(path, efMigrations);

export const isCSharp = (path: string): boolean => /\.cs$/.test(path);

export const isMsBuild = (path: string): boolean => /\.(?:csproj|props|targets)$/.test(path);

export const isScript = (path: string): boolean => /\.[cm]?[jt]sx?$/.test(path);
