import type { Config } from '../types';
import { normalizeConfig } from './defaults';

// `version` alone is not enough: a random JSON object with a version field
// should not silently reset every setting to its default.
const CONFIG_SECTIONS = [
  'features',
  'modes',
  'right',
  'keywords',
  'timeFilter',
  'autoLoad'
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Serialize the config in the same shape used by `gff-config-v2`. */
export function serializeConfig(cfg: Config): string {
  return JSON.stringify(cfg, null, 2) + '\n';
}

/**
 * Parse an imported configuration file. Accepts v1/v2 and partial configs;
 * `normalizeConfig` fills defaults, migrates old shapes and drops bad values.
 */
export function parseImportedConfig(text: string): Config {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!isRecord(parsed)) {
    throw new Error('The selected file does not contain a settings object.');
  }
  if (!CONFIG_SECTIONS.some(key => key in parsed)) {
    throw new Error('This file does not look like a GitHub Feed Filter configuration.');
  }
  return normalizeConfig(parsed);
}

/** Default download name, for example `github-feed-filter-config-2026-12-19.json`. */
export function configFilename(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `github-feed-filter-config-${year}-${month}-${day}.json`;
}
