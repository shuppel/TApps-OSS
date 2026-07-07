/**
 * useResumeUploader - SolidJS hook for resume upload + AI parse orchestration
 *
 * Encapsulates all state, handlers, and side-effects so the component layer
 * is pure presentation. Follows the single-responsibility principle: this hook
 * knows how to upload; it does not know how to render.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, batch } from 'solid-js';
import type { ParseStep, SectionProgress } from '../components/ResumeParseModal';
import { prepareStoreV2 as prepareStore } from '../store-idb';
import { parseResume } from '../services/resume-parser.service';
import { extractTextFromFile } from '../services/file-extractor.service';
import { normalizeParsedResume } from '../services/resume-normalizer';
import { canUseMutation } from '@shared/auth'
import { notifyDataChanged } from '@shared/sync'

const ACCEPTED_TYPES = ['.pdf', '.docx', '.txt'];
const MAX_SIZE = 10 * 1024 * 1024;
const PAYWALL_DISMISSED_KEY = 'taco_resume_parser_paywall_dismissed';
export type UploadMode = 'file' | 'text';

interface ParseResultSummary {
  experienceCount: number;
  skillsCount: number;
  educationCount: number;
  certificationsCount: number;
}

export function useResumeUploader(onParseComplete?: () => void) {
  const [mode, setMode] = createSignal<UploadMode>('file');
  const [isDragging, setIsDragging] = createSignal(false);
  const [selectedFile, setSelectedFile] = createSignal<File | null>(null);
  const [uploadError, setUploadError] = createSignal<string | null>(null);
  const [pastedText, setPastedText] = createSignal('');

  const [showPaywall, setShowPaywall] = createSignal(false);
  const [dontRemind, setDontRemind] = createSignal(false);

  const [showModal, setShowModal] = createSignal(false);
  const [modalStep, setModalStep] = createSignal<ParseStep>('upload');
  const [modalProgress, setModalProgress] = createSignal(0);
  const [modalStatus, setModalStatus] = createSignal('Preparing to upload...');
  const [modalError, setModalError] = createSignal<string | undefined>(undefined);
  const [modalResult, setModalResult] = createSignal<ParseResultSummary | undefined>(undefined);
  const [sectionProgress, setSectionProgress] = createSignal<SectionProgress[]>([
    { id: 'header', label: 'Contact Info', status: 'pending' },
    { id: 'experience', label: 'Work Experience', status: 'pending' },
    { id: 'education', label: 'Education', status: 'pending' },
    { id: 'skills', label: 'Skills', status: 'pending' },
    { id: 'keywords', label: 'Keywords & Projects', status: 'pending' },
  ]);

  const storeUploading = () => prepareStore.state.isUploading;
  const storeParsing = () => prepareStore.state.isParsing;
  const storeUploadProgress = () => prepareStore.state.uploadProgress;
  const storeParseProgress = () => prepareStore.state.parseProgress;
  const storeError = () => prepareStore.state.error;

  function savePaywallDismissed(dismissed: boolean) {
    try {
      if (dismissed) localStorage.setItem(PAYWALL_DISMISSED_KEY, 'true');
      else localStorage.removeItem(PAYWALL_DISMISSED_KEY);
    } catch {
      /* ignore */
    }
  }

  function checkAccess(): boolean {
    if (canUseMutation().allowed) return true;
    setShowPaywall(true);
    return false;
  }

  function closePaywall() {
    if (dontRemind()) savePaywallDismissed(true);
    setShowPaywall(false);
    setDontRemind(false);
  }

  function validateFile(file: File): string | null {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ACCEPTED_TYPES.includes(ext)) {
      return `File type not supported. Please upload ${ACCEPTED_TYPES.join(', ')} files.`;
    }
    if (file.size > MAX_SIZE)
      return `File too large. Maximum size is ${MAX_SIZE / (1024 * 1024)}MB.`;
    return null;
  }

  function reset() {
    batch(() => {
      setSelectedFile(null);
      setUploadError(null);
      setPastedText('');
      prepareStore.setError(null);
      prepareStore.setUploadProgress(0);
      prepareStore.setParseProgress(0);
    });
  }

  async function extractAndParse(file: File) {
    if (!checkAccess()) return;

    setUploadError(null);
    prepareStore.setError(null);

    const err = validateFile(file);
    if (err) {
      setUploadError(err);
      return;
    }

    setSelectedFile(file);

    prepareStore.setUploading(true);
    prepareStore.setUploadProgress(0);

    try {
      const interval = setInterval(() => {
        const current = prepareStore.state.uploadProgress;
        prepareStore.setUploadProgress(Math.min(current + 10, 90));
      }, 100);

      const extraction = await extractTextFromFile(file);
      clearInterval(interval);
      prepareStore.setUploadProgress(100);
      prepareStore.setUploading(false);

      if (!extraction.success) {
        throw new Error(extraction.error || 'Failed to extract text from file');
      }
      if (!extraction.text?.trim()) {
        throw new Error(
          'No text could be extracted from the PDF. The file may be empty or contain only images.'
        );
      }

      await runParse(extraction.text, file.name, file.type);
    } catch (error) {
      prepareStore.setError(error instanceof Error ? error.message : 'Upload failed');
      prepareStore.setUploading(false);
    }
  }

  async function parseText() {
    if (!checkAccess()) return;

    const text = pastedText().trim();
    if (!text) {
      setUploadError('Please paste your resume text');
      return;
    }

    setUploadError(null);
    prepareStore.setError(null);
    await runParse(text, 'pasted-resume.txt', 'text/plain');
  }

  async function runParse(content: string, fileName: string, fileType: string) {
    prepareStore.setParsing(true);
    prepareStore.setParseProgress(0);

    batch(() => {
      setShowModal(true);
      setModalStep('upload');
      setModalProgress(0);
      setModalStatus('Uploading your resume...');
      setModalError(undefined);
      setModalResult(undefined);
      setSectionProgress([
        { id: 'header', label: 'Contact Info', status: 'pending' },
        { id: 'experience', label: 'Work Experience', status: 'pending' },
        { id: 'education', label: 'Education', status: 'pending' },
        { id: 'skills', label: 'Skills', status: 'pending' },
        { id: 'keywords', label: 'Keywords & Projects', status: 'pending' },
      ]);
    });

    let current = 0;
    const progressInterval = setInterval(() => {
      const increment = current < 20 ? 5 : current < 50 ? 3 : current < 80 ? 2 : 1;
      current = Math.min(current + increment, 90);
      setModalProgress(current);
      prepareStore.setParseProgress(current);
    }, 600);

    const setStep = (step: ParseStep, status: string) => {
      setModalStep(step);
      setModalStatus(status);
    };

    try {
      setStep('upload', 'Preparing your resume for AI analysis...');
      await new Promise((r) => setTimeout(r, 300));

      setStep('extract', 'Extracting text from your document...');
      setStep('parse', 'AI is analyzing your resume sections in parallel...');

      const contentType = fileType.includes('pdf')
        ? 'pdf'
        : fileType.includes('word') || fileType.includes('docx')
          ? 'docx'
          : 'text';

      const result = await parseResume({ content, contentType, fileName }, { mode: 'parallel' });
      clearInterval(progressInterval);

      if (!result.success) {
        throw new Error(result.error || result.errors?.join(', ') || 'Parsing failed');
      }

      if (!prepareStore.hasMasterResume()) {
        const profile = localStorage.getItem('tenure_pipeline_profile');
        const userId = profile ? JSON.parse(profile).id : crypto.randomUUID();
        prepareStore.createMasterResume(userId);
      }

      prepareStore.setParsedSections(normalizeParsedResume(result.parsed));
      prepareStore.updateMasterResume({
        rawText: result.extractedText || content,
        extractedKeywords: result.keywords,
        sourceFile:
          mode() === 'file'
            ? {
                name: fileName,
                type: fileName.endsWith('.pdf')
                  ? 'pdf'
                  : fileName.endsWith('.docx')
                    ? 'docx'
                    : 'txt',
                uploadedAt: new Date(),
                extractedText: result.extractedText || content,
              }
            : undefined,
      });

      prepareStore.setHasUploadedResume(true);
      prepareStore.completeWizardStep('upload');
      prepareStore.setParseProgress(100);
      prepareStore.setParsing(false);
      await prepareStore.forceSave();

      // Push to server immediately so the parsed resume is protected
      // before the next sync poll can pull stale/empty server data.
      notifyDataChanged('tenure.prepare', true);

      batch(() => {
        setSectionProgress((prev) => prev.map((s) => ({ ...s, status: 'complete' })));
        setModalResult({
          experienceCount: result.parsed?.experience?.length || 0,
          skillsCount: result.parsed?.skills?.length || 0,
          educationCount: result.parsed?.education?.length || 0,
          certificationsCount: result.parsed?.certifications?.length || 0,
        });
        setModalProgress(100);
        setModalStep('complete');
        setModalStatus('Your resume has been successfully parsed!');
      });

      onParseComplete?.();
    } catch (error) {
      clearInterval(progressInterval);
      const rawMsg = error instanceof Error ? error.message : 'Parsing failed';

      const isAuthError =
        /invalid session|session expired|authentication required|unauthorized|invalid token|session_expired|invalid_session|invalid_token/i.test(
          rawMsg
        );

      const msg = isAuthError
        ? 'Your session has expired. Please sign in again to continue.'
        : rawMsg;

      prepareStore.setError(msg);
      prepareStore.setParsing(false);
      setModalError(msg);
      setModalStep('error');

      if (isAuthError) {
        window.dispatchEvent(new CustomEvent('taco:show-login'));
      }
    }
  }

  return {
    // State
    mode,
    setMode,
    isDragging,
    setIsDragging,
    selectedFile,
    uploadError,
    pastedText,
    setPastedText,
    showPaywall,
    dontRemind,
    setDontRemind,
    closePaywall,

    // Modal state
    showModal,
    modalStep,
    modalProgress,
    modalStatus,
    modalError,
    modalResult,
    sectionProgress,
    setShowModal,

    // Store mirrors
    storeUploading,
    storeParsing,
    storeUploadProgress,
    storeParseProgress,
    storeError,

    // Actions
    extractAndParse,
    parseText,
    reset,
    validateFile,
  };
}
