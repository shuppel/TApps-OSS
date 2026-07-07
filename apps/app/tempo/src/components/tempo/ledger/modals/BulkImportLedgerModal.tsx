/**
 * BulkImportLedgerModal - Import entries from CSV
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal } from 'solid-js';
import {
  X,
  FileText,
  Upload,
  CheckCircle,
  WarningCircle,
  Download,
  ArrowRight,
  ArrowLeft,
  Info,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import { type LedgerEntryType, type LedgerEntryStatus } from '@shared/core';
import { logger } from '@shared/auth';
import { nanoid } from 'nanoid';

const log = logger.create('BulkImportLedgerModal');

export interface BulkImportLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

interface ParsedRow {
  rowNumber: number;
  data: {
    type: string;
    name: string;
    description?: string;
    status?: string;
    tags?: string;
    // Person
    role?: string;
    email?: string;
    phone?: string;
    // Organization
    industry?: string;
    headquarters?: string;
    website?: string;
    // Event
    startDate?: string;
    endDate?: string;
    location?: string;
    isVirtual?: string;
    // Place
    address?: string;
    placeType?: string;
    // Thing
    category?: string;
  };
  errors: string[];
  isValid: boolean;
}

const VALID_TYPES: LedgerEntryType[] = ['person', 'organization', 'event', 'place', 'thing'];
const VALID_STATUSES: LedgerEntryStatus[] = ['active', 'on-hold', 'archived', 'completed'];

// CSV Template content
const CSV_TEMPLATE = `type,name,description,status,tags,role,email,phone,industry,headquarters,website,startDate,endDate,location,isVirtual,address,placeType,category
person,Jane Smith,Product manager at Acme,active,"work, networking",Product Manager,jane@acme.com,555-0123,,,,,,,,,,
person,Bob Johnson,Met at conference,active,networking,Engineer,bob@example.com,,,,,,,,,,,
organization,Acme Corp,Enterprise software company,active,"clients, enterprise",,,,Software,San Francisco,https://acme.com,,,,,,,
event,Q1 Planning,Quarterly planning session,active,work,,,,,,,,2024-03-15,2024-03-15,Conference Room A,false,,,
place,Downtown Office,Main workspace,active,work,,,,,,,,,,,123 Main St,office,
thing,Project Phoenix,Major product initiative,active,"work, priority",,,,,,,,,,,,project`;

export const BulkImportLedgerModal: Component<BulkImportLedgerModalProps> = (props) => {
  const [step, setStep] = createSignal<'guide' | 'import'>('guide');
  const [parsedRows, setParsedRows] = createSignal<ParsedRow[]>([]);
  const [isImporting, setIsImporting] = createSignal(false);
  const [importProgress, setImportProgress] = createSignal(0);

  const validRows = () => parsedRows().filter((r) => r.isValid);
  const invalidRows = () => parsedRows().filter((r) => !r.isValid);

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ledger_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseCSV = (text: string): ParsedRow[] => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];

    // Parse header
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

    // Parse data rows
    const rows: ParsedRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      const data: ParsedRow['data'] = { type: '', name: '' };

      headers.forEach((header, idx) => {
        if (values[idx] !== undefined) {
          (data as Record<string, string>)[header] = values[idx].trim();
        }
      });

      const errors: string[] = [];

      // Validate required fields
      if (!data.type) errors.push('Missing type');
      else if (!VALID_TYPES.includes(data.type as LedgerEntryType)) {
        errors.push(`Invalid type "${data.type}". Must be: ${VALID_TYPES.join(', ')}`);
      }

      if (!data.name) errors.push('Missing name');

      // Validate status if provided
      if (data.status && !VALID_STATUSES.includes(data.status as LedgerEntryStatus)) {
        errors.push(`Invalid status "${data.status}". Must be: ${VALID_STATUSES.join(', ')}`);
      }

      // Validate email format if provided
      if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        errors.push('Invalid email format');
      }

      rows.push({
        rowNumber: i + 1,
        data,
        errors,
        isValid: errors.length === 0,
      });
    }

    return rows;
  };

  // Parse CSV line handling quoted values with commas
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current);

    return result.map((s) => s.replace(/^"|"$/g, '').trim());
  };

  const handleFileUpload = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = parseCSV(text);
      setParsedRows(rows);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    const rows = validRows();
    if (rows.length === 0) return;

    setIsImporting(true);
    setImportProgress(0);

    let imported = 0;
    const now = new Date().toISOString();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        const type = row.data.type as LedgerEntryType;
        const tags = row.data.tags
          ? row.data.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : undefined;

        const entry = {
          id: nanoid(),
          type,
          name: row.data.name,
          description: row.data.description || undefined,
          status: (row.data.status as LedgerEntryStatus) || 'active',
          tags,
          createdAt: now,
          updatedAt: now,
          // Type-specific meta
          personMeta:
            type === 'person'
              ? {
                  role: row.data.role || undefined,
                  email: row.data.email || undefined,
                  phone: row.data.phone || undefined,
                }
              : undefined,
          organizationMeta:
            type === 'organization'
              ? {
                  industry: row.data.industry || undefined,
                  headquarters: row.data.headquarters || undefined,
                  website: row.data.website || undefined,
                }
              : undefined,
          eventMeta:
            type === 'event'
              ? {
                  startDate: row.data.startDate || undefined,
                  endDate: row.data.endDate || undefined,
                  location: row.data.location || undefined,
                  isVirtual: row.data.isVirtual === 'true',
                }
              : undefined,
          placeMeta:
            type === 'place'
              ? {
                  address: row.data.address || undefined,
                  placeType:
                    (row.data.placeType as 'office' | 'venue' | 'home' | 'remote' | 'other') ||
                    undefined,
                  isVirtual: false,
                }
              : undefined,
          thingMeta:
            type === 'thing'
              ? {
                  category:
                    (row.data.category as
                      | 'asset'
                      | 'concept'
                      | 'action'
                      | 'tool'
                      | 'artifact'
                      | 'document'
                      | 'other') || undefined,
                }
              : undefined,
        };

        await LedgerService.createEntry(entry);
        imported++;
      } catch (error) {
        log.error(`Failed to import row ${row.rowNumber}`, error);
      }

      setImportProgress(Math.round(((i + 1) / rows.length) * 100));
    }

    setIsImporting(false);
    props.onImported(imported);
  };

  const resetModal = () => {
    setStep('guide');
    setParsedRows([]);
    setImportProgress(0);
  };

  const handleClose = () => {
    resetModal();
    props.onClose();
  };

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
        }}
        onClick={handleClose}
      />

      {/* Modal */}
      <div
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '90%',
          'max-width': '700px',
          'max-height': '85vh',
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.xl,
          'box-shadow': tempoDesign.shadows.lg,
          'z-index': 1001,
          display: 'flex',
          'flex-direction': 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            padding: '20px 24px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
          }}
        >
          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            <FileText size={24} color={tempoDesign.colors.primary} />
            <h2
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Import to Ledger
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '32px',
              height: '32px',
              'border-radius': tempoDesign.radius.full,
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.mutedForeground,
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Step indicator */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            padding: '16px 24px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            background: tempoDesign.colors.muted,
          }}
        >
          <button
            type="button"
            onClick={() => setStep('guide')}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              padding: '8px 16px',
              'border-radius': tempoDesign.radius.md,
              border: 'none',
              background: step() === 'guide' ? tempoDesign.colors.primary : 'transparent',
              color:
                step() === 'guide'
                  ? tempoDesign.colors.primaryForeground
                  : tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': '500',
              cursor: 'pointer',
            }}
          >
            <Info size={16} />
            1. Format Guide
          </button>
          <button
            type="button"
            onClick={() => setStep('import')}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              padding: '8px 16px',
              'border-radius': tempoDesign.radius.md,
              border: 'none',
              background: step() === 'import' ? tempoDesign.colors.primary : 'transparent',
              color:
                step() === 'import'
                  ? tempoDesign.colors.primaryForeground
                  : tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': '500',
              cursor: 'pointer',
            }}
          >
            <Upload size={16} />
            2. Import
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, 'overflow-y': 'auto', padding: '24px' }}>
          {/* Step 1: Format Guide */}
          <Show when={step() === 'guide'}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
              {/* Quick start */}
              <div
                style={{
                  padding: '16px',
                  background: `${tempoDesign.colors.primary}10`,
                  'border-radius': tempoDesign.radius.lg,
                  border: `1px solid ${tempoDesign.colors.primary}30`,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Import your contacts, organizations, events, places, and things from a CSV file.
                  Download the template below to get started quickly.
                </p>
                <Button
                  variant="default"
                  onClick={downloadTemplate}
                  style={{ 'margin-top': '12px' }}
                >
                  <Download size={16} />
                  Download CSV Template
                </Button>
              </div>

              {/* Required columns */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Required Columns
                </h3>
                <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
                  <span
                    style={{
                      padding: '4px 10px',
                      background: tempoDesign.colors.destructive + '20',
                      color: tempoDesign.colors.destructive,
                      'border-radius': tempoDesign.radius.sm,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': '500',
                    }}
                  >
                    type *
                  </span>
                  <span
                    style={{
                      padding: '4px 10px',
                      background: tempoDesign.colors.destructive + '20',
                      color: tempoDesign.colors.destructive,
                      'border-radius': tempoDesign.radius.sm,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': '500',
                    }}
                  >
                    name *
                  </span>
                </div>
              </div>

              {/* Common columns */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Common Columns (all types)
                </h3>
                <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
                  <span
                    style={{
                      padding: '4px 10px',
                      background: tempoDesign.colors.muted,
                      color: tempoDesign.colors.foreground,
                      'border-radius': tempoDesign.radius.sm,
                      'font-size': tempoDesign.typography.sizes.xs,
                    }}
                  >
                    description
                  </span>
                  <span
                    style={{
                      padding: '4px 10px',
                      background: tempoDesign.colors.muted,
                      color: tempoDesign.colors.foreground,
                      'border-radius': tempoDesign.radius.sm,
                      'font-size': tempoDesign.typography.sizes.xs,
                    }}
                  >
                    status
                  </span>
                  <span
                    style={{
                      padding: '4px 10px',
                      background: tempoDesign.colors.muted,
                      color: tempoDesign.colors.foreground,
                      'border-radius': tempoDesign.radius.sm,
                      'font-size': tempoDesign.typography.sizes.xs,
                    }}
                  >
                    tags
                  </span>
                </div>
              </div>

              {/* Type-specific columns */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Type-Specific Columns
                </h3>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: '8px',
                    'font-size': tempoDesign.typography.sizes.xs,
                  }}
                >
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>person:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      role, email, phone
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>organization:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      industry, headquarters, website
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>event:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      startDate, endDate, location, isVirtual
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>place:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      address, placeType (office/venue/home/remote/other)
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>thing:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      category (asset/concept/action/tool/artifact/document/other)
                    </span>
                  </div>
                </div>
              </div>

              {/* Valid values */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Valid Values
                </h3>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: '8px',
                    'font-size': tempoDesign.typography.sizes.xs,
                  }}
                >
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>type:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      person, organization, event, place, thing
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>status:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      active, on-hold, archived, completed (default: active)
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>tags:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      comma-separated within quotes, e.g., "work, networking, priority"
                    </span>
                  </div>
                  <div>
                    <strong style={{ color: tempoDesign.colors.foreground }}>dates:</strong>{' '}
                    <span style={{ color: tempoDesign.colors.mutedForeground }}>
                      YYYY-MM-DD format (e.g., 2024-03-15)
                    </span>
                  </div>
                </div>
              </div>

              {/* Example preview */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Example Preview
                </h3>
                <div
                  style={{
                    'overflow-x': 'auto',
                    'border-radius': tempoDesign.radius.md,
                    border: `1px solid ${tempoDesign.colors.border}`,
                  }}
                >
                  <table
                    style={{
                      width: '100%',
                      'border-collapse': 'collapse',
                      'font-size': tempoDesign.typography.sizes.xs,
                    }}
                  >
                    <thead>
                      <tr style={{ background: tempoDesign.colors.muted }}>
                        <th
                          style={{
                            padding: '8px',
                            'text-align': 'left',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                          }}
                        >
                          type
                        </th>
                        <th
                          style={{
                            padding: '8px',
                            'text-align': 'left',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                          }}
                        >
                          name
                        </th>
                        <th
                          style={{
                            padding: '8px',
                            'text-align': 'left',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                          }}
                        >
                          tags
                        </th>
                        <th
                          style={{
                            padding: '8px',
                            'text-align': 'left',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                          }}
                        >
                          role/industry
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td
                          style={{
                            padding: '8px',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            color: tempoDesign.colors.foreground,
                          }}
                        >
                          person
                        </td>
                        <td
                          style={{
                            padding: '8px',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            color: tempoDesign.colors.foreground,
                          }}
                        >
                          Jane Smith
                        </td>
                        <td
                          style={{
                            padding: '8px',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          work, networking
                        </td>
                        <td
                          style={{
                            padding: '8px',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          Product Manager
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px', color: tempoDesign.colors.foreground }}>
                          organization
                        </td>
                        <td style={{ padding: '8px', color: tempoDesign.colors.foreground }}>
                          Acme Corp
                        </td>
                        <td style={{ padding: '8px', color: tempoDesign.colors.mutedForeground }}>
                          clients, enterprise
                        </td>
                        <td style={{ padding: '8px', color: tempoDesign.colors.mutedForeground }}>
                          Software
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </Show>

          {/* Step 2: Import */}
          <Show when={step() === 'import'}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
              {/* File upload */}
              <div>
                <label
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    gap: '12px',
                    padding: '32px',
                    border: `2px dashed ${tempoDesign.colors.border}`,
                    'border-radius': tempoDesign.radius.lg,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.style.borderColor = tempoDesign.colors.primary;
                  }}
                  onDragLeave={(e) => {
                    e.currentTarget.style.borderColor = tempoDesign.colors.border;
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.style.borderColor = tempoDesign.colors.border;
                    const file = e.dataTransfer?.files[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const text = event.target?.result as string;
                        setParsedRows(parseCSV(text));
                      };
                      reader.readAsText(file);
                    }
                  }}
                >
                  <Upload size={32} color={tempoDesign.colors.mutedForeground} />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    Drop your CSV file here or click to browse
                  </span>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Supports .csv files
                  </span>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {/* Preview results */}
              <Show when={parsedRows().length > 0}>
                <div>
                  {/* Stats */}
                  <div style={{ display: 'flex', gap: '16px', 'margin-bottom': '12px' }}>
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '6px' }}>
                      <CheckCircle size={16} color="#10B981" />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {validRows().length} valid
                      </span>
                    </div>
                    <Show when={invalidRows().length > 0}>
                      <div style={{ display: 'flex', 'align-items': 'center', gap: '6px' }}>
                        <WarningCircle size={16} color={tempoDesign.colors.destructive} />
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.destructive,
                          }}
                        >
                          {invalidRows().length} invalid
                        </span>
                      </div>
                    </Show>
                  </div>

                  {/* Preview table */}
                  <div
                    style={{
                      'max-height': '300px',
                      'overflow-y': 'auto',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.border}`,
                    }}
                  >
                    <table
                      style={{
                        width: '100%',
                        'border-collapse': 'collapse',
                        'font-size': tempoDesign.typography.sizes.xs,
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background: tempoDesign.colors.muted,
                            position: 'sticky',
                            top: 0,
                          }}
                        >
                          <th
                            style={{
                              padding: '8px',
                              'text-align': 'left',
                              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            }}
                          >
                            Row
                          </th>
                          <th
                            style={{
                              padding: '8px',
                              'text-align': 'left',
                              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            }}
                          >
                            Status
                          </th>
                          <th
                            style={{
                              padding: '8px',
                              'text-align': 'left',
                              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            }}
                          >
                            Type
                          </th>
                          <th
                            style={{
                              padding: '8px',
                              'text-align': 'left',
                              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            }}
                          >
                            Name
                          </th>
                          <th
                            style={{
                              padding: '8px',
                              'text-align': 'left',
                              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            }}
                          >
                            Issues
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={parsedRows()}>
                          {(row) => (
                            <tr
                              style={{
                                background: row.isValid
                                  ? 'transparent'
                                  : `${tempoDesign.colors.destructive}10`,
                              }}
                            >
                              <td
                                style={{
                                  padding: '8px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                {row.rowNumber}
                              </td>
                              <td
                                style={{
                                  padding: '8px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <Show
                                  when={row.isValid}
                                  fallback={
                                    <WarningCircle
                                      size={14}
                                      color={tempoDesign.colors.destructive}
                                    />
                                  }
                                >
                                  <CheckCircle size={14} color="#10B981" />
                                </Show>
                              </td>
                              <td
                                style={{
                                  padding: '8px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                  color: tempoDesign.colors.foreground,
                                }}
                              >
                                {row.data.type || '-'}
                              </td>
                              <td
                                style={{
                                  padding: '8px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                  color: tempoDesign.colors.foreground,
                                }}
                              >
                                {row.data.name || '-'}
                              </td>
                              <td
                                style={{
                                  padding: '8px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                  color: tempoDesign.colors.destructive,
                                  'font-size': '10px',
                                }}
                              >
                                {row.errors.join('; ')}
                              </td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </div>
              </Show>

              {/* Import progress */}
              <Show when={isImporting()}>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      'justify-content': 'space-between',
                      'margin-bottom': '8px',
                    }}
                  >
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Importing...
                    </span>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      {importProgress()}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: '8px',
                      background: tempoDesign.colors.muted,
                      'border-radius': tempoDesign.radius.full,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${importProgress()}%`,
                        background: tempoDesign.colors.primary,
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>
              </Show>
            </div>
          </Show>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            padding: '16px 24px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
            background: tempoDesign.colors.muted,
          }}
        >
          <Show when={step() === 'import'}>
            <Button variant="ghost" onClick={() => setStep('guide')}>
              <ArrowLeft size={16} />
              Back to Guide
            </Button>
          </Show>
          <Show when={step() === 'guide'}>
            <div /> {/* Spacer */}
          </Show>

          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Show when={step() === 'guide'}>
              <Button variant="default" onClick={() => setStep('import')}>
                Continue to Import
                <ArrowRight size={16} />
              </Button>
            </Show>
            <Show when={step() === 'import'}>
              <Button
                variant="default"
                onClick={handleImport}
                disabled={validRows().length === 0 || isImporting()}
              >
                {isImporting() ? 'Importing...' : `Import ${validRows().length} Entries`}
              </Button>
            </Show>
          </div>
        </div>
      </div>
    </Show>
  );
};
