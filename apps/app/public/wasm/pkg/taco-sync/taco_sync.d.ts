/* tslint:disable */
/* eslint-disable */

/**
 * JSON diff/patch engine
 */
export class DiffEngine {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Calculate diff between two JSON values
     */
    static diff(old: any, _new: any): any;
    /**
     * Calculate diff between two strings
     */
    static diffLines(old: string, _new: string): any;
    /**
     * Apply a diff to a JSON value
     */
    static patch(value: any, diff: any): any;
}

/**
 * Wrapper for JS-facing error results
 */
export class JsErrorWrapper {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    toJSON(): any;
    readonly error_type: string;
    readonly message: string;
}

/**
 * Utility functions for working with JavaScript values
 */
export class JsUtils {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Check if a value is defined (not null or undefined)
     */
    static isDefined(value: any): boolean;
    /**
     * Check if a value is null or undefined
     */
    static isNullish(value: any): boolean;
    /**
     * Safely get a string from a JS value
     */
    static toString(value: any): string | undefined;
}

/**
 * Conflict resolution strategy
 */
export enum ResolutionStrategy {
    /**
     * Keep local version
     */
    LocalWins = 0,
    /**
     * Keep remote version
     */
    RemoteWins = 1,
    /**
     * Keep both (merge if possible)
     */
    Merge = 2,
    /**
     * Manual resolution required
     */
    Manual = 3,
    /**
     * Timestamp-based (newer wins)
     */
    Timestamp = 4,
}

/**
 * Sync engine for three-way merging
 */
export class SyncEngine {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Detect conflicts between local and remote changes from base
     */
    detectConflicts(base: any, local: any, remote: any): any;
    /**
     * Three-way merge: base, local, remote
     */
    merge(base: any, local: any, remote: any): any;
    constructor(strategy?: ResolutionStrategy | null);
    /**
     * Get conflict resolution strategy
     */
    strategy: ResolutionStrategy;
}

/**
 * Utilities for sync operations
 */
export class SyncUtils {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Calculate a hash for data integrity checking
     */
    static calculateHash(data: string): string;
    /**
     * Compare two versions and return which is newer
     */
    static compareVersions(local: string, remote: string): number;
    /**
     * Generate a unique sync ID
     */
    static generateSyncId(): string;
}

/**
 * Timestamp utilities for working with Unix timestamps
 */
export class TimestampUtils {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Format a Unix timestamp (seconds) as ISO 8601 string
     */
    static formatISO(timestamp_secs: number): string;
    /**
     * Get current Unix timestamp in milliseconds
     */
    static nowMilliseconds(): number;
    /**
     * Get current Unix timestamp in seconds
     */
    static nowSeconds(): number;
}

/**
 * Version information for the TACo WASM library
 */
export class VersionInfo {
    free(): void;
    [Symbol.dispose](): void;
    constructor(major: number, minor: number, patch: number, prerelease?: string | null);
    toString(): string;
    readonly major: number;
    readonly minor: number;
    readonly patch: number;
    readonly prerelease: string | undefined;
}

/**
 * Get the current version of the TACo WASM library
 */
export function getVersion(): VersionInfo;

/**
 * Initialize the sync module
 */
export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_diffengine_free: (a: number, b: number) => void;
    readonly __wbg_syncengine_free: (a: number, b: number) => void;
    readonly diffengine_diff: (a: number, b: number, c: number) => void;
    readonly diffengine_diffLines: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly diffengine_patch: (a: number, b: number, c: number) => void;
    readonly syncengine_detectConflicts: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly syncengine_merge: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly syncengine_new: (a: number) => number;
    readonly syncengine_set_strategy: (a: number, b: number) => void;
    readonly syncengine_strategy: (a: number) => number;
    readonly syncutils_calculateHash: (a: number, b: number, c: number) => void;
    readonly syncutils_compareVersions: (a: number, b: number, c: number, d: number) => number;
    readonly syncutils_generateSyncId: (a: number) => void;
    readonly start: () => void;
    readonly __wbg_syncutils_free: (a: number, b: number) => void;
    readonly __wbg_jserrorwrapper_free: (a: number, b: number) => void;
    readonly __wbg_jsutils_free: (a: number, b: number) => void;
    readonly __wbg_versioninfo_free: (a: number, b: number) => void;
    readonly getVersion: () => number;
    readonly jserrorwrapper_error_type: (a: number, b: number) => void;
    readonly jserrorwrapper_message: (a: number, b: number) => void;
    readonly jserrorwrapper_toJSON: (a: number, b: number) => void;
    readonly jsutils_isDefined: (a: number) => number;
    readonly jsutils_isNullish: (a: number) => number;
    readonly jsutils_toString: (a: number, b: number) => void;
    readonly timestamputils_formatISO: (a: number, b: number) => void;
    readonly versioninfo_major: (a: number) => number;
    readonly versioninfo_minor: (a: number) => number;
    readonly versioninfo_new: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly versioninfo_patch: (a: number) => number;
    readonly versioninfo_prerelease: (a: number, b: number) => void;
    readonly versioninfo_toString: (a: number, b: number) => void;
    readonly timestamputils_nowSeconds: () => number;
    readonly timestamputils_nowMilliseconds: () => number;
    readonly __wbg_timestamputils_free: (a: number, b: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number) => void;
    readonly __wbindgen_export4: (a: number, b: number, c: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
