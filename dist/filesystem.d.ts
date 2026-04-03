/**
 * Resolve project root, defaulting to cwd
 */
export declare function resolveProjectRoot(projectRoot?: string): string;
/**
 * Resolve a path within root, preventing escape
 */
export declare function resolveInRoot(root: string, relPath: string): string;
/**
 * Load design-system.md from project root if it exists
 */
export declare function loadDesignSystemIfExists(projectRoot?: string): string | null;
/**
 * Read a file if it exists, return null otherwise
 */
export declare function readFileIfExists(filePath: string): string | null;
/**
 * Write a file, creating parent directories if needed
 */
export declare function writeFileWithDirs(filePath: string, content: string): void;
/**
 * Strip markdown code fences from a string
 */
export declare function stripCodeFences(code: string): string;
/**
 * Parse Gemini response containing both code and design system
 */
export declare function parseGeminiResponseWithDesignSystem(response: string): {
    code: string;
    designSystem: string | null;
};
/**
 * Parse FIND/REPLACE format from Gemini output
 */
export declare function parseFindReplace(geminiOutput: string): {
    imports?: string;
    dependency?: string;
    find: string;
    replace: string;
} | null;
/**
 * Parse SNIPPET format from Gemini output
 */
export declare function parseSnippet(geminiOutput: string): {
    imports?: string;
    dependency?: string;
    snippet: string;
} | null;
