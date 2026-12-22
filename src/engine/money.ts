// Currencies and the ways countries write numbers.
export const currencies = [
  "AED", "AUD", "BDT", "BGN", "BRL", "CAD", "CHF", "CLP", "CNY", "COP", "CZK", "DKK", "EGP", "EUR", "GBP", "HKD", "HUF", "IDR", "ILS", "INR", "ISK", "JPY", "KES", "KRW", "KWD", "MAD",
  "MXN", "MYR", "NGN", "NOK", "NZD", "PHP", "PKR", "PLN", "QAR", "RON", "RSD", "SAR", "SEK", "SGD", "THB", "TND", "TRY", "TWD", "UAH", "USD", "VND", "ZAR",
] as const;

/** How each language of this app writes numbers, unless the calculator says otherwise. */
const byLanguage: Record<string, string> = {
  fr: "fr-FR", ar: "ar-EG", tr: "tr-TR", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-BR", nl: "nl-NL", pl: "pl-PL", ru: "ru-RU",
  uk: "uk-UA", hi: "hi-IN", bn: "bn-BD", id: "id-ID", vi: "vi-VN", ja: "ja-JP", ko: "ko-KR", zh: "zh-CN", ur: "ur-PK",
};
/** English is written in many countries, so the currency decides. */
const byCurrency: Record<string, string> = { GBP: "en-GB", AUD: "en-AU", CAD: "en-CA", INR: "en-IN", NZD: "en-NZ", ZAR: "en-ZA", SGD: "en-SG", EUR: "en-IE" };
export const localeFor = (language: string, currency: string): string => byLanguage[language] ?? byCurrency[currency] ?? "en-US";

export const locales = [
  ...new Set([...Object.values(byLanguage), ...Object.values(byCurrency), "en-US", "ar-SA", "de-AT", "de-CH", "es-MX", "fr-BE", "fr-CA", "fr-CH", "it-CH", "nl-BE", "pt-PT", "cs-CZ", "da-DK", "el-GR", "fi-FI", "he-IL", "hu-HU", "nb-NO", "ro-RO", "sv-SE", "th-TH", "zh-TW"]),
].sort();
