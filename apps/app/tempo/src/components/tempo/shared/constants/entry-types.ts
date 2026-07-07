/**
 * Entry Type Constants
 *
 * Shared constants for ledger entry type colors and icons.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { User, Buildings, CalendarBlank, MapPin, Cube } from 'phosphor-solid';
import type { LedgerEntryType } from '@shared/core';

/** Color for each entry type */
export const ENTRY_TYPE_COLORS: Record<LedgerEntryType, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
};

/** Icon component for each entry type */
export const ENTRY_TYPE_ICONS: Record<LedgerEntryType, typeof User> = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
};
