import fs from "node:fs/promises";
import path from "node:path";
import type { LocaleConfig, PageTypeConfig } from "../types.server";

const APP_ROOT = path.join(process.cwd(), "app");

export async function loadPageTypeConfig(pageTypeId: string): Promise<PageTypeConfig> {
  const filePath = path.join(APP_ROOT, "config", "page-types", `${pageTypeId}.json`);
  return JSON.parse(await fs.readFile(filePath, "utf8")) as PageTypeConfig;
}

export async function loadLocaleConfig(locale: string): Promise<LocaleConfig> {
  const filePath = path.join(APP_ROOT, "config", "locales", `${locale}.json`);
  return JSON.parse(await fs.readFile(filePath, "utf8")) as LocaleConfig;
}
