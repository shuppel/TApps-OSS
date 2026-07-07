/**
 * PrepareApp v2 - Resume Builder/Wizard/Repository
 *
 * Complete redesign with:
 * - Resume Builder: Upload/create master resume
 * - Resume Wizard: AI-powered tailoring (JD or Job Title modes)
 * - Resume Repository: Manage all resume variants
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect, onMount, onCleanup } from 'solid-js';
import { prepareStoreV2 as prepareStore } from './repository';
import { RepositoryView } from './components/RepositoryView';
import { ResumeUploader } from './components/ResumeUploader';
import { ParseReviewPanel, type ExtendedTheme } from './components/ParseReviewPanel';
import { ExperienceEditor } from './components/ExperienceEditor';
import { EducationEditor } from './components/EducationEditor';
import { SummaryEditor } from './components/SummaryEditor';
import { SummaryWizard } from './components/SummaryWizard';
import { Paywall } from '@shared/auth'
import { ToastContainer } from './components/Toast';
import { WizardModeSelector } from './components/WizardModeSelector';
import { MutationPanel } from './components/MutationPanel';
import { TrackChangesDiffView } from './components/TrackChangesDiffView';
import { MutationProgress } from './components/MutationProgress';
import type { WorkExperience, Education } from '../../../schemas/tenure/common.schema';
import type { ResumeVariant, VariantExperience } from '../../../schemas/tenure/prepare.schema';
import type { ResumeData } from './services/export.service';
import {
  IconTrash,
  IconFileText,
  IconSparkles,
  IconGrid,
  IconEdit,
  IconDownload,
} from '../pipeline/ui/Icons';
import { ArrowLeft } from 'phosphor-solid';
import { ResumeBuilderHub } from './components/ResumeBuilderHub';
import { ExperienceBulletWizard } from './components/ExperienceBulletWizard';
import { SkillsWizard } from './components/SkillsWizard';
import {
  mutationService,
  prepareMutationRequest,
  type MutationResponse,
} from './services/mutation.service';
import { JobTitlePanel } from './components/JobTitlePanel';
import { roleMutationService, prepareRoleMutationRequest } from './services/role-mutation.service';
import type { OnetOccupationSkills } from '../../../services/onet';
// v1.2.0: mutationActions is now hosted by the IDB-backed store.
// Legacy `./store` was deleted in this release.
import {
  mutationActions,
  startPrepareStorePersistence,
  startPrepareAutoSnapshot,
  startPrepareMutationPersistence,
  startPrepareStoreSync,
} from './store-idb';
// TODO: Extract usage-tracker to @shared/* workspace package
import { recordMutationUsage } from '../../../lib/usage-tracker';
import { CoverLetterPanel } from './components/CoverLetterPanel';
import { SuccessModal } from './components/SuccessModal';
import {
  coverLetterService,
  prepareCoverLetterRequest,
  type CoverLetterResponse,
} from './services/cover-letter.service';
import { exportService, type ExportFormat } from './services/export.service';
import { logger } from '@shared/auth'
import { useMobile } from '../lib/use-mobile';
import { preloadWasm, WasmModule } from '@shared/wasm'
import { MobileDrawerNavItem } from '../lib/mobile-menu-context';
import { MobileLayout } from '../lib/MobileLayout';
import { calmTokens } from '@/theme/calm-tokens';
import { PillTabs } from '@/components/tenure/ui/PillTabs';
import { GapAnalysisView } from './components/GapAnalysisView';
import { ResumeSessionPrompt } from './components/ResumeSessionPrompt';
import type { WizardSession } from '@/schemas/tenure';
import { analyzeGap, type GapAnalysis } from './services/gap-analyzer.service';
import { extractKeywords } from './services/keyword-extraction.service';
import { parseRequirements } from './services/requirement-parser.service';
import { RequirementQualificationView } from './components/RequirementQualificationView';
import {
  buildEnrichmentSession,
  applyEnrichmentToMasterResume,
  updateGapStatus,
} from './services/enrichment.service';
import type { EnrichmentSession, EnrichmentGap } from '../../../schemas/tenure/prepare.schema';
import type { ExtractedKeywords } from './services/keyword-extraction.service';

interface PrepareAppProps {
  currentTheme: () => ExtendedTheme;
  riasecScores?: { code: string; score: number; label: string }[];
  /** Callback to open profile sidebar (from TenureApp) */
  onOpenProfile?: () => void;
  /** Callback to open settings sidebar (from TenureApp) */
  onOpenSettings?: () => void;
}

type ViewMode = 'builder' | 'editor' | 'wizard' | 'repository';
type WizardMode = 'job-description' | 'job-title' | null;

// Prepare section mobile nav items
const PREPARE_NAV_ITEMS: MobileDrawerNavItem[] = [
  {
    id: 'builder',
    label: 'Resume Optimizer',
    icon: IconFileText,
    ariaLabel: 'Resume Optimizer - Dashboard and overview',
  },
  {
    id: 'editor',
    label: 'Resume Editor',
    icon: IconEdit,
    ariaLabel: 'Resume Editor - Edit resume sections',
  },
  {
    id: 'wizard',
    label: 'Resume Wizard',
    icon: IconSparkles,
    ariaLabel: 'Resume Wizard - AI-powered resume tailoring',
  },
  {
    id: 'repository',
    label: 'Resume Repository',
    icon: IconGrid,
    ariaLabel: 'Resume Repository - Manage resume variants',
  },
];

export const PrepareApp: Component<PrepareAppProps> = (props) => {
  // Start persistence & sync effects only while Prepare is mounted (v1.2.3)
  let disposePersistence: (() => void) | undefined;
  let disposeSnapshot: (() => void) | undefined;
  let disposeMutationPersistence: (() => void) | undefined;
  let disposeSync: (() => void) | undefined;

  onMount(() => {
    prepareStore.init();

    disposePersistence = startPrepareStorePersistence();
    disposeSnapshot = startPrepareAutoSnapshot();
    disposeMutationPersistence = startPrepareMutationPersistence();
    disposeSync = startPrepareStoreSync();

    onCleanup(() => {
      disposePersistence?.();
      disposeSnapshot?.();
      disposeMutationPersistence?.();
      disposeSync?.();
    });
  });

  const theme = () => props.currentTheme();
  const isMobile = useMobile();

  const [viewMode, setViewMode] = createSignal<ViewMode>('builder');
  const [wizardMode, setWizardMode] = createSignal<WizardMode>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);

  // Modal state signals
  const [showExperienceEditor, setShowExperienceEditor] = createSignal(false);
  const [showEducationEditor, setShowEducationEditor] = createSignal(false);
  const [editingExperience, setEditingExperience] = createSignal<WorkExperience | undefined>();
  const [editingEducation, setEditingEducation] = createSignal<Education | undefined>();

  // Summary editing state
  const [showSummaryEditor, setShowSummaryEditor] = createSignal(false);
  const [showSummaryWizard, setShowSummaryWizard] = createSignal(false);
  const [showPaywall, setShowPaywall] = createSignal(false);

  // Experience bullet wizard state
  const [experienceWizardId, setExperienceWizardId] = createSignal<string | null>(null);
  const [showSkillsWizard, setShowSkillsWizard] = createSignal(false);

  // Mutation state
  const [isMutating, setIsMutating] = createSignal(false);
  const [mutationResult, setMutationResult] = createSignal<MutationResponse | null>(null);
  const [mutationError, setMutationError] = createSignal<string | null>(null);

  // Cover letter state
  const [showCoverLetter, setShowCoverLetter] = createSignal(false);
  const [coverLetterResult, setCoverLetterResult] = createSignal<CoverLetterResponse | null>(null);
  const [coverLetterError, setCoverLetterError] = createSignal<string | null>(null);
  const [isGeneratingCoverLetter, setIsGeneratingCoverLetter] = createSignal(false);

  // Track current mutation context for cover letter
  const [currentMutationContext, setCurrentMutationContext] = createSignal<{
    targetRole?: string;
    targetCompany?: string;
    jobDescription?: string;
    occupationTitle?: string;
    occupationData?: { skills: { name: string }[]; tasks: string[] };
  } | null>(null);

  // Success modal state
  const [successModal, setSuccessModal] = createSignal<{
    isOpen: boolean;
    title: string;
    message: string;
    primaryAction?: { label: string; onClick: () => void };
    secondaryAction?: { label: string; onClick: () => void };
  }>({ isOpen: false, title: '', message: '' });

  // Export modal state
  const [showExportModal, setShowExportModal] = createSignal(false);
  const [exportTarget, setExportTarget] = createSignal<'master' | ResumeVariant | null>(null);
  const [isExporting, setIsExporting] = createSignal(false);

  // Gap analysis state (Resume Wizard enhanced flow)
  const [gapAnalysisResult, setGapAnalysisResult] = createSignal<GapAnalysis | null>(null);
  const [gapAnalysisJobData, setGapAnalysisJobData] = createSignal<{
    jobDescription: string;
    targetRole?: string;
    targetCompany?: string;
    url?: string;
  } | null>(null);
  const [gapAnalysisKeywords, setGapAnalysisKeywords] = createSignal<ExtractedKeywords | null>(
    null
  );
  const [enrichmentSession, setEnrichmentSession] = createSignal<EnrichmentSession | null>(null);

  // Wizard session persistence
  const [showResumePrompt, setShowResumePrompt] = createSignal(false);
  const [pendingWizardSession, setPendingWizardSession] = createSignal<WizardSession | null>(null);

  // Ephemeral export content configuration
  interface ExportExpConfig {
    experienceId: string;
    isIncluded: boolean;
    includeDescription: boolean;
    includeBullets: boolean;
    includeAchievements: boolean;
  }

  // Preload WASM text processing module in background
  createEffect(() => {
    preloadWasm([WasmModule.Text]);
  });

  // Check for active wizard session on mount/wizard view entry
  createEffect(() => {
    if (viewMode() === 'wizard' && !wizardMode() && !isMutating()) {
      const session = prepareStore.getWizardSession();
      if (session && prepareStore.hasActiveWizardSession()) {
        setPendingWizardSession(session);
        setShowResumePrompt(true);
      } else {
        setShowResumePrompt(false);
        setPendingWizardSession(null);
      }
    } else {
      setShowResumePrompt(false);
    }
  });

  const [exportGlobalConfig, setExportGlobalConfig] = createSignal({
    includeContact: true,
    includeSummary: true,
    includeSkills: true,
    includeEducation: true,
    includeCertifications: true,
  });

  const [exportExpConfig, setExportExpConfig] = createSignal<ExportExpConfig[]>([]);

  const getMasterExp = (expId: string) =>
    masterResume()?.parsedSections.experience.find((e) => e.id === expId);

  const openExportModal = (target: 'master' | ResumeVariant) => {
    const master = masterResume();
    if (!master) return;

    setExportTarget(target);

    // Build initial per-experience config: everything included
    const expConfig: ExportExpConfig[] = master.parsedSections.experience.map((exp) => {
      let isIncluded = true;
      let includeDescription = true;
      let includeBullets = true;
      let includeAchievements = true;

      if (target !== 'master') {
        const inc = target.includedExperiences.find((e) => e.experienceId === exp.id);
        if (inc) {
          isIncluded = inc.isIncluded !== false;
          includeDescription = inc.includeDescription !== false;
          includeBullets = inc.includeBullets !== false;
          includeAchievements = inc.includeAchievements !== false;
          // Backward compat: old variants with selectedBulletIndices means bullets were filtered
          interface LegacyVariantExperience extends VariantExperience {
            selectedBulletIndices?: number[];
            selectedAchievementIndices?: number[];
          }
          const legacyInc = inc as LegacyVariantExperience;
          if (
            'selectedBulletIndices' in legacyInc &&
            Array.isArray(legacyInc.selectedBulletIndices)
          ) {
            includeBullets = legacyInc.selectedBulletIndices.length > 0;
          }
          if (
            'selectedAchievementIndices' in legacyInc &&
            Array.isArray(legacyInc.selectedAchievementIndices)
          ) {
            includeAchievements = legacyInc.selectedAchievementIndices.length > 0;
          }
        }
      }

      return {
        experienceId: exp.id,
        isIncluded,
        includeDescription,
        includeBullets,
        includeAchievements,
      };
    });

    setExportGlobalConfig({
      includeContact: true,
      includeSummary: true,
      includeSkills: true,
      includeEducation: true,
      includeCertifications: true,
    });
    setExportExpConfig(expConfig);
    setShowExportModal(true);
  };

  const closeSuccessModal = () => setSuccessModal({ isOpen: false, title: '', message: '' });

  const hasMasterResume = () => prepareStore.hasMasterResume();
  const masterResume = () => prepareStore.state.masterResume;

  const handleParseComplete = () => {
    prepareStore.setWizardStep('parse-review');
  };

  const handleDeleteResume = () => {
    prepareStore.resetAll();
    setShowDeleteConfirm(false);
  };

  // Experience handlers
  const handleAddExperience = () => {
    setEditingExperience(undefined);
    setShowExperienceEditor(true);
  };

  const handleEditExperience = (exp: WorkExperience) => {
    setEditingExperience(exp);
    setShowExperienceEditor(true);
  };

  const handleDeleteExperience = (id: string) => {
    prepareStore.removeExperience(id);
  };

  const handleReorderExperiences = (ids: string[]) => {
    prepareStore.reorderExperiences(ids);
  };

  const handleSaveExperience = (exp: Omit<WorkExperience, 'id'>) => {
    if (editingExperience()) {
      prepareStore.updateExperience(editingExperience()!.id, exp);
    } else {
      prepareStore.addExperience(exp);
    }
    setShowExperienceEditor(false);
  };

  // Education handlers
  const handleAddEducation = () => {
    setEditingEducation(undefined);
    setShowEducationEditor(true);
  };

  const handleEditEducation = (edu: Education) => {
    setEditingEducation(edu);
    setShowEducationEditor(true);
  };

  const handleDeleteEducation = (id: string) => {
    prepareStore.removeEducation(id);
  };

  const handleReorderEducation = (ids: string[]) => {
    prepareStore.reorderEducation(ids);
  };

  // Summary handlers
  const handleEditSummary = () => {
    setShowSummaryWizard(true);
  };

  const handleAddSummary = () => {
    setShowSummaryWizard(true);
  };

  const handleManualEdit = () => {
    setShowSummaryWizard(false);
    setShowSummaryEditor(true);
  };

  const handleSaveSummary = (summary: string) => {
    prepareStore.setSummary(summary);
    setShowSummaryEditor(false);
  };

  const handleGeneratedSummary = (summary: string) => {
    prepareStore.setSummary(summary);
    setShowSummaryWizard(false);
  };

  // Resume Builder Hub handlers
  const handleLaunchSummaryWizard = () => {
    setShowSummaryWizard(true);
  };

  const handleLaunchExperienceWizard = (experienceId: string) => {
    setExperienceWizardId(experienceId);
  };

  const handleLaunchSkillsWizard = () => {
    setShowSkillsWizard(true);
  };

  const handleSaveExperienceBullets = (bullets: string[]) => {
    const expId = experienceWizardId();
    if (expId && prepareStore.state.masterResume) {
      prepareStore.updateExperience(expId, { bulletPoints: bullets });
    }
    setExperienceWizardId(null);
  };

  const handleSaveSkills = (skills: {
    technical: string[];
    soft: string[];
    tools: string[];
    priority: string[];
  }) => {
    if (prepareStore.state.masterResume) {
      // Combine all skills and update
      const allSkills = [...skills.technical, ...skills.soft, ...skills.tools];
      prepareStore.updateSkills(allSkills);
    }
    setShowSkillsWizard(false);
  };

  const handleSaveEducation = (edu: Omit<Education, 'id'>) => {
    if (editingEducation()) {
      prepareStore.updateEducation(editingEducation()!.id, edu);
    } else {
      prepareStore.addEducation(edu);
    }
    setShowEducationEditor(false);
  };

  // Wizard mode selection
  const handleSelectWizardMode = (mode: 'job-description' | 'job-title') => {
    setWizardMode(mode);
  };

  const handleBackToModeSelector = () => {
    setWizardMode(null);
    setGapAnalysisResult(null);
    setGapAnalysisJobData(null);
    setGapAnalysisKeywords(null);
    setMutationResult(null);
    setEnrichmentSession(null);
    setShowResumePrompt(false);
    // Don't clear session here - let user resume later
  };

  // Gap analysis handler — client-side only, FREE
  const handleAnalyzeGap = async (params: {
    jobDescription: string;
    targetRole?: string;
    targetCompany?: string;
    url?: string;
  }) => {
    const resume = masterResume();
    if (!resume) return;

    // Save to wizard session for persistence
    saveWizardSessionProgress({
      jobDescription: params.jobDescription,
      jobUrl: params.url,
      targetRole: params.targetRole,
      targetCompany: params.targetCompany,
      currentWizardStep: 'analyzing',
    });

    setIsMutating(true);
    setMutationError(null);
    setMutationResult(null);
    setGapAnalysisKeywords(null);
    setGapAnalysisResult(null);

    try {
      // Step 1: Extract keywords from JD (client-side, free)
      const jdKeywords = await extractKeywords(params.jobDescription, { minLength: 3 });

      // Step 2: Build ExtractedKeywords from resume
      const resumeKeywords: ExtractedKeywords = {
        skills: resume.extractedKeywords.technical,
        knowledge: resume.extractedKeywords.soft,
        tools: resume.extractedKeywords.tools,
        requirements: [],
        mustHaves: [],
        shouldHaves: [],
        raw: [],
      };

      // Step 3: Run gap analysis (client-side, free)
      const analysis = analyzeGap(resumeKeywords, jdKeywords, params.jobDescription);

      // Step 4: Sentence-level requirement parsing (client-side, free)
      const resumeKwForParser = {
        skills: resume.extractedKeywords.technical,
        tools: resume.extractedKeywords.tools,
      };
      const parsedReqs = await parseRequirements(params.jobDescription, resumeKwForParser);
      analysis.parsedRequirements = parsedReqs;

      setGapAnalysisResult(analysis);
      setGapAnalysisKeywords(jdKeywords);
      setGapAnalysisJobData(params);
    } catch (error: unknown) {
      logger.resume.error('Gap analysis failed:', error);
      setMutationError(
        error instanceof Error
          ? error.message
          : 'Failed to analyze job description against your resume'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleMutateWithStrategy = async (strategy?: 'standard' | 'cv' | 'force') => {
    const resume = masterResume();
    const jobData = gapAnalysisJobData();
    const enrichment = enrichmentSession();
    if (!resume || !jobData) return;

    const effectiveStrategy = strategy || enrichment?.strategy || 'standard';

    saveWizardSessionProgress({
      currentWizardStep: 'analyzing',
    });

    setIsMutating(true);
    setMutationError(null);
    setMutationResult(null);

    try {
      // If user enriched their resume, apply enrichment before sending to AI
      const resumeToMutate = enrichment
        ? applyEnrichmentToMasterResume(resume, enrichment)
        : resume;

      const request = prepareMutationRequest(resumeToMutate, jobData.jobDescription, {
        targetRole: jobData.targetRole,
        targetCompany: jobData.targetCompany,
        strategy: effectiveStrategy,
      });

      const result = await mutationService.mutateResume(request);
      setMutationResult(result);
      mutationActions.setCurrentMutation(result);
      saveWizardSessionProgress({
        mutationResult: result,
        currentWizardStep: 'results',
      });
      recordMutationUsage(jobData.targetRole);

      setCurrentMutationContext({
        targetRole: jobData.targetRole,
        targetCompany: jobData.targetCompany,
        jobDescription: jobData.jobDescription,
      });

      mutationActions.addToMutationHistory({
        timestamp: new Date(),
        targetRole: jobData.targetRole,
        targetCompany: jobData.targetCompany,
        jobDescription: jobData.jobDescription,
        matchScoreBefore: result.analysis.matchScoreBefore,
        matchScoreAfter: result.analysis.matchScoreAfter,
      });
    } catch (error: unknown) {
      logger.resume.error('Tailoring failed:', error);
      const userMessage =
        (error as { getUserMessage?: () => string }).getUserMessage?.() ||
        (error instanceof Error ? error.message : 'Failed to tailor resume');
      setMutationError(userMessage);
    } finally {
      setIsMutating(false);
    }
  };

  const handleBackFromGapAnalysis = () => {
    setGapAnalysisResult(null);
  };

  const handleContinueFromGapAnalysis = () => {
    const resume = masterResume();
    const analysis = gapAnalysisResult();
    const reqs = gapAnalysisResult()?.parsedRequirements;
    if (!resume || !analysis) return;

    const session = buildEnrichmentSession(analysis, reqs || [], resume);
    setEnrichmentSession(session);
    saveWizardSessionProgress({
      currentWizardStep: 'qualifying',
      enrichmentSession: session,
    });
  };

  const handleUpdateGap = (
    gapId: string,
    status: EnrichmentGap['status'],
    userAnswer?: string,
    enrichmentTarget?: EnrichmentGap['enrichmentTarget']
  ) => {
    const session = enrichmentSession();
    if (!session) return;
    const updated = updateGapStatus(session, gapId, status, userAnswer, enrichmentTarget);
    setEnrichmentSession(updated);
    saveWizardSessionProgress({
      enrichmentSession: updated,
    });
  };

  const handleSetEnrichmentStrategy = (strategy: 'standard' | 'cv' | 'force') => {
    const session = enrichmentSession();
    if (!session) return;
    const updated = { ...session, strategy, updatedAt: new Date() };
    setEnrichmentSession(updated);
    saveWizardSessionProgress({
      enrichmentSession: updated,
    });
  };

  const handleBackFromQualification = () => {
    setEnrichmentSession(null);
    saveWizardSessionProgress({
      currentWizardStep: 'analyzing',
      enrichmentSession: undefined,
    });
  };

  // Wizard session handlers
  const handleResumeWizardSession = () => {
    const session = pendingWizardSession();
    if (!session) return;

    // Restore session state
    setGapAnalysisJobData({
      jobDescription: session.jobDescription,
      targetRole: session.targetRole,
      targetCompany: session.targetCompany,
      url: session.jobUrl,
    });

    // Restore keywords if available
    if (session.extractedKeywords) {
      setGapAnalysisKeywords({
        skills: session.extractedKeywords.skills,
        knowledge: session.extractedKeywords.knowledge ?? [],
        tools: session.extractedKeywords.tools,
        requirements: session.extractedKeywords.requirements ?? [],
        mustHaves: session.extractedKeywords.mustHaves,
        shouldHaves: session.extractedKeywords.shouldHaves,
        raw: session.extractedKeywords.raw ?? [],
      });
    }

    // Navigate to appropriate step
    setWizardMode('job-description');

    // If results were ready, restore them
    if (session.mutationResult && session.currentWizardStep === 'results') {
      setMutationResult(session.mutationResult);
      setCurrentMutationContext({
        targetRole: session.targetRole,
        targetCompany: session.targetCompany,
        jobDescription: session.jobDescription,
      });
    }

    // Restore enrichment session if available
    if (session.enrichmentSession && session.currentWizardStep === 'qualifying') {
      setEnrichmentSession(session.enrichmentSession);
    }

    setShowResumePrompt(false);
    setPendingWizardSession(null);
  };

  const handleDiscardWizardSession = () => {
    prepareStore.clearWizardSession();
    setShowResumePrompt(false);
    setPendingWizardSession(null);
    // Clear any partially restored state
    setGapAnalysisJobData(null);
    setGapAnalysisKeywords(null);
    setGapAnalysisResult(null);
    setEnrichmentSession(null);
  };

  // Save wizard session helper
  const saveWizardSessionProgress = (updates: Partial<WizardSession>) => {
    prepareStore.saveWizardSession(updates);
  };

  // Role-based mutation handler
  const handleRoleMutate = async (params: {
    occupationCode: string;
    occupationTitle: string;
    occupationData: OnetOccupationSkills;
    strategy: 'standard' | 'cv' | 'force';
  }) => {
    const resume = masterResume();
    if (!resume) return;

    setIsMutating(true);
    setMutationError(null);
    setMutationResult(null);

    try {
      const request = prepareRoleMutationRequest(
        resume,
        params.occupationCode,
        params.occupationTitle,
        params.occupationData,
        { strategy: params.strategy }
      );

      const result = await roleMutationService.mutateByRole(request);

      // Convert role mutation response to match MutationResponse format for ResultsView
      const convertedResult: MutationResponse = {
        success: true,
        analysis: {
          jdKeywords: {
            skills: result.analysis.requiredSkills,
            knowledge: result.analysis.requiredKnowledge,
            tools: [],
            requirements: [],
          },
          matchedKeywords: result.analysis.matchedSkills,
          missingKeywords: result.analysis.missingSkills,
          matchScoreBefore: result.analysis.matchScoreBefore,
          matchScoreAfter: result.analysis.matchScoreAfter,
        },
        mutations: {
          summary:
            result.mutations.originalSummary && result.mutations.suggestedSummary
              ? {
                  original: result.mutations.originalSummary,
                  mutated: result.mutations.suggestedSummary,
                  reason: 'Tailored for target role',
                }
              : null,
          experiences: result.mutations.bulletChanges.reduce(
            (acc, change) => {
              const existing = acc.find((e) => e.experienceId === change.experienceId);
              if (existing) {
                existing.bullets.push({
                  original: change.original,
                  mutated: change.suggested,
                  keywordsAdded: [],
                  reason: `Relevance score: ${change.relevanceScore}`,
                });
              } else {
                acc.push({
                  experienceId: change.experienceId,
                  bullets: [
                    {
                      original: change.original,
                      mutated: change.suggested,
                      keywordsAdded: [],
                      reason: `Relevance score: ${change.relevanceScore}`,
                    },
                  ],
                });
              }
              return acc;
            },
            [] as {
              experienceId: string;
              bullets: {
                original: string;
                mutated: string;
                keywordsAdded: string[];
                reason: string;
              }[];
            }[]
          ),
          skillsToAdd: result.mutations.skillsToAdd,
          skillsReordered: result.mutations.skillsReordered,
        },
        processingTime: result.metadata.processingTime,
        aiTokensUsed: result.metadata.tokensUsed.total,
      };

      setMutationResult(convertedResult);
      mutationActions.setCurrentMutation(convertedResult);

      recordMutationUsage(params.occupationTitle);

      // Save context for potential cover letter generation
      setCurrentMutationContext({
        targetRole: params.occupationTitle,
        occupationTitle: params.occupationTitle,
        occupationData: params.occupationData,
      });

      mutationActions.addToMutationHistory({
        timestamp: new Date(),
        targetRole: params.occupationTitle,
        targetCompany: undefined,
        jobDescription: `Role-based: ${params.occupationTitle} (${params.occupationCode})`,
        matchScoreBefore: result.analysis.matchScoreBefore,
        matchScoreAfter: result.analysis.matchScoreAfter,
      });
    } catch (error: unknown) {
      logger.resume.error('Role mutation failed:', error);
      const userMessage =
        (error as { getUserMessage?: () => string }).getUserMessage?.() ||
        (error instanceof Error ? error.message : 'Failed to create resume variant');
      setMutationError(userMessage);
    } finally {
      setIsMutating(false);
    }
  };

  const handleApplyChanges = (filteredMutation: MutationResponse) => {
    mutationActions.applyMutationToMaster(filteredMutation);
    setSuccessModal({
      isOpen: true,
      title: 'Changes Applied!',
      message: 'All accepted changes have been applied to your master resume.',
      primaryAction: {
        label: 'Continue Editing',
        onClick: () => {
          closeSuccessModal();
          handleCloseMutationResults();
          prepareStore.clearWizardSession();
          setViewMode('builder');
        },
      },
      secondaryAction: {
        label: 'Back to Wizard',
        onClick: () => {
          closeSuccessModal();
          prepareStore.clearWizardSession();
        },
      },
    });
  };

  const handleSaveAsVariant = (name: string, filteredMutation: MutationResponse) => {
    mutationActions.createVariantFromMutation(
      filteredMutation,
      name,
      filteredMutation.analysis.jdKeywords.skills[0] // Use first skill as target role
    );

    setSuccessModal({
      isOpen: true,
      title: 'Variant Saved!',
      message: `Your tailored resume has been saved as "${name}". You can view and manage it in the Repository.`,
      primaryAction: {
        label: 'View Repository',
        onClick: () => {
          closeSuccessModal();
          prepareStore.clearWizardSession();
          setViewMode('repository');
        },
      },
      secondaryAction: {
        label: 'Create Another',
        onClick: () => {
          closeSuccessModal();
          handleCloseMutationResults();
          prepareStore.clearWizardSession();
        },
      },
    });
  };

  const handleCloseMutationResults = () => {
    setMutationResult(null);
    mutationActions.clearCurrentMutation();
    // Clear wizard session on completion
    prepareStore.clearWizardSession();
    setEnrichmentSession(null);
  };

  const handleGenerateCoverLetter = async (params: {
    targetCompany: string;
    targetRole: string;
    hiringManagerName?: string;
    tone: 'professional' | 'enthusiastic' | 'formal' | 'conversational';
    length: 'short' | 'medium' | 'long';
    keyPoints: string[];
  }) => {
    const resume = masterResume();
    const context = currentMutationContext();
    if (!resume || !context) return;

    setIsGeneratingCoverLetter(true);
    setCoverLetterError(null);
    setCoverLetterResult(null);

    try {
      const request = prepareCoverLetterRequest(resume, {
        targetCompany: params.targetCompany,
        targetRole: params.targetRole,
        applicantName: resume.parsedSections.personalInfo?.name,
        jobDescription: context.jobDescription,
        occupationTitle: context.occupationTitle,
        occupationData: context.occupationData,
        hiringManagerName: params.hiringManagerName,
        tone: params.tone,
        length: params.length,
        keyPoints: params.keyPoints,
      });

      const result = await coverLetterService.generateCoverLetter(request);
      setCoverLetterResult(result);
    } catch (error: unknown) {
      logger.resume.error('Cover letter generation failed:', error);
      const userMessage =
        (error as { getUserMessage?: () => string }).getUserMessage?.() ||
        (error instanceof Error ? error.message : 'Failed to generate cover letter');
      setCoverLetterError(userMessage);
    } finally {
      setIsGeneratingCoverLetter(false);
    }
  };

  const handleCloseCoverLetter = () => {
    setShowCoverLetter(false);
    setCoverLetterResult(null);
    setCoverLetterError(null);
  };

  const handleExport = async (format: ExportFormat) => {
    const target = exportTarget();
    const master = masterResume();
    const globalCfg = exportGlobalConfig();
    const expCfg = exportExpConfig();
    if (!target || !master) return;

    setIsExporting(true);
    try {
      // Build experiences from export config
      const experiences = expCfg
        .filter((c) => c.isIncluded)
        .map((c) => {
          const exp = getMasterExp(c.experienceId);
          if (!exp) return null;

          const bullets = c.includeBullets !== false ? exp.bulletPoints || [] : [];
          const achievements = c.includeAchievements !== false ? exp.achievements || [] : [];

          return {
            company: exp.company,
            title: exp.title,
            startDate: exp.startDate
              ? new Date(exp.startDate).toLocaleDateString('en-US', {
                  month: 'short',
                  year: 'numeric',
                })
              : '',
            endDate: exp.endDate
              ? new Date(exp.endDate).toLocaleDateString('en-US', {
                  month: 'short',
                  year: 'numeric',
                })
              : 'Present',
            location: exp.location,
            description: c.includeDescription ? exp.description : undefined,
            bullets,
            achievements,
          };
        })
        .filter(Boolean) as ResumeData['experiences'];

      const contact = master.parsedSections.contact;
      const personal = master.parsedSections.personalInfo;

      const data: ResumeData = {
        name: globalCfg.includeContact ? personal?.name : undefined,
        title: globalCfg.includeContact ? personal?.title : undefined,
        email: globalCfg.includeContact ? contact?.email : undefined,
        phone: globalCfg.includeContact ? contact?.phone : undefined,
        location: globalCfg.includeContact ? contact?.address : undefined,
        linkedin: globalCfg.includeContact ? contact?.linkedin : undefined,
        github: globalCfg.includeContact ? contact?.github : undefined,
        portfolio: globalCfg.includeContact ? contact?.portfolio : undefined,
        summary: globalCfg.includeSummary
          ? target !== 'master'
            ? target.customSummary || target.aiGeneratedSummary || master.parsedSections.summary
            : master.parsedSections.summary
          : undefined,
        experiences,
        education: globalCfg.includeEducation
          ? master.parsedSections.education.map((edu) => ({
              institution: edu.institution,
              degree: edu.degree,
              field: edu.field,
              graduationDate: edu.graduationDate
                ? new Date(edu.graduationDate).toLocaleDateString('en-US', {
                    month: 'short',
                    year: 'numeric',
                  })
                : '',
              gpa: edu.gpa?.toString(),
            }))
          : [],
        skills: globalCfg.includeSkills
          ? target !== 'master'
            ? target.includedSkills
            : master.parsedSections.skills
          : [],
        certifications: globalCfg.includeCertifications ? master.parsedSections.certifications : [],
      };

      await exportService.exportData(data, { format });
      setShowExportModal(false);
      setExportTarget(null);
      setExportExpConfig([]);
    } catch (error: unknown) {
      logger.resume.error('Export failed:', error);
      setSuccessModal({
        isOpen: true,
        title: 'Export Failed',
        message: error instanceof Error ? error.message : 'Failed to export resume',
        primaryAction: {
          label: 'Close',
          onClick: closeSuccessModal,
        },
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <MobileLayout
      title="Prepare"
      theme={theme}
      drawerProps={{
        appName: 'Prepare',
        navItems: hasMasterResume()
          ? PREPARE_NAV_ITEMS
          : PREPARE_NAV_ITEMS.filter((item) => item.id === 'builder' || item.id === 'editor'),
        currentSection: viewMode(),
        onNavigate: (sectionId: string) => {
          setViewMode(sectionId as ViewMode);
          if (sectionId === 'wizard') {
            setWizardMode(null);
          }
        },
        basePath: '/tenure/prepare',
        currentTenureApp: 'prepare',
        onProfileClick: props.onOpenProfile,
        onSettingsClick: props.onOpenSettings,
      }}
      maxWidth="1200px"
      minHeight="calc(100vh - 200px)"
      edgeToEdge
    >
      {/* Tab Navigation - Desktop only */}
      <Show when={hasMasterResume() && !isMobile()}>
        <div
          data-onboarding-id="tenure-prepare-tabs"
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
            'margin-bottom': '24px',
            gap: '16px',
          }}
        >
          <PillTabs
            tabs={PREPARE_NAV_ITEMS.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
            }))}
            activeTab={viewMode()}
            onTabChange={(id) => {
              setViewMode(id as ViewMode);
              if (id === 'wizard') setWizardMode(null);
            }}
            theme={{
              activeGradient: theme().gradients.primary,
              activeTextColor: theme().colors.textOnPrimary,
              inactiveTextColor: theme().colors.textMuted,
              disabledTextColor: theme().colors.textMuted,
              borderColor: theme().colors.border,
              surfaceColor: calmTokens.colors.surfaceLight,
              fontFamily: theme().fonts.body,
            }}
          />

          {/* Export Resume Button */}
          <button
            onClick={() => {
              openExportModal('master');
            }}
            style={{
              padding: '12px 20px',
              background: `${theme().colors.primary}15`,
              border: `1px solid ${theme().colors.primary}`,
              'border-radius': '10px',
              color: theme().colors.primary,
              cursor: 'pointer',
              'font-size': '14px',
              'font-weight': '600',
              'font-family': theme().fonts.body,
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = `${theme().colors.primary}30`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = `${theme().colors.primary}15`;
            }}
          >
            <IconDownload size={16} />
            Export Resume
          </button>
        </div>
      </Show>

      {/* Main Content */}

      {/* WIZARD VIEW */}
      <Show when={viewMode() === 'wizard'}>
        <Show when={isMutating()}>
          <MutationProgress currentTheme={theme} />
        </Show>

        <Show when={!isMutating() && !wizardMode()}>
          <div data-onboarding-id="tenure-prepare-wizard">
            <Show when={showResumePrompt() && pendingWizardSession()}>
              <ResumeSessionPrompt
                session={pendingWizardSession()!}
                onResume={handleResumeWizardSession}
                onDiscard={handleDiscardWizardSession}
                currentTheme={theme}
              />
            </Show>
            <WizardModeSelector
              onSelectMode={handleSelectWizardMode}
              currentTheme={theme}
              riasecScores={props.riasecScores}
            />
          </div>
        </Show>

        <Show when={!isMutating() && wizardMode() && !gapAnalysisResult() && !mutationResult()}>
          <div>
            <button
              onClick={handleBackToModeSelector}
              style={{
                'margin-bottom': '24px',
                padding: '8px 16px',
                background: 'transparent',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '8px',
                color: theme().colors.text,
                cursor: 'pointer',
                'font-size': '14px',
                'font-family': theme().fonts.body,
              }}
            >
              <ArrowLeft width={16} height={16} /> Back to Mode Selection
            </button>

            <Show when={wizardMode() === 'job-description'}>
              <MutationPanel
                onAnalyzeGap={handleAnalyzeGap}
                isLoading={isMutating()}
                currentTheme={theme}
                onSessionUpdate={saveWizardSessionProgress}
              />
            </Show>

            <Show when={wizardMode() === 'job-title'}>
              <JobTitlePanel
                onMutate={handleRoleMutate}
                isLoading={isMutating()}
                riasecScores={props.riasecScores}
                currentTheme={theme}
              />
            </Show>
          </div>
        </Show>

        <Show
          when={!isMutating() && gapAnalysisResult() && !enrichmentSession() && !mutationResult()}
        >
          <GapAnalysisView
            gapAnalysis={gapAnalysisResult()!}
            jobDescription={gapAnalysisJobData()?.jobDescription || ''}
            jobTitle={gapAnalysisJobData()?.targetRole}
            companyName={gapAnalysisJobData()?.targetCompany}
            mustHaves={gapAnalysisKeywords()?.mustHaves || []}
            shouldHaves={gapAnalysisKeywords()?.shouldHaves || []}
            parsedRequirements={gapAnalysisResult()?.parsedRequirements}
            onContinue={handleContinueFromGapAnalysis}
            onBack={handleBackFromGapAnalysis}
            isLoading={isMutating()}
            currentTheme={theme}
          />
        </Show>

        <Show when={!isMutating() && enrichmentSession() && !mutationResult() && masterResume()}>
          <RequirementQualificationView
            enrichmentSession={enrichmentSession()!}
            gapAnalysis={gapAnalysisResult()!}
            masterResume={masterResume()!}
            jobTitle={gapAnalysisJobData()?.targetRole}
            companyName={gapAnalysisJobData()?.targetCompany}
            onUpdateGap={handleUpdateGap}
            onSetStrategy={handleSetEnrichmentStrategy}
            onTailor={() => handleMutateWithStrategy()}
            onBack={handleBackFromQualification}
            isLoading={isMutating()}
            currentTheme={theme}
          />
        </Show>

        <Show when={!isMutating() && mutationResult()}>
          <Show when={!showCoverLetter()}>
            <TrackChangesDiffView
              mutation={mutationResult()!}
              onApply={handleApplyChanges}
              onSaveAsVariant={handleSaveAsVariant}
              onClose={handleCloseMutationResults}
              currentTheme={theme}
            />

            {/* Cover Letter Button - Show below mutation results */}
            <div
              style={{
                'margin-top': '24px',
                padding: '20px',
                background: calmTokens.colors.surfaceLight,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '12px',
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'center',
              }}
            >
              <div>
                <h4
                  style={{
                    margin: '0 0 4px',
                    'font-size': '16px',
                    color: theme().colors.text,
                    'font-family': theme().fonts.heading,
                  }}
                >
                  Need a Cover Letter?
                </h4>
                <p
                  style={{
                    margin: 0,
                    'font-size': '14px',
                    color: theme().colors.textMuted,
                  }}
                >
                  Generate a matching cover letter for this application (uses 1 extra credit)
                </p>
              </div>
              <button
                onClick={() => setShowCoverLetter(true)}
                style={{
                  padding: '12px 24px',
                  background: theme().gradients.primary,
                  border: 'none',
                  'border-radius': '10px',
                  color: theme().colors.textOnPrimary,
                  'font-size': '15px',
                  'font-weight': '600',
                  cursor: 'pointer',
                }}
              >
                Generate Cover Letter
              </button>
            </div>
          </Show>

          <Show when={showCoverLetter()}>
            <CoverLetterPanel
              targetCompany={currentMutationContext()?.targetCompany || ''}
              targetRole={currentMutationContext()?.targetRole || ''}
              jobDescription={currentMutationContext()?.jobDescription}
              occupationTitle={currentMutationContext()?.occupationTitle}
              occupationData={currentMutationContext()?.occupationData}
              onGenerate={handleGenerateCoverLetter}
              onClose={handleCloseCoverLetter}
              isLoading={isGeneratingCoverLetter()}
              result={coverLetterResult()}
              error={coverLetterError()}
              currentTheme={theme}
            />
          </Show>
        </Show>

        <Show when={mutationError()}>
          <div
            style={{
              padding: '24px',
              background: `${theme().colors.error}20`,
              border: `2px solid ${theme().colors.error}`,
              'border-radius': '16px',
              'text-align': 'center',
            }}
          >
            <h3 style={{ margin: '0 0 8px', color: theme().colors.error }}>Wizard Failed</h3>
            <p style={{ margin: 0, color: theme().colors.text }}>{mutationError()}</p>
            <button
              onClick={() => setMutationError(null)}
              style={{
                'margin-top': '16px',
                padding: '10px 20px',
                background: theme().colors.error,
                border: 'none',
                'border-radius': '8px',
                color: calmTokens.colors.text,
                cursor: 'pointer',
              }}
            >
              Try Again
            </button>
          </div>
        </Show>
      </Show>

      {/* BUILDER VIEW */}
      <Show when={viewMode() === 'builder'}>
        <Show
          when={hasMasterResume()}
          fallback={
            <div>
              {/* Step 1: Upload */}
              <div
                data-onboarding-id="tenure-prepare-upload"
                style={{
                  'margin-bottom': '32px',
                  padding: '24px',
                  background: calmTokens.colors.surfaceLight,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '16px',
                }}
              >
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': '20px',
                    color: theme().colors.text,
                    'font-family': theme().fonts.heading,
                  }}
                >
                  Step 1: Upload Your Resume
                </h3>
                <p
                  style={{
                    margin: '0 0 24px',
                    'font-size': '14px',
                    color: theme().colors.textMuted,
                  }}
                >
                  Let AI parse your existing resume or paste the text directly
                </p>
                <ResumeUploader onParseComplete={handleParseComplete} currentTheme={theme} />
              </div>

              {/* Or Build from Scratch */}
              <div
                style={{
                  padding: '24px',
                  background: calmTokens.colors.surfaceLight,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '16px',
                  'text-align': 'center',
                }}
              >
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': '18px',
                    color: theme().colors.text,
                    'font-family': theme().fonts.heading,
                  }}
                >
                  Or Start from Scratch
                </h3>
                <p
                  style={{
                    margin: '0 0 16px',
                    'font-size': '14px',
                    color: theme().colors.textMuted,
                  }}
                >
                  Build your resume step-by-step with our guided wizard
                </p>
                <button
                  onClick={() => {
                    const pipelineProfile = localStorage.getItem('tenure_pipeline_profile');
                    const userId = pipelineProfile
                      ? JSON.parse(pipelineProfile).id
                      : crypto.randomUUID();
                    prepareStore.createMasterResume(userId);
                    prepareStore.setHasManualEntry(true);
                    prepareStore.setWizardStep('experience');
                  }}
                  style={{
                    padding: '12px 32px',
                    background: theme().gradients.primary,
                    border: 'none',
                    'border-radius': '10px',
                    color: theme().colors.textOnPrimary,
                    'font-size': '15px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    'font-family': theme().fonts.body,
                  }}
                >
                  Start Building
                </button>
              </div>
            </div>
          }
        >
          {/* Resume Builder Hub - Dashboard */}
          <ResumeBuilderHub
            currentTheme={theme}
            masterResume={prepareStore.state.masterResume}
            onLaunchSummaryWizard={handleLaunchSummaryWizard}
            onLaunchExperienceWizard={handleLaunchExperienceWizard}
            onLaunchSkillsWizard={handleLaunchSkillsWizard}
            onLaunchAchievementsWizard={() => {}}
            onEditSection={(sectionId: string) => {
              if (sectionId === 'summary') {
                handleEditSummary();
              } else if (sectionId === 'experience') {
                handleAddExperience();
              } else if (sectionId === 'education') {
                handleAddEducation();
              } else if (sectionId === 'certifications') {
                setViewMode('editor');
              }
            }}
            onExport={() => {
              openExportModal('master');
            }}
          />
        </Show>
      </Show>

      {/* EDITOR VIEW */}
      <Show when={viewMode() === 'editor'}>
        <Show
          when={hasMasterResume()}
          fallback={
            <div
              style={{
                padding: '48px',
                'text-align': 'center',
                background: calmTokens.colors.surfaceLight,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '16px',
              }}
            >
              <h3
                style={{
                  margin: '0 0 8px',
                  'font-size': '20px',
                  color: theme().colors.text,
                  'font-family': theme().fonts.heading,
                }}
              >
                No Resume Yet
              </h3>
              <p
                style={{ margin: '0 0 16px', 'font-size': '14px', color: theme().colors.textMuted }}
              >
                Upload or build a resume in the Resume Optimizer tab to start editing.
              </p>
              <button
                onClick={() => setViewMode('builder')}
                style={{
                  padding: '12px 24px',
                  background: theme().gradients.primary,
                  border: 'none',
                  'border-radius': '10px',
                  color: theme().colors.textOnPrimary,
                  'font-size': '14px',
                  'font-weight': '600',
                  cursor: 'pointer',
                }}
              >
                Go to Resume Optimizer
              </button>
            </div>
          }
        >
          <ParseReviewPanel
            currentTheme={theme}
            onContinue={() => prepareStore.setWizardStep('experience')}
            onAddExperience={handleAddExperience}
            onEditExperience={handleEditExperience}
            onDeleteExperience={handleDeleteExperience}
            onReorderExperiences={handleReorderExperiences}
            onAddEducation={handleAddEducation}
            onEditEducation={handleEditEducation}
            onDeleteEducation={handleDeleteEducation}
            onReorderEducation={handleReorderEducation}
            onEditSummary={handleEditSummary}
            onAddSummary={handleAddSummary}
          />

          {/* Delete Resume - tucked away at bottom */}
          <div
            style={{
              'margin-top': '48px',
              'padding-top': '24px',
              'border-top': `1px solid ${theme().colors.border}`,
              display: 'flex',
              'justify-content': 'center',
            }}
          >
            <button
              onClick={() => setShowDeleteConfirm(true)}
              style={{
                background: 'transparent',
                border: 'none',
                color: theme().colors.textMuted,
                cursor: 'pointer',
                'font-size': '13px',
                'font-family': theme().fonts.body,
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = theme().colors.error;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = theme().colors.textMuted;
              }}
            >
              <IconTrash size={14} />
              Delete Resume
            </button>
          </div>
        </Show>
      </Show>

      {/* REPOSITORY VIEW */}
      <Show when={viewMode() === 'repository'}>
        <div data-onboarding-id="tenure-prepare-repository">
          <RepositoryView
            currentTheme={theme}
            onEditMaster={() => setViewMode('builder')}
            onWizardFromMaster={() => {
              setViewMode('wizard');
              setWizardMode(null);
            }}
            onWizardFromVariant={() => {
              setViewMode('wizard');
              setWizardMode(null);
            }}
            onEditVariant={() => setViewMode('builder')}
            onExport={(item) => {
              openExportModal(item);
            }}
          />
        </div>
      </Show>

      {/* Delete Confirmation Modal */}
      <Show when={showDeleteConfirm()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: calmTokens.colors.scrim,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'z-index': 1000,
            padding: '20px',
          }}
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            style={{
              background: theme().colors.background,
              border: `2px solid ${theme().colors.error}`,
              'border-radius': '16px',
              padding: '32px',
              'max-width': '500px',
              width: '100%',
              'box-shadow': calmTokens.shadows.xl,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '12px',
                'margin-bottom': '16px',
              }}
            >
              <IconTrash size={24} color={theme().colors.error} />
              <h3
                style={{
                  margin: 0,
                  'font-size': '24px',
                  color: theme().colors.error,
                  'font-family': theme().fonts.heading,
                }}
              >
                Delete Resume?
              </h3>
            </div>

            <p
              style={{
                margin: '0 0 24px',
                'font-size': '16px',
                color: theme().colors.text,
                'line-height': '1.6',
              }}
            >
              This will permanently delete your master resume, all variants, and reset the wizard.
              This action cannot be undone.
            </p>

            <div style={{ display: 'flex', gap: '12px', 'justify-content': 'flex-end' }}>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                style={{
                  padding: '12px 24px',
                  background: calmTokens.colors.surfaceLight,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '10px',
                  color: theme().colors.text,
                  'font-size': '15px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteResume}
                style={{
                  padding: '12px 24px',
                  background: theme().colors.error,
                  border: 'none',
                  'border-radius': '10px',
                  color: calmTokens.colors.text,
                  'font-size': '15px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* Experience Editor Modal */}
      <ExperienceEditor
        isOpen={showExperienceEditor()}
        onClose={() => setShowExperienceEditor(false)}
        currentTheme={theme}
        experience={editingExperience()}
        onSave={handleSaveExperience}
      />

      {/* Education Editor Modal */}
      <EducationEditor
        isOpen={showEducationEditor()}
        onClose={() => setShowEducationEditor(false)}
        currentTheme={theme}
        education={editingEducation()}
        onSave={handleSaveEducation}
      />

      {/* Toast Notifications */}
      <ToastContainer />

      {/* Export Modal */}
      <Show when={showExportModal()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: calmTokens.colors.scrim,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'z-index': 1000,
            padding: '20px',
          }}
          onClick={() => setShowExportModal(false)}
        >
          <div
            style={{
              background: theme().colors.background,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '16px',
              padding: '32px',
              'max-width': '640px',
              width: '100%',
              'max-height': '85vh',
              display: 'flex',
              'flex-direction': 'column',
              'box-shadow': calmTokens.shadows.xl,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              style={{
                margin: '0 0 4px',
                'font-size': '22px',
                color: theme().colors.text,
                'font-family': theme().fonts.heading,
              }}
            >
              Export Resume
            </h3>
            <p
              style={{
                margin: '0 0 20px',
                'font-size': '14px',
                color: theme().colors.textMuted,
              }}
            >
              Choose what to include, then pick a format
            </p>

            {/* Content Checklist — scrollable */}
            <div
              style={{
                overflow: 'auto',
                'flex-shrink': 1,
                'margin-bottom': '20px',
                padding: '4px',
              }}
            >
              {/* Global sections */}
              <div
                style={{
                  'margin-bottom': '20px',
                  padding: '12px',
                  background: calmTokens.colors.surface,
                  'border-radius': '10px',
                }}
              >
                <div
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    color: theme().colors.textMuted,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                    'margin-bottom': '10px',
                  }}
                >
                  Global Sections
                </div>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  <For
                    each={
                      [
                        { key: 'includeContact', label: 'Contact Info' },
                        { key: 'includeSummary', label: 'Summary' },
                        { key: 'includeSkills', label: 'Skills' },
                        { key: 'includeEducation', label: 'Education' },
                        { key: 'includeCertifications', label: 'Certifications' },
                      ] as { key: keyof ReturnType<typeof exportGlobalConfig>; label: string }[]
                    }
                  >
                    {(item) => {
                      const checked = exportGlobalConfig()[item.key];
                      return (
                        <label
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setExportGlobalConfig((prev) => ({
                                ...prev,
                                [item.key]: !checked,
                              }))
                            }
                            style={{
                              width: '16px',
                              height: '16px',
                              cursor: 'pointer',
                              'accent-color': theme().colors.primary,
                            }}
                          />
                          <span style={{ 'font-size': '13px', color: theme().colors.text }}>
                            {item.label}
                          </span>
                        </label>
                      );
                    }}
                  </For>
                </div>
              </div>

              {/* Per-experience sections */}
              <For each={exportExpConfig()}>
                {(cfg, idx) => {
                  const exp = getMasterExp(cfg.experienceId);
                  if (!exp) return null;
                  const hasBullets = (exp.bulletPoints || []).length > 0;
                  const hasAchievements = (exp.achievements || []).length > 0;
                  const included = cfg.isIncluded;

                  const updateCfg = (patch: Partial<typeof cfg>) => {
                    setExportExpConfig((prev) =>
                      prev.map((c, i) => (i === idx() ? { ...c, ...patch } : c))
                    );
                  };

                  return (
                    <div
                      style={{
                        'margin-bottom': '16px',
                        padding: '12px',
                        background: calmTokens.colors.surface,
                        'border-radius': '10px',
                        opacity: included ? 1 : 0.5,
                        transition: 'opacity 0.2s',
                      }}
                    >
                      {/* Experience toggle */}
                      <label
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '10px',
                          cursor: 'pointer',
                          'margin-bottom': included ? '10px' : '0',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={() => updateCfg({ isIncluded: !included })}
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'pointer',
                            'accent-color': theme().colors.primary,
                          }}
                        />
                        <span
                          style={{
                            'font-size': '14px',
                            'font-weight': '600',
                            color: included ? theme().colors.text : theme().colors.textMuted,
                          }}
                        >
                          {exp.title} — {exp.company}
                        </span>
                      </label>

                      <Show when={included}>
                        <div
                          style={{
                            'padding-left': '26px',
                            display: 'flex',
                            'flex-direction': 'column',
                            gap: '8px',
                          }}
                        >
                          <Show when={exp.description}>
                            <label
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={cfg.includeDescription}
                                onChange={() =>
                                  updateCfg({ includeDescription: !cfg.includeDescription })
                                }
                                style={{
                                  cursor: 'pointer',
                                  'accent-color': theme().colors.primary,
                                }}
                              />
                              <span
                                style={{ 'font-size': '12px', color: theme().colors.textMuted }}
                              >
                                Include role overview
                              </span>
                            </label>
                          </Show>

                          <Show when={hasBullets}>
                            <label
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={cfg.includeBullets}
                                onChange={() => updateCfg({ includeBullets: !cfg.includeBullets })}
                                style={{
                                  cursor: 'pointer',
                                  'accent-color': theme().colors.primary,
                                }}
                              />
                              <span
                                style={{ 'font-size': '12px', color: theme().colors.textMuted }}
                              >
                                Include resume bullets
                              </span>
                            </label>
                          </Show>

                          <Show when={hasAchievements}>
                            <label
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={cfg.includeAchievements}
                                onChange={() =>
                                  updateCfg({ includeAchievements: !cfg.includeAchievements })
                                }
                                style={{
                                  cursor: 'pointer',
                                  'accent-color': theme().colors.primary,
                                }}
                              />
                              <span
                                style={{ 'font-size': '12px', color: theme().colors.textMuted }}
                              >
                                Include key achievements
                              </span>
                            </label>
                          </Show>
                        </div>
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>

            {/* Format buttons */}
            <div
              style={{ display: 'flex', 'flex-direction': 'column', gap: '10px', 'flex-shrink': 0 }}
            >
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => handleExport('txt')}
                  disabled={isExporting()}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background: calmTokens.colors.surfaceLight,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '10px',
                    color: theme().colors.text,
                    'font-size': '14px',
                    'font-weight': '600',
                    cursor: isExporting() ? 'not-allowed' : 'pointer',
                  }}
                >
                  Plain Text (.txt)
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  disabled={isExporting()}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background: theme().gradients.primary,
                    border: 'none',
                    'border-radius': '10px',
                    color: theme().colors.textOnPrimary,
                    'font-size': '14px',
                    'font-weight': '600',
                    cursor: isExporting() ? 'not-allowed' : 'pointer',
                  }}
                >
                  PDF Document
                </button>
              </div>

              <button
                onClick={() => {
                  setShowExportModal(false);
                  setExportExpConfig([]);
                }}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: 'transparent',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.text,
                  'font-size': '14px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* Success Modal */}
      <SuccessModal
        isOpen={successModal().isOpen}
        title={successModal().title}
        message={successModal().message}
        primaryAction={successModal().primaryAction}
        secondaryAction={successModal().secondaryAction}
        onClose={closeSuccessModal}
        currentTheme={theme}
      />

      {/* Summary Editor Modal */}
      <SummaryEditor
        isOpen={showSummaryEditor()}
        onClose={() => setShowSummaryEditor(false)}
        currentTheme={theme}
        summary={prepareStore.state.masterResume?.parsedSections?.summary}
        onSave={handleSaveSummary}
      />

      {/* Summary Wizard Modal (AI-powered) */}
      <SummaryWizard
        isOpen={showSummaryWizard()}
        onClose={() => setShowSummaryWizard(false)}
        currentTheme={theme}
        masterResume={prepareStore.state.masterResume}
        onGenerated={handleGeneratedSummary}
        onManualEdit={handleManualEdit}
      />

      {/* Paywall for Premium Features */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />

      {/* Experience Bullet Wizard */}
      <Show when={experienceWizardId()}>
        <ExperienceBulletWizard
          isOpen={!!experienceWizardId()}
          onClose={() => setExperienceWizardId(null)}
          currentTheme={theme}
          experience={
            prepareStore.state.masterResume!.parsedSections.experience.find(
              (e) => e.id === experienceWizardId()
            ) as WorkExperience
          }
          onSave={handleSaveExperienceBullets}
          onManualEdit={() => {
            setExperienceWizardId(null);
            // Could open manual editor here
          }}
        />
      </Show>

      {/* Skills Wizard */}
      <SkillsWizard
        isOpen={showSkillsWizard()}
        onClose={() => setShowSkillsWizard(false)}
        currentTheme={theme}
        currentSkills={prepareStore.state.masterResume?.parsedSections.skills || []}
        experienceTitles={prepareStore.state.masterResume?.parsedSections.experience.map(
          (e) => e.title
        )}
        onSave={handleSaveSkills}
        onManualEdit={() => setShowSkillsWizard(false)}
      />
    </MobileLayout>
  );
};

export default PrepareApp;
