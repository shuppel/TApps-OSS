/**
 * Resume Repository Components - Index
 *
 * @module components/tenure/prepare/repository
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// API
export {
  createVersion,
  getVersion,
  getVersionBundle,
  listVersions,
  compareVersions,
  compareToLatest,
  restoreVersion,
  restoreAndCreateVersion,
  deleteVersion,
  renameVersion,
  tagVersion,
  getRepositoryStats,
  updateConfig,
  pruneVersions,
  getLatestVersion,
  createRepositorySignals,
  maybeAutoSnapshot,
  isRepositoryAvailable,
  destroyRepositoryEngine,
  getRepositoryEngine,
  type ResumeBundle,
  type ResumeVersion,
  type ResumeVersionMetadata,
  type RepositoryStats,
  type RepositoryConfig,
} from './resume-repository';

// UI Components
export { ResumeRepositoryPage } from './ResumeRepositoryPage';
export { VersionDiffView } from './VersionDiffView';
export { RestoreVersionModal } from './RestoreVersionModal';

// Store v2 (IndexedDB-based)
export { prepareStoreV2 } from '../store-idb';
