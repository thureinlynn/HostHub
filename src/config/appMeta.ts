export const APP_VERSION = '1.2.0';
export const APP_BUILD_DATE = '2026-12-27';
export const INTRO_SEEN_STORAGE_KEY = 'hosthub_intro_seen_v1';

export interface VersionManifest {
  version: string;
  buildDate?: string;
  releaseNotes?: string;
}
