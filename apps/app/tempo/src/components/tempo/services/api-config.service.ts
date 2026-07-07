/**
 * API Configuration Service
 * Manages user-provided API keys and AI model configuration
 * Supports two modes: "bring-your-own" (user provides key) and "managed" ($3/month)
 */

import { logger } from '@shared/auth';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('APIConfig');

export type ApiKeyMode = 'bring-your-own' | 'managed';

export interface ApiConfig {
  claudeApiKey?: string;
  apiKeyMode: ApiKeyMode;
  aiModel: 'claude-opus' | 'claude-sonnet' | 'claude-haiku';
  lastUpdated?: string;
  /** For managed mode - tracks if user has an active subscription */
  managedSubscription?: {
    active: boolean;
    startDate?: string;
    stripeCustomerId?: string;
  };
}

export const ApiConfigService = {
  /**
   * Get the current API configuration from the sync engine
   */
  getConfig(): ApiConfig {
    const engine = getTacoSyncEngine();
    if (engine) {
      const stored = engine.read('tempo.settings.apiConfig');
      if (stored) {
        return stored as ApiConfig;
      }
    }

    // Return default config if engine not available or no stored config
    return {
      aiModel: 'claude-opus',
      apiKeyMode: 'bring-your-own',
    };
  },

  /**
   * Get just the Claude API key
   */
  getClaudeApiKey(): string | undefined {
    const config = this.getConfig();
    return config.claudeApiKey;
  },

  /**
   * Check if API key is configured
   */
  hasApiKey(): boolean {
    const key = this.getClaudeApiKey();
    return !!key && key.trim().length > 0;
  },

  /**
   * Save API configuration to the sync engine
   */
  saveConfig(config: Partial<ApiConfig>): ApiConfig {
    const current = this.getConfig();
    const updated: ApiConfig = {
      ...current,
      ...config,
      lastUpdated: new Date().toISOString(),
    };

    const engine = getTacoSyncEngine();
    if (!engine) {
      log.error('Failed to save API configuration: sync engine not available');
      throw new Error('Failed to save API configuration: sync engine not available');
    }

    engine.write('tempo.settings.apiConfig', updated);
    log.info('API configuration saved successfully');
    return updated;
  },

  /**
   * Update just the Claude API key
   */
  setClaudeApiKey(apiKey: string): ApiConfig {
    return this.saveConfig({ claudeApiKey: apiKey.trim() });
  },

  /**
   * Clear all stored configuration
   */
  clearConfig(): void {
    const engine = getTacoSyncEngine();
    if (!engine) {
      log.error('Failed to clear API configuration: sync engine not available');
      throw new Error('Failed to clear API configuration: sync engine not available');
    }

    engine.delete('tempo.settings.apiConfig');
    log.info('API configuration cleared');
  },

  /**
   * Validate API key format (basic check)
   */
  isValidApiKey(apiKey: string): boolean {
    // Claude API keys start with 'sk-'
    return apiKey.trim().startsWith('sk-') && apiKey.trim().length > 10;
  },

  /**
   * Set the API key mode (bring-your-own or managed)
   */
  setApiKeyMode(mode: ApiKeyMode): ApiConfig {
    return this.saveConfig({ apiKeyMode: mode });
  },

  /**
   * Get the current API key mode
   */
  getApiKeyMode(): ApiKeyMode {
    const config = this.getConfig();
    return config.apiKeyMode;
  },

  /**
   * Check if using managed mode
   */
  isManagedMode(): boolean {
    return this.getApiKeyMode() === 'managed';
  },

  /**
   * Check if using bring-your-own mode
   */
  isBringYourOwnMode(): boolean {
    return this.getApiKeyMode() === 'bring-your-own';
  },

  /**
   * Update managed subscription status
   */
  setManagedSubscription(subscription: ApiConfig['managedSubscription']): ApiConfig {
    return this.saveConfig({ managedSubscription: subscription });
  },

  /**
   * Get managed subscription status
   */
  getManagedSubscription() {
    const config = this.getConfig();
    return config.managedSubscription || { active: false };
  },

  /**
   * Check if managed subscription is active
   */
  hasManagedSubscription(): boolean {
    const subscription = this.getManagedSubscription();
    return subscription.active === true;
  },
} as const;
