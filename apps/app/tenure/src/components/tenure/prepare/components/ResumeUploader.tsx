/**
 * ResumeUploader - Orchestrates resume upload, text paste, and AI parse
 *
 * All state and logic live in useResumeUploader. This component is pure
 * composition: wires the hook to the presentation pieces.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { useResumeUploader } from '../hooks/useResumeUploader';
import { ModeToggle } from './ModeToggle';
import { UploadDropZone } from './UploadDropZone';
import { PasteTextPanel } from './PasteTextPanel';
import { ResumeParseModal } from './ResumeParseModal';
import { Paywall } from '@shared/auth'
import { IconAlert, IconCheck, IconX } from '../../pipeline/ui/Icons';
import { prepareStoreV2 as prepareStore } from '../store-idb';

interface ResumeUploaderProps {
  onParseComplete?: () => void;
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      border: string;
      success: string;
      error: string;
    };
    fonts: { body: string; heading: string };
  };
}

export const ResumeUploader: Component<ResumeUploaderProps> = (props) => {
  const u = useResumeUploader(() => props.onParseComplete?.());
  const theme = () => props.currentTheme();

  return (
    <div style={{ width: '100%', 'max-width': '800px', margin: '0 auto' }}>
      <ModeToggle mode={u.mode()} onModeChange={u.setMode} theme={theme()} />

      <Show when={u.mode() === 'file'}>
        <UploadDropZone
          isDragging={u.isDragging()}
          selectedFile={u.selectedFile()}
          isUploading={u.storeUploading()}
          isParsing={u.storeParsing()}
          uploadProgress={u.storeUploadProgress()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            u.setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            u.setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            u.setIsDragging(false);
            const file = e.dataTransfer?.files?.[0];
            if (file) u.extractAndParse(file);
          }}
          onFileInput={(e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) u.extractAndParse(file);
          }}
          theme={theme()}
        />
      </Show>

      <Show when={u.mode() === 'text'}>
        <PasteTextPanel
          text={u.pastedText()}
          onTextChange={(text) => u.setPastedText(text)}
          isParsing={u.storeParsing()}
          onParse={() => u.parseText()}
          theme={theme()}
        />
      </Show>

      <Show when={u.uploadError() || u.storeError()}>
        <ErrorBanner
          error={u.uploadError() || u.storeError() || ''}
          onReset={() => u.reset()}
          theme={theme()}
        />
      </Show>

      <Show when={prepareStore.hasMasterResume() && u.storeParseProgress() === 100}>
        <SuccessBanner theme={theme()} />
      </Show>

      <ResumeParseModal
        isOpen={u.showModal()}
        currentStep={u.modalStep()}
        progress={u.modalProgress()}
        statusMessage={u.modalStatus()}
        errorMessage={u.modalError()}
        resultSummary={u.modalResult()}
        sectionProgress={u.sectionProgress()}
        onClose={() => {
          u.setShowModal(false);
          if (u.modalStep() === 'complete') u.reset();
        }}
        onRetry={() => {
          u.setShowModal(false);
          u.reset();
          if (u.selectedFile()) u.extractAndParse(u.selectedFile()!);
          else if (u.pastedText().trim()) u.parseText();
        }}
        theme={theme()}
      />

      <Paywall
        isOpen={u.showPaywall()}
        onClose={u.closePaywall}
        feature="tenure_extras"
        featureName="AI Resume Parsing"
        showDontRemind={true}
        onDontRemindChange={u.setDontRemind}
      />

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

type Theme = ReturnType<ResumeUploaderProps['currentTheme']>;

const ErrorBanner: Component<{ error: string; onReset: () => void; theme: Theme }> = (props) => {
  const isAuthError = /session has expired|sign in again/i.test(props.error);

  return (
    <div
      style={{
        'margin-top': '16px',
        padding: '12px 16px',
        background: `${props.theme.colors.error}20`,
        border: `1px solid ${props.theme.colors.error}`,
        'border-radius': '8px',
        display: 'flex',
        'align-items': 'center',
        gap: '12px',
      }}
    >
      <IconAlert size={20} color={props.theme.colors.error} />
      <p style={{ margin: 0, 'font-size': '14px', color: props.theme.colors.error, flex: 1 }}>
        {props.error}
      </p>
      <Show when={isAuthError}>
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('taco:show-login'))}
          style={{
            background: props.theme.colors.error,
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            padding: '6px 12px',
            'border-radius': '6px',
            'font-size': '13px',
            'font-weight': 600,
            'white-space': 'nowrap',
          }}
        >
          Sign In
        </button>
      </Show>
      <button
        onClick={() => props.onReset()}
        style={{
          background: 'none',
          border: 'none',
          color: props.theme.colors.error,
          cursor: 'pointer',
          padding: '4px',
        }}
      >
        <IconX size={16} />
      </button>
    </div>
  );
};

const SuccessBanner: Component<{ theme: Theme }> = (props) => {
  const exp = () => prepareStore.state.masterResume?.parsedSections.experience.length || 0;
  const skills = () => prepareStore.state.masterResume?.parsedSections.skills.length || 0;

  return (
    <div
      style={{
        'margin-top': '16px',
        padding: '12px 16px',
        background: `${props.theme.colors.success}20`,
        border: `1px solid ${props.theme.colors.success}`,
        'border-radius': '8px',
        display: 'flex',
        'align-items': 'center',
        gap: '12px',
      }}
    >
      <IconCheck size={20} color={props.theme.colors.success} />
      <p style={{ margin: 0, 'font-size': '14px', color: props.theme.colors.success }}>
        Resume parsed successfully! Found {exp()} experiences and {skills()} skills.
      </p>
    </div>
  );
};

export default ResumeUploader;
