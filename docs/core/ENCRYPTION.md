# E2E Encryption - Technical Documentation

**Status:** ✅ Production Ready  
**Created:** 2025-02-25  
**Last Updated:** 2025-02-25

---

## Overview

TACo implements client-side end-to-end (E2E) encryption for sensitive user data. This document covers the architecture, implementation, and usage.

**Key Features:**

- 6-8 digit numeric PIN for unlocking
- Optional encryption (users enable/disable in Settings)
- 30-day "remember session" option (default enabled)
- Exportable backup code for recovery
- Bitcoin-style security: lose PIN + backup code = lose data

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     ENCRYPTION FLOW                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  User enters 6-8 digit PIN                                       │
│           │                                                      │
│           ▼                                                      │
│  PBKDF2 (100,000 iterations) → Wrapping Key                   │
│           │                                                      │
│           ▼                                                      │
│  Unwrap stored Master Key from localStorage                      │
│           │                                                      │
│           ▼                                                      │
│  In-memory CryptoKey (AES-256-GCM)                              │
│           │                                                      │
│           ▼                                                      │
│  Encrypt/decrypt sensitive fields automatically                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## File Structure

```
src/lib/crypto/
├── types.ts                    # Types, constants, Zod schemas
├── crypto.service.ts           # Low-level AES-256-GCM encrypt/decrypt
├── key.service.ts              # PBKDF2 key derivation, master key wrapping
├── sensitive-fields.ts         # Registry mapping storage keys to sensitive fields
├── encrypted-storage.service.ts # High-level readDecrypted/writeEncrypted API
├── migration.ts               # Data migration (encrypt/decrypt all)
├── encryption-context.tsx      # SolidJS context provider
└── index.ts                   # Barrel exports
```

---

## Sensitive Fields

The following data is encrypted when encryption is enabled:

### Tenure - Prosper (Salary & Financial)

- `tenure_prosper_salary_history`: baseSalary, totalCompensation, equity, bonus, stockGrants
- `tenure_prosper_check_ins`: notes, moodReflection, privateNotes
- `tenure_prosper_self_reviews`: responses, strengths, improvements, privateNotes
- `tenure_prosper_accomplishments`: description, impact, notes

### Tenure - Prepare (Resume PII)

- `tenure_prepare_master_resume`: contact email, phone, address, linkedin, github, summary, rawText

### Tempo (API Keys & Notes)

- `tempo_app_settings`: claudeApiKey
- `tempo_ledger`: entries notes, description, comments, check-ins

---

## Usage

### Using the Encryption Context

```typescript
import { useEncryption } from '../lib/crypto';

const MyComponent = () => {
  const encryption = useEncryption();

  // State
  const isConfigured = encryption.isConfigured(); // Has user set up encryption?
  const isUnlocked = encryption.isUnlocked(); // Is encryption currently unlocked?
  const status = encryption.status(); // 'uninitialized' | 'locked' | 'unlocked' | 'error'

  // Setup encryption
  const result = await encryption.setup('123456', true); // PIN, rememberSession

  // Unlock
  const unlockResult = await encryption.unlock('123456', true);

  // Lock
  encryption.lock();

  // Change PIN
  await encryption.changePin('oldPin', 'newPin');

  // Export backup code
  const backup = await encryption.exportBackupCode();

  // Restore from backup code
  await encryption.restoreFromBackupCode(backupCode, 'newPin');

  // Disable encryption
  await encryption.disable();
};
```

### Using Encrypted Storage

```typescript
import { saveWithEncryption } from '../lib/storage/solidjs-storage';

// Instead of:
saveWithBackup(key, data);

// Use for sensitive data:
await saveWithEncryption(key, data); // Auto-encrypts sensitive fields
```

---

## Backup Code Format

```
TACO-ENC-v1:{base64-encoded-JSON}
```

Example:

```
TACO-ENC-v1:eyJ2ZXJzaW9uIjoiMSIsImJhY2t1cEtleSI6Ii4uLiIsIndyYXBwZWRNYXN0ZXJLZXkiOiIiLCJpdiI6IiIsImNoZWNrc3VtIjoiIn0=
```

Contains:

- version: number
- backupKey: string (base64)
- wrappedMasterKey: string (base64)
- iv: string (base64)
- checksum: string (first 16 chars of SHA256)
- createdAt: string (ISO date)

---

## Security Model

### What We Protect Against

- Someone with physical access to unlocked device
- Data leaks from localStorage
- Browser extension reading localStorage
- Server-side data breaches (data never sent to server when encrypted)

### What We Don't Protect Against

- Keyloggers or screen recorders
- Compromised browser/extensions that inject code
- Social engineering attacks
- Lost PIN without backup code

### Recovery

- **With PIN**: Unlock anytime within 30 days (with "remember session")
- **With backup code**: Restore access, set new PIN
- **Without PIN + backup code**: Data is permanently lost (by design)

---

## Migration

### When Encryption is Enabled

1. User completes PIN setup wizard
2. Master key generated and wrapped with PIN
3. **All existing sensitive data is automatically encrypted**
4. Backup code shown for user to save

### When Encryption is Disabled

1. User confirms disable action
2. **All encrypted data is decrypted back to plaintext**
3. Encryption configuration removed from localStorage

---

## Testing

Run unit tests:

```bash
pnpm run test:run
```

Tests cover:

- PIN validation (length, numeric-only)
- Sensitive field registry
- Field path parsing
- Nested value get/set

Manual testing required for:

- Full encrypt/decrypt roundtrip
- Backup code generation/parsing
- Session persistence
- Cross-browser compatibility

---

## API Reference

### EncryptionContextValue

```typescript
interface EncryptionContextValue {
  // State
  status: Accessor<'uninitialized' | 'locked' | 'unlocked' | 'error'>;
  isConfigured: Accessor<boolean>;
  isUnlocked: Accessor<boolean>;
  error: Accessor<string | null>;
  showUnlockPrompt: Accessor<boolean>;
  dismissUnlockPrompt: () => void;

  // Actions
  setup: (pin: string, rememberSession?: boolean) => Promise<SetupResult>;
  unlock: (pin: string, rememberSession?: boolean) => Promise<UnlockResult>;
  lock: () => void;
  changePin: (currentPin: string, newPin: string) => Promise<UnlockResult>;
  validatePin: (pin: string) => string | null;
  exportBackupCode: () => Promise<{ success: boolean; code?: string; error?: string }>;
  restoreFromBackupCode: (code: string, newPin: string) => Promise<UnlockResult>;
  disable: () => Promise<{ success: boolean; error?: string }>;
  getMasterKey: () => CryptoKey | null;
}
```

---

## Related Documentation

- [SECURITY.md](./SECURITY.md) - General security practices
- [DATA_MODEL.md](../design/DATA_MODEL.md) - Entity relationships
- [TESTING.md](./TESTING.md) - Testing conventions
