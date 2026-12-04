import type { ExplorerAPI } from './explorer.ts';
import type { ProgressionAPI } from './progression.ts';
import type { ContentAPI } from './content.ts';
import type { LearningAPI } from './learning.ts';
export const categories = ['database','library','sources','workspaces','runtimes','cache','staging','logs','backups','downloads','session','crashes','updates','generated'] as const;
export type Category = typeof categories[number];
export const disposableCategories = ['cache','staging','logs','downloads','crashes','updates'] as const;
export type DisposableCategory = typeof disposableCategories[number];
export interface StorageConfig { root: string; overrides: Partial<Record<Category,string>> }
export interface StorageStatus extends StorageConfig {
  configured: boolean;
  defaultRoot: string;
  paths: Record<Category,string>;
  restartRequired: boolean;
  recoveryError?: string;
  pendingRelocation?: StorageConfig;
}
export interface Retention { maxAgeMs: number; maxBytes: number }
export interface CategoryUsage { category: Category; path: string; bytes: number; ownedBytes: number; policy?: Retention; errors: string[] }
export interface CleanupEntry { id: string; category: DisposableCategory; bytes: number; reason: 'age'|'size'|'operation' }
export interface CleanupPreview { entries: CleanupEntry[]; bytes: number; errors: string[] }
export interface CleanupResult { removed: number; reclaimedBytes: number; errors: string[]; completedAt: string }
export interface StorageInspection { categories: CategoryUsage[]; lastCleanup: CleanupResult | null }
export const appearanceThemes = ['Spectrum','Blueprint','Botanical','Graphite','Aurora'] as const;
export type AppearanceTheme = typeof appearanceThemes[number];
export interface AppearancePreferences {
  theme: AppearanceTheme;
  mode: 'system'|'light'|'dark';
  textScale: number;
  resourceSaver: boolean;
}
export interface StorageOperation {
  kind: 'initialize'|'inspect'|'preview'|'clean'|'retention'|'backup'|'relocate'|'import-course'|'learning-read'|'learning-write'|'content-read'|'content-write'|'export-course'|'index-rebuild'|'progression-read'|'progression-write'|'explorer-read'|'explorer-write';
  startedAt: string;
  cancellable: boolean;
}
export interface DesktopAPI extends LearningAPI, ContentAPI, ProgressionAPI, ExplorerAPI {
  getAppearance(): Promise<AppearancePreferences>;
  setAppearance(patch: Partial<AppearancePreferences>): Promise<AppearancePreferences>;
  getStorageOperation(): Promise<StorageOperation|null>;
  cancelStorageOperation(): Promise<boolean>;
  getStorage(): Promise<StorageStatus>;
  chooseDirectory(): Promise<string | null>;
  configureStorage(config: StorageConfig): Promise<StorageStatus>;
  inspectStorage(): Promise<StorageInspection>;
  previewCleanup(): Promise<CleanupPreview>;
  cleanStorage(): Promise<CleanupResult>;
  setRetention(category: DisposableCategory, retention: Retention): Promise<StorageInspection>;
  scheduleRelocation(config: StorageConfig): Promise<StorageStatus>;
  cancelRelocation(): Promise<StorageStatus>;
  backupDatabase(): Promise<string>;
}
export const channels = {
  storage: 'praxis:storage:get', choose: 'praxis:storage:choose', configure: 'praxis:storage:configure',
  inspect: 'praxis:storage:inspect', preview: 'praxis:storage:preview', clean: 'praxis:storage:clean',
  retention: 'praxis:storage:retention', relocate: 'praxis:storage:relocate', cancel: 'praxis:storage:cancel',
  backup: 'praxis:storage:backup', appearance:'praxis:appearance:get', setAppearance:'praxis:appearance:set',
  operation:'praxis:storage:operation', cancelOperation:'praxis:storage:cancel-operation'
} as const;
declare global { interface Window { praxis: DesktopAPI } }
