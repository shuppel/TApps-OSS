// /features/brain-dump/index.ts
export { BrainDump } from './components/BrainDump';
export { ProcessedStories } from './components/ProcessedStories';
export { StoryCard } from './components/StoryCard';
export { useBrainDump } from './hooks/useBrainDump';
export { useTaskProcessing } from './hooks/useTaskProcessing';
export { useSessionCreation } from './hooks/useSessionCreation';
export type { ProcessedStory, ProcessedTask } from './types';
export { isApiError } from './types';
export { DifficultyBadge } from './components/DifficultyBadge';
export * from './services/badge-utils';
export { brainDumpService } from './services/brain-dump-services';
export { VoiceInputOverlay } from './components/VoiceInputOverlay';
export type { VoiceInputOverlayProps } from './components/VoiceInputOverlay';
export { VoiceRecordingOrb } from './components/VoiceRecordingOrb';
export { FirefoxVoiceNotice } from './components/FirefoxVoiceNotice';
export { useAudioVisualization } from './hooks/useAudioVisualization';
export type { UseAudioVisualizationReturn } from './hooks/useAudioVisualization';
