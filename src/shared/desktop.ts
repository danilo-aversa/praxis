export const categories = ['database','library','sources','workspaces','runtimes','cache','staging','logs','backups','downloads','session','crashes','updates','generated'] as const;
export type Category = typeof categories[number];
export interface StorageConfig { root: string; overrides: Partial<Record<Category,string>> }
export interface StorageStatus extends StorageConfig {
  configured: boolean;
  defaultRoot: string;
  paths: Record<Category,string>;
  restartRequired: boolean;
}
export interface DesktopAPI {
  getStorage(): Promise<StorageStatus>;
  chooseDirectory(): Promise<string | null>;
  configureStorage(config: StorageConfig): Promise<StorageStatus>;
}
export const channels = {
  storage: 'praxis:storage:get', choose: 'praxis:storage:choose', configure: 'praxis:storage:configure'
} as const;
declare global { interface Window { praxis: DesktopAPI } }
