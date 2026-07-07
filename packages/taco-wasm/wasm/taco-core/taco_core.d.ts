/* tslint:disable */
/* eslint-disable */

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

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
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
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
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
