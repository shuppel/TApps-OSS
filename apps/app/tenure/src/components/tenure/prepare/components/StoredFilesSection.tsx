/**
 * StoredFilesSection - Manage uploaded PDF/DOCX/MD files
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal } from 'solid-js';
import { prepareStoreV2 as prepareStore } from '../store-idb';
import { StoredFileVariant, StoredFileType } from '../../../../schemas/tenure/prepare.schema';
import { StoredFileCard } from './StoredFileCard';
import { FileDropZone } from './FileDropZone';
import { UploadFileModal } from './UploadFileModal';
import { DeleteConfirmationModal } from '../../pipeline/components/DeleteConfirmationModal';
import { IconUpload } from '../../pipeline/ui/Icons';
import { Grid } from '@shared/ui'
import { logger } from '@shared/auth'

interface StoredFilesSectionProps {
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      background: string;
      surface: string;
      border: string;
      error: string;
      success: string;
    };
    fonts: {
      heading: string;
      body: string;
    };
    gradients: {
      primary: string;
    };
  };
}

const ACCEPTED_TYPES: StoredFileType[] = ['pdf', 'docx', 'doc', 'md', 'txt'];
const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/markdown',
  'text/plain',
];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export const StoredFilesSection: Component<StoredFilesSectionProps> = (props) => {
  const [isUploadModalOpen, setIsUploadModalOpen] = createSignal(false);
  const [selectedFile, setSelectedFile] = createSignal<File | null>(null);
  const [isUploading, setIsUploading] = createSignal(false);
  const [uploadError, setUploadError] = createSignal<string | null>(null);
  const [deleteConfirmFileId, setDeleteConfirmFileId] = createSignal<string | null>(null);
  const [isDeleting, setIsDeleting] = createSignal(false);

  const storedFiles = () => prepareStore.state.storedFiles;
  const fileToDelete = () =>
    deleteConfirmFileId() ? storedFiles().find((f) => f.id === deleteConfirmFileId()) : null;

  const handleFileSelect = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ACCEPTED_TYPES.includes(extension as StoredFileType)) {
      setUploadError(`Unsupported file type. Please upload: ${ACCEPTED_TYPES.join(', ')}`);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError(`File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB.`);
      return;
    }

    setSelectedFile(file);
    setUploadError(null);
    setIsUploadModalOpen(true);
    input.value = '';
  };

  const handleFileDrop = (file: File) => {
    setSelectedFile(file);
    setUploadError(null);
    setIsUploadModalOpen(true);
  };

  const handleUpload = async (metadata: {
    name: string;
    description?: string;
    targetRole?: string;
    targetCompany?: string;
    tags: string[];
  }) => {
    const file = selectedFile();
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      await prepareStore.addStoredFile(file, metadata);
      setSelectedFile(null);
      setIsUploadModalOpen(false);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async (file: StoredFileVariant) => {
    try {
      const blob = await prepareStore.getStoredFileBlob(file.id);
      if (!blob) {
        throw new Error('File not found in storage');
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      logger.create('prepare').error('Download failed:', error);
      logger.create('prepare').warn('Failed to download file. Please try again.');
    }
  };

  const handleDelete = async () => {
    const id = deleteConfirmFileId();
    if (!id) return;

    setIsDeleting(true);
    try {
      await prepareStore.deleteStoredFile(id);
      setDeleteConfirmFileId(null);
    } catch (error) {
      logger.create('prepare').error('Delete failed:', error);
      logger.create('prepare').warn('Failed to delete file. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleModalClose = () => {
    if (!isUploading()) {
      setIsUploadModalOpen(false);
      setSelectedFile(null);
      setUploadError(null);
    }
  };

  return (
    <div style={{ 'margin-top': '48px' }}>
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '16px',
        }}
      >
        <div>
          <h3
            style={{
              margin: '0 0 4px',
              'font-size': '18px',
              color: props.currentTheme().colors.text,
              'font-family': props.currentTheme().fonts.heading,
              'font-weight': '600',
            }}
          >
            Stored Files ({storedFiles().length})
          </h3>
          <p
            style={{
              margin: 0,
              'font-size': '14px',
              color: props.currentTheme().colors.textMuted,
            }}
          >
            Upload and manage your PDF, DOCX, and Markdown files
          </p>
        </div>

        <label
          style={{
            padding: '10px 20px',
            background: props.currentTheme().gradients.primary,
            border: 'none',
            'border-radius': '8px',
            color: '#FFFFFF',
            cursor: 'pointer',
            'font-size': '14px',
            'font-weight': '600',
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <IconUpload size={16} />
          Upload File
          <input
            type="file"
            accept={ACCEPTED_MIME_TYPES.join(',')}
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />
        </label>
      </div>

      <FileDropZone
        onFileDrop={handleFileDrop}
        acceptedTypes={ACCEPTED_TYPES}
        maxSize={MAX_FILE_SIZE}
        onError={setUploadError}
        currentTheme={props.currentTheme}
      />

      <Show when={storedFiles().length > 0} fallback={<EmptyState theme={props.currentTheme} />}>
        <div style={{ 'margin-top': '24px' }}>
          <Grid templateColumns="repeat(auto-fill, minmax(300px, 1fr))" gap="md">
            <For each={storedFiles()}>
              {(file) => (
                <StoredFileCard
                  file={file}
                  onDownload={handleDownload}
                  onDelete={setDeleteConfirmFileId}
                  currentTheme={props.currentTheme}
                />
              )}
            </For>
          </Grid>
        </div>
      </Show>

      <UploadFileModal
        isOpen={isUploadModalOpen()}
        onClose={handleModalClose}
        file={selectedFile()}
        onUpload={handleUpload}
        isUploading={isUploading()}
        uploadError={uploadError()}
        currentTheme={props.currentTheme}
      />

      <DeleteConfirmationModal
        isOpen={!!deleteConfirmFileId()}
        onClose={() => setDeleteConfirmFileId(null)}
        onConfirm={handleDelete}
        title="Delete File?"
        message={
          fileToDelete()
            ? `Are you sure you want to delete "${fileToDelete()!.name}"? This action cannot be undone.`
            : 'Are you sure you want to delete this file? This action cannot be undone.'
        }
        confirmText={isDeleting() ? 'Deleting...' : 'Delete'}
      />
    </div>
  );
};

const EmptyState: Component<{
  theme: () => { colors: { text: string; textMuted: string; surface: string; border: string } };
}> = (props) => (
  <div
    style={{
      'margin-top': '12px',
      padding: '48px',
      'text-align': 'center',
      background: props.theme().colors.surface,
      border: `1px dashed ${props.theme().colors.border}`,
      'border-radius': '12px',
    }}
  >
    <p
      style={{
        margin: '0 0 16px',
        'font-size': '16px',
        color: props.theme().colors.text,
      }}
    >
      No stored files yet
    </p>
    <p
      style={{
        margin: 0,
        'font-size': '14px',
        color: props.theme().colors.textMuted,
      }}
    >
      Upload your resume files, cover letters, and other job search documents
    </p>
  </div>
);

export default StoredFilesSection;
