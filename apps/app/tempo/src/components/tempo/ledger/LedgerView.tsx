/**
 * Ledger View
 *
 * Main container for The Ledger feature. Routes between list, detail, and tag views.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal } from 'solid-js';
import { useParams, useNavigate } from '@tanstack/solid-router';
import { tempoDesign } from '../theme/tempo-design';
import { LedgerList } from './components/LedgerList';
import { LedgerEntryDetail } from './components/LedgerEntryDetail';
import { TagAggregatorView } from './components/TagAggregatorView';
import { CreateEntryModal } from './modals/CreateEntryModal';
import { TagEnrichmentModal } from './modals/TagEnrichmentModal';
import { TagBrowserModal } from './modals/TagBrowserModal';
import { BulkImportLedgerModal } from './modals/BulkImportLedgerModal';
import { QuickCreateTagModal } from './modals/QuickCreateTagModal';
import { tempoToast } from '../ui/toast-store';

export const LedgerView: Component = () => {
  const params = useParams<{ id?: string; tag?: string }>();
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = createSignal(false);
  const [showImportModal, setShowImportModal] = createSignal(false);
  const [refreshTrigger, setRefreshTrigger] = createSignal(0);

  // Tag enrichment modal state
  const [editingTag, setEditingTag] = createSignal<string | null>(null);

  // Tag browser modal state
  const [showTagBrowser, setShowTagBrowser] = createSignal(false);

  // Quick create modal state
  const [quickCreateType, setQuickCreateType] = createSignal<'composition' | 'collection' | null>(
    null
  );

  // View type detection
  const isDetailView = () => Boolean(params.id);
  const isTagView = () => Boolean(params.tag);

  const handleBack = () => {
    // Use browser history to go back to previous view (tag view, another entry, etc.)
    // Fall back to ledger list only when user navigated directly to URL (no history)
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ to: '/tempo/ledger' });
    }
  };

  const handleCreateEntry = () => {
    setShowCreateModal(true);
  };

  const handleModalClose = () => {
    setShowCreateModal(false);
  };

  const handleEntryCreated = () => {
    setShowCreateModal(false);
    setRefreshTrigger((prev) => prev + 1);
    tempoToast.success('Entry created successfully');
  };

  const handleImport = () => {
    setShowImportModal(true);
  };

  const handleImportClose = () => {
    setShowImportModal(false);
  };

  const handleImported = (count: number) => {
    setShowImportModal(false);
    setRefreshTrigger((prev) => prev + 1);
    tempoToast.success(`Imported ${count} entries successfully`);
  };

  const handleEntryClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  const handleEditTag = () => {
    if (params.tag) {
      setEditingTag(decodeURIComponent(params.tag));
    }
  };

  const handleTagSaved = () => {
    setEditingTag(null);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleBrowseAllTags = () => {
    setShowTagBrowser(true);
  };

  const handleCreateComposition = () => {
    setQuickCreateType('composition');
  };

  const handleCreateCollection = () => {
    setQuickCreateType('collection');
  };

  const handleQuickCreateDone = (tagName: string) => {
    setQuickCreateType(null);
    setRefreshTrigger((prev) => prev + 1);
    tempoToast.success(`Created successfully`);
    // Navigate to the newly created tag
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  return (
    <div
      style={{
        'min-height': '100%',
        padding: `0 0 ${tempoDesign.spacing['2xl']}`,
      }}
    >
      {/* Entry Detail View */}
      <Show when={isDetailView()}>
        <LedgerEntryDetail entryId={params.id!} onBack={handleBack} onTagClick={handleTagClick} />
      </Show>

      {/* Tag Aggregator View */}
      <Show when={isTagView() && !isDetailView()}>
        <TagAggregatorView
          tagName={decodeURIComponent(params.tag!)}
          onBack={handleBack}
          onEntryClick={handleEntryClick}
          onEditTag={handleEditTag}
          refreshTrigger={refreshTrigger()}
        />
      </Show>

      {/* List View (default) */}
      <Show when={!isDetailView() && !isTagView()}>
        <LedgerList
          onCreateEntry={handleCreateEntry}
          onImport={handleImport}
          onTagClick={handleTagClick}
          onBrowseAllTags={handleBrowseAllTags}
          onCreateComposition={handleCreateComposition}
          onCreateCollection={handleCreateCollection}
          refreshTrigger={refreshTrigger()}
        />
      </Show>

      {/* Create Entry Modal */}
      <Show when={showCreateModal()}>
        <CreateEntryModal
          isOpen={showCreateModal()}
          onClose={handleModalClose}
          onCreated={handleEntryCreated}
        />
      </Show>

      {/* Tag Enrichment Modal */}
      <Show when={editingTag()}>
        <TagEnrichmentModal
          isOpen={Boolean(editingTag())}
          tagName={editingTag()!}
          onClose={() => setEditingTag(null)}
          onSaved={handleTagSaved}
        />
      </Show>

      {/* Import Modal */}
      <BulkImportLedgerModal
        isOpen={showImportModal()}
        onClose={handleImportClose}
        onImported={handleImported}
      />

      {/* Tag Browser Modal */}
      <Show when={showTagBrowser()}>
        <TagBrowserModal
          isOpen={showTagBrowser()}
          onClose={() => setShowTagBrowser(false)}
          onTagClick={handleTagClick}
        />
      </Show>

      {/* Quick Create Composition/Collection Modal */}
      <Show when={quickCreateType()}>
        <QuickCreateTagModal
          isOpen={Boolean(quickCreateType())}
          type={quickCreateType()!}
          onClose={() => setQuickCreateType(null)}
          onCreated={handleQuickCreateDone}
        />
      </Show>
    </div>
  );
};

export default LedgerView;
