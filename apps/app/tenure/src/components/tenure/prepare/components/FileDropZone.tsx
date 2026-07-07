/**
 * FileDropZone - Drag and drop file upload area
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal } from 'solid-js';
import { IconFile } from '../../pipeline/ui/Icons';
import { calmTokens } from '@/theme/calm-tokens';

interface FileDropZoneProps {
  onFileDrop: (file: File) => void;
  acceptedTypes: string[];
  maxSize: number;
  onError: (error: string) => void;
  currentTheme: () => {
    colors: { primary: string; border: string; text: string; textMuted: string };
  };
}

export const FileDropZone: Component<FileDropZoneProps> = (props) => {
  const [isDragging, setIsDragging] = createSignal(false);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const validateFile = (file: File): string | null => {
    if (file.size > props.maxSize) {
      return `File too large. Maximum size is ${props.maxSize / (1024 * 1024)}MB.`;
    }

    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (!props.acceptedTypes.includes(extension)) {
      return `Unsupported file type. Please upload: ${props.acceptedTypes.join(', ')}`;
    }

    return null;
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer?.files;
    if (!files?.length) return;

    const file = files[0];
    const error = validateFile(file);

    if (error) {
      props.onError(error);
      return;
    }

    props.onFileDrop(file);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        padding: '40px',
        'text-align': 'center',
        background: isDragging()
          ? `${props.currentTheme().colors.primary}10`
          : calmTokens.colors.surfaceLight,
        border: `2px dashed ${
          isDragging() ? props.currentTheme().colors.primary : props.currentTheme().colors.border
        }`,
        'border-radius': '12px',
        transition: 'all 0.2s',
      }}
    >
      <IconFile
        size={48}
        color={
          isDragging() ? props.currentTheme().colors.primary : props.currentTheme().colors.textMuted
        }
      />
      <p
        style={{
          margin: '12px 0 4px',
          'font-size': '16px',
          color: props.currentTheme().colors.text,
          'font-weight': '500',
        }}
      >
        {isDragging() ? 'Drop file here' : 'Drag & drop files here'}
      </p>
      <p
        style={{
          margin: 0,
          'font-size': '13px',
          color: props.currentTheme().colors.textMuted,
        }}
      >
        Supports {props.acceptedTypes.join(', ').toUpperCase()} (max {props.maxSize / (1024 * 1024)}
        MB)
      </p>
    </div>
  );
};

export default FileDropZone;
