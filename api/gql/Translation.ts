import KeyStore from "../../utils/KeyStore";

/**
 * Reddit machine translates posts and comments on its servers when a request
 * carries `X-Reddit-Translations: enabled, seo, <language>`, like its app
 * does. Codes outside this list are silently ignored, so they're the only
 * choices. Spanish only works as Latin American Spanish (es-419).
 */
export const TRANSLATION_LANGUAGES = [
  { label: "Don't Translate", value: "" },
  { label: "English", value: "en" },
  { label: "Deutsch", value: "de" },
  { label: "Español", value: "es-419" },
  { label: "Filipino", value: "fil" },
  { label: "Français", value: "fr" },
  { label: "Italiano", value: "it" },
  { label: "Nederlands", value: "nl" },
  { label: "Polski", value: "pl" },
  { label: "Português (BR)", value: "pt-BR" },
  { label: "Svenska", value: "sv" },
  { label: "हिन्दी", value: "hi" },
  { label: "ไทย", value: "th" },
  { label: "日本語", value: "ja" },
  { label: "中文（简体）", value: "zh-Hans" },
  { label: "中文（繁體）", value: "zh-Hant" },
];

export const TRANSLATION_LANGUAGE_KEY = "translationLanguage";

export function getTranslationLanguage(): string | undefined {
  return KeyStore.getString(TRANSLATION_LANGUAGE_KEY) || undefined;
}

/** The subreddits (string[]) the user wants to read untranslated. */
export const UNTRANSLATED_SUBREDDITS_KEY = "untranslatedSubreddits";

function getUntranslatedSubreddits(): string[] {
  return JSON.parse(KeyStore.getString(UNTRANSLATED_SUBREDDITS_KEY) ?? "[]");
}

const isSameSubreddit = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

export function isUntranslated(
  subreddit: string,
  untranslated = getUntranslatedSubreddits(),
): boolean {
  return untranslated.some((name) => isSameSubreddit(name, subreddit));
}

export function toggleUntranslated(subreddit: string) {
  const untranslated = getUntranslatedSubreddits();
  KeyStore.set(
    UNTRANSLATED_SUBREDDITS_KEY,
    JSON.stringify(
      isUntranslated(subreddit, untranslated)
        ? untranslated.filter((name) => !isSameSubreddit(name, subreddit))
        : [...untranslated, subreddit],
    ),
  );
}

/** Whether to translate a subreddit's content. Mixed feeds have no subreddit. */
export function shouldTranslate(subreddit?: string): boolean {
  if (!getTranslationLanguage()) return false;
  return !subreddit || !isUntranslated(subreddit);
}
