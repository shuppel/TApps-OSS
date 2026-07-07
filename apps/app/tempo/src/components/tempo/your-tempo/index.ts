/**
 * Your Tempo - Public Exports
 *
 * The flagship productivity insights hub for Tempo.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Types
export * from './types';

// Services
export { YourTempoStorageService, yourTempoStorage } from './services/your-tempo-storage.service';
export { VoiceRoutingService } from './services/voice-routing.service';
export type {
  VoiceRoutingResult,
  VoiceRoutingOptions,
  AIRoutingResponse,
} from './services/voice-routing.service';
export { AccomplishmentsService } from './services/accomplishments.service';
export type {
  AccomplishmentPeriod,
  AccomplishmentSummary,
} from './services/accomplishments.service';

// Utils
export * from './utils/extraction';

// Hooks
export { useVoiceTranscription, isSpeechRecognitionSupported } from './hooks/useVoiceTranscription';
export type {
  VoiceTranscriptionState,
  VoiceTranscriptionError,
  UseVoiceTranscriptionOptions,
} from './hooks/useVoiceTranscription';
export { useStatementPDF, generateStatementFilename } from './hooks/useStatementPDF';
export type {
  PaperSize,
  UseStatementPDFOptions,
  UseStatementPDFReturn,
} from './hooks/useStatementPDF';

// Components
export { DebriefModal } from './components/DebriefModal';
export { VoiceTranscriptionButton, InlineVoiceButton } from './components/VoiceTranscriptionButton';
export type {
  VoiceTranscriptionButtonProps,
  InlineVoiceButtonProps,
} from './components/VoiceTranscriptionButton';
export { SmartVoiceModal } from './components/SmartVoiceModal';
export type { SmartVoiceModalProps } from './components/SmartVoiceModal';
export { YourTempoDashboard } from './components/YourTempoDashboard';
export { DebriefsListView } from './components/DebriefsListView';
export type { DebriefsListViewProps } from './components/DebriefsListView';
export { AccomplishmentsView } from './components/AccomplishmentsView';
export type { AccomplishmentsViewProps } from './components/AccomplishmentsView';
export { DebriefStatement } from './components/DebriefStatement';
export type { DebriefStatementProps, SessionDataForStatement } from './components/DebriefStatement';
export { StatementViewer } from './components/StatementViewer';
export type { StatementViewerProps } from './components/StatementViewer';
export { ProductivityTrendsChart } from './components/ProductivityTrendsChart';
export type { ProductivityTrendsChartProps } from './components/ProductivityTrendsChart';
