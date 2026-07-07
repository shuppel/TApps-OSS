/**
 * Prepare Module - Resume Intelligence System
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Store
//
// v1.2.0: The Prepare store is now IDB-backed. Legacy localStorage-backed
// `./store` was deleted in this release (see IDB_MIGRATION_PLAN_v1.2.0.md).
// The `prepareStore` name remains stable so all existing importers continue
// to work without changes; only the underlying backend moved.
//
// Also re-export `mutationActions` (AI tailoring) and `prepareStoreV2` so
// callers that reference either name resolve to the same IDB-backed impl.
export { prepareStoreV2 as prepareStore, prepareStoreV2, mutationActions } from './store-idb';

// Main App
export { PrepareApp } from './PrepareApp';

// View Components
export { ParseReviewPanel } from './components/ParseReviewPanel';
export { ExperienceViewer } from './components/ExperienceViewer';
export { EducationViewer } from './components/EducationViewer';
export { SkillsViewer } from './components/SkillsViewer';

// Editor Components
export { ExperienceEditor } from './components/ExperienceEditor';
export { EducationEditor } from './components/EducationEditor';

// UI Components
export { Modal } from './components/Modal';
export { ResumeUploader } from './components/ResumeUploader';
export { UploadDropZone } from './components/UploadDropZone';
export { PasteTextPanel } from './components/PasteTextPanel';
export { ModeToggle } from './components/ModeToggle';

// Hooks
export { useResumeUploader } from './hooks/useResumeUploader';

// Services
export { parseResume } from './services/resume-parser.service';
export { normalizeParsedResume } from './services/resume-normalizer';
export {
  extractKeywords,
  type ExtractedKeywords,
  type KeywordExtractionOptions,
} from './services/keyword-extraction.service';

// Wizard Framework
export {
  WizardHeader,
  WizardNavigation,
  WizardStepContainer,
  type WizardStep,
  type WizardStepType,
  type WizardProps,
  type WizardHeaderProps,
  type WizardNavigationProps,
} from './components/wizard';

// Resume Builder Hub
export { ResumeBuilderHub, type ResumeBuilderHubProps } from './components/ResumeBuilderHub';

// Experience Bullet Wizard
export {
  ExperienceBulletWizard,
  type ExperienceBulletWizardProps,
} from './components/ExperienceBulletWizard';

// Skills Wizard
export {
  SkillsWizard,
  type SkillsWizardProps,
  type CategorizedSkills,
} from './components/SkillsWizard';

// Summary Components
export { SummaryEditor, type SummaryEditorProps } from './components/SummaryEditor';
export { SummaryWizard, type SummaryWizardProps } from './components/SummaryWizard';

// Summary AI Service
export {
  SummaryAIService,
  SummaryAIServiceError,
  summaryAIService,
  type SummaryGenerationRequest,
  type SummaryGenerationResponse,
  type SummaryVariant,
} from './services/summary-ai.service';
