export type Language = "id" | "en";

export const DEFAULT_LANGUAGE: Language = "id";
export const LANGUAGE_STORAGE_KEY = "azvault.language";
export const SUPPORTED_LANGUAGES: ReadonlyArray<Language> = ["id", "en"];
