// Localization: assets/strings.json (generated from the browser build's tables:
// flat keys plus group.id keys for symbols, chapters, themes, difficulties,
// challenges, blurbs, lessons, lesson texts and achievements, the nine locales)
// on the engine's strings, which follow the interface language the runtime
// reports (Options › Language, else the account's preferred language or the
// device's) and own the locale fallback and the account lines (`starhermit.*`).
// Every string is drawn through T() each frame, so a change shows at once and
// never restarts the round (what i18n.js's onLanguage re-rendering did).
import {files, preferences, strings} from "starhermit:engine";
import { displaySymbol } from "../js/rules/symbol-packs.js";

// Locale tables are split per language. Only the player's fallback chain is
// parsed and kept (en-US first, so it remains the default). Other locales stay
// in the package until the language changes.
const __stringLocales = new Set<string>();
let __stringsBusy = false;
let __stringsWatching = false;
function loadGameStrings(dir: string): void {
  if (__stringsBusy) return;
  __stringsBusy = true;
  try {
    let tag = "en";
    try {
      const language = preferences().language;
      if (language) tag = language;
    } catch { /* preferences are not ready while the module is still loading */ }
    const want = stringLocalesFor(tag);
    const ordered = [...want.filter((locale) => locale === "en-US"), ...want.filter((locale) => locale !== "en-US")];
    const batch: { [locale: string]: unknown } = {};
    for (const locale of ordered) {
      if (__stringLocales.has(locale)) continue;
      const path = `${dir}/${locale}.json`;
      if (!files.exists(path)) continue;
      const table = files.readJson(path);
      if (!table || typeof table !== "object" || Array.isArray(table)) continue;
      batch[locale] = table;
    }
    const added = Object.keys(batch);
    if (added.length) {
      strings.load(batch);
      for (const locale of added) __stringLocales.add(locale);
    }
  } finally {
    __stringsBusy = false;
  }
  if (!__stringsWatching) {
    __stringsWatching = true;
    strings.onChange(() => loadGameStrings(dir));
  }
}
function stringLocalesFor(tag: string): string[] {
  const out: string[] = [];
  const add = (locale: string): void => { if (locale && !out.includes(locale)) out.push(locale); };
  const bits = tag.replace(/_/g, "-").split("-").filter(Boolean);
  const language = (bits[0] || "en").toLowerCase();
  const regionBit = bits.slice(1).find((part) => /^[A-Za-z]{2}$/.test(part) || /^\d{3}$/.test(part));
  const region = regionBit ? (/^\d{3}$/.test(regionBit) ? regionBit : regionBit.toUpperCase()) : "";
  add(region ? `${language}-${region}` : language);
  if (bits.length > 2) {
    add(bits.map((part, index) => index === 0 ? language : (/^[A-Za-z]{2}$/.test(part) ? part.toUpperCase() : part)).join("-"));
  }
  if (language === "en" && region && region !== "US" && region !== "CA") add("en-001");
  if (language === "en" && region && region !== "US") add("en-GB");
  if (language === "es" && region !== "ES") add("es-419");
  if (language === "es") add("es-ES");
  if (language === "fr") add("fr-FR");
  if (language === "fr" && region === "CA") add("fr-CA");
  if (language === "de") add("de-DE");
  if (language === "pt" && region !== "BR") add("pt-PT");
  if (language === "pt") add("pt-BR");
  if (language === "it") add("it-IT");
  if (language === "nl") add("nl-NL");
  if (language === "ja") add("ja-JP");
  if (language === "zh") {
    const traditional = region === "HK" || region === "TW" || region === "MO";
    add(traditional ? "zh-HK" : "zh-CN");
    if (!traditional) add("zh-SG");
  }
  if (language === "yue") add("yue-HK");
  if (language === "ru") add("ru-FI");
  add(language);
  add("en-US");
  return out;
}
import * as ui from "starhermit:ui";
import type { LevelDef } from "./game.ts";

loadGameStrings("assets/l10n/strings");
strings.defaultLocale = "en-US";
ui.setLanguage(strings.locale);
strings.onChange((locale) => ui.setLanguage(locale));

export type Vars = Record<string, string | number>;
/** i18n.js t(). */
export function T(key: string, vars?: Vars | null): string { return strings.t(key, vars ?? undefined); }
/** i18n.js tn(): a content name by its group.id key. */
export function tn(group: string, id: string, fallback: string): string {
  const key = `${group}.${id}`;
  return strings.has(key) ? strings.t(key) : fallback;
}
/** The engine's account strings (signIn, invite, inviteCopied, inviteLink, signedOut, leaderboard…). */
export function S(key: string, vars?: Vars): string { return strings.t(`starhermit.${key}`, vars); }
export function symbolName(sym: string, pack?: string): string {
  const name = displaySymbol(sym, pack);
  return tn("symbols", name, name);
}
export const themeName = (id: string, fallback?: string): string => tn("themes", id, fallback ?? id);
export const chapterName = (id: string, fallback?: string): string => tn("chapters", id, fallback ?? id);
/** i18n.js levelName. */
export function levelName(level: LevelDef | null): string {
  if (!level) return "";
  switch (level.kind) {
    case "journey": return level.chapter
      ? T("journeyStage", { chapter: chapterName(level.chapter, level.chapterName), n: (level.stageIndex ?? 0) + 1 })
      : T("journeyStage", { chapter: themeName(level.theme), n: level.index + 1 });
    case "daily": return T("dailyName", { day: level.day ?? "" });
    case "challenge": return tn("challenges", level.id, level.name);
    case "learn": return tn("lessons", level.id, level.name);
    case "practice": {
      const m = /^practice-([a-z]+)-/.exec(level.id);
      return m ? T("practiceName", { level: tn("difficulties", m[1]!, m[1]!) }) : level.name;
    }
    default: return level.name;
  }
}
export const lessonText = (id: string, fallback: string): string => tn("lessonText", id, fallback);
/** i18n.js playerName. */
export function playerName(name: string | null | undefined): string {
  if (name == null || name === "Guest" || name === "") return T("guest");
  const m = /^Player (\S+)$/.exec(String(name));
  return m ? T("playerN", { id: m[1]! }) : String(name);
}
export function fmtMs(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
