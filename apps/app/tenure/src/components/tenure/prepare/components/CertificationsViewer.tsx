/**
 * CertificationsViewer - Structured certification records
 *
 * Displays certifications with name, body, dates, credential ID, and URL.
 * Supports add, edit, and remove.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, For, Show } from 'solid-js';
import { prepareStoreV2 as prepareStore } from '../store-idb';
import { IconPlus, IconX, IconEdit, IconCheckCircle } from '../../pipeline/ui/Icons';
import { Certification } from '../../../../schemas/tenure/prepare.schema';
import { Theme } from '../../../../theme/types';
import { calmTokens } from '@/theme/calm-tokens';

type ThemeType = Theme & {
  colors: Theme['colors'] & {
    success?: string;
    error?: string;
  };
};

interface CertificationsViewerProps {
  certifications: Certification[];
  currentTheme: () => ThemeType;
}

const inputStyle = (theme: ThemeType, error?: boolean): Record<string, string> => ({
  width: '100%',
  padding: '10px 14px',
  background: calmTokens.colors.surfaceLight,
  border: `1px solid ${error ? theme.colors.error || '#EF4444' : theme.colors.border}`,
  'border-radius': '8px',
  color: theme.colors.text,
  'font-size': '14px',
  'font-family': theme.fonts.body,
  outline: 'none',
});

export const CertificationsViewer: Component<CertificationsViewerProps> = (props) => {
  const theme = () => props.currentTheme();

  const [showForm, setShowForm] = createSignal(false);
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [name, setName] = createSignal('');
  const [body, setBody] = createSignal('');
  const [dateObtained, setDateObtained] = createSignal('');
  const [expirationDate, setExpirationDate] = createSignal('');
  const [credentialId, setCredentialId] = createSignal('');
  const [url, setUrl] = createSignal('');
  const [error, setError] = createSignal<string | null>(null);

  const resetForm = () => {
    setName('');
    setBody('');
    setDateObtained('');
    setExpirationDate('');
    setCredentialId('');
    setUrl('');
    setError(null);
    setEditingId(null);
  };

  const openAdd = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (cert: Certification) => {
    setEditingId(cert.id);
    setName(cert.name);
    setBody(cert.body || '');
    setDateObtained(
      cert.dateObtained ? new Date(cert.dateObtained).toISOString().split('T')[0] : ''
    );
    setExpirationDate(
      cert.expirationDate ? new Date(cert.expirationDate).toISOString().split('T')[0] : ''
    );
    setCredentialId(cert.credentialId || '');
    setUrl(cert.url || '');
    setShowForm(true);
  };

  const handleSave = () => {
    const n = name().trim();
    if (!n) {
      setError('Certification name is required');
      return;
    }

    const certData = {
      name: n,
      body: body().trim() || undefined,
      dateObtained: dateObtained() ? new Date(dateObtained()) : undefined,
      expirationDate: expirationDate() ? new Date(expirationDate()) : undefined,
      credentialId: credentialId().trim() || undefined,
      url: url().trim() || undefined,
    };

    if (editingId()) {
      prepareStore.updateCertification(editingId()!, certData);
    } else {
      prepareStore.addCertification(certData);
    }

    setShowForm(false);
    resetForm();
  };

  const handleRemove = (id: string) => {
    prepareStore.removeCertification(id);
  };

  const formatDate = (d?: Date) => {
    if (!d) return '';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          'margin-bottom': '16px',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
          <IconCheckCircle size={20} color={theme().colors.primary} />
          <h3
            style={{
              margin: 0,
              'font-size': '16px',
              'font-weight': '600',
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Certifications
          </h3>
        </div>
        <button
          onClick={openAdd}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            padding: '8px 14px',
            background: theme().colors.primary,
            border: 'none',
            'border-radius': '8px',
            color: calmTokens.colors.text,
            'font-size': '13px',
            'font-weight': '600',
            cursor: 'pointer',
          }}
        >
          <IconPlus size={14} />
          Add
        </button>
      </div>

      {/* Add/Edit Form */}
      <Show when={showForm()}>
        <div
          style={{
            padding: '16px',
            background: calmTokens.colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '12px',
            'margin-bottom': '16px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '12px',
          }}
        >
          <input
            type="text"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder="Certification name *"
            style={inputStyle(theme(), !!error())}
          />
          <input
            type="text"
            value={body()}
            onInput={(e) => setBody(e.currentTarget.value)}
            placeholder="Certifying body (e.g., Amazon Web Services)"
            style={inputStyle(theme())}
          />
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                Date Obtained
              </label>
              <input
                type="date"
                value={dateObtained()}
                onInput={(e) => setDateObtained(e.currentTarget.value)}
                style={{ ...inputStyle(theme()), 'margin-top': '4px' }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                Expiration Date
              </label>
              <input
                type="date"
                value={expirationDate()}
                onInput={(e) => setExpirationDate(e.currentTarget.value)}
                style={{ ...inputStyle(theme()), 'margin-top': '4px' }}
              />
            </div>
          </div>
          <input
            type="text"
            value={credentialId()}
            onInput={(e) => setCredentialId(e.currentTarget.value)}
            placeholder="Credential ID"
            style={inputStyle(theme())}
          />
          <input
            type="url"
            value={url()}
            onInput={(e) => setUrl(e.currentTarget.value)}
            placeholder="Verification URL"
            style={inputStyle(theme())}
          />

          <Show when={error()}>
            <div
              style={{
                padding: '8px 12px',
                background: `${theme().colors.error || '#EF4444'}15`,
                border: `1px solid ${theme().colors.error || '#EF4444'}40`,
                'border-radius': '6px',
                'font-size': '13px',
                color: theme().colors.error || '#EF4444',
              }}
            >
              {error()}
            </div>
          </Show>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={handleSave}
              style={{
                flex: 1,
                padding: '10px',
                background: theme().colors.primary,
                border: 'none',
                'border-radius': '8px',
                color: calmTokens.colors.text,
                'font-size': '14px',
                'font-weight': '600',
                cursor: 'pointer',
              }}
            >
              {editingId() ? 'Update' : 'Save'}
            </button>
            <button
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              style={{
                flex: 1,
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
      </Show>

      {/* Certifications List */}
      <Show
        when={props.certifications.length > 0}
        fallback={
          <div
            style={{
              padding: '32px 24px',
              'text-align': 'center',
              background: calmTokens.colors.surfaceLight,
              border: `1px dashed ${theme().colors.border}`,
              'border-radius': '12px',
            }}
          >
            <IconCheckCircle size={32} color={theme().colors.textMuted} />
            <p style={{ margin: '12px 0 0', 'font-size': '14px', color: theme().colors.textMuted }}>
              No certifications added yet
            </p>
          </div>
        }
      >
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
          <For each={props.certifications}>
            {(cert) => (
              <div
                style={{
                  padding: '14px 16px',
                  background: calmTokens.colors.surface,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '10px',
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'flex-start',
                  gap: '12px',
                }}
              >
                <div style={{ flex: 1, 'min-width': '0px' }}>
                  <div
                    style={{
                      'font-size': '14px',
                      'font-weight': '600',
                      color: theme().colors.text,
                      'margin-bottom': '2px',
                    }}
                  >
                    {cert.name}
                  </div>
                  <Show when={cert.body}>
                    <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                      {cert.body}
                    </div>
                  </Show>
                  <div
                    style={{
                      'font-size': '12px',
                      color: theme().colors.textMuted,
                      'margin-top': '4px',
                    }}
                  >
                    {formatDate(cert.dateObtained)}
                    {cert.expirationDate ? ` — ${formatDate(cert.expirationDate)}` : ''}
                    {cert.credentialId ? ` · ID: ${cert.credentialId}` : ''}
                  </div>
                  <Show when={cert.url}>
                    <a
                      href={cert.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        'font-size': '12px',
                        color: theme().colors.primary,
                        'margin-top': '4px',
                        display: 'inline-block',
                      }}
                    >
                      Verify →
                    </a>
                  </Show>
                </div>

                <div style={{ display: 'flex', gap: '6px', 'flex-shrink': 0 }}>
                  <button
                    onClick={() => openEdit(cert)}
                    style={{
                      padding: '6px',
                      background: 'transparent',
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '6px',
                      color: theme().colors.textMuted,
                      cursor: 'pointer',
                    }}
                  >
                    <IconEdit size={14} />
                  </button>
                  <button
                    onClick={() => handleRemove(cert.id)}
                    style={{
                      padding: '6px',
                      background: 'transparent',
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '6px',
                      color: theme().colors.error || '#EF4444',
                      cursor: 'pointer',
                    }}
                  >
                    <IconX size={14} />
                  </button>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};

export default CertificationsViewer;
