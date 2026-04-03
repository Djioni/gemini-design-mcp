/**
 * Get and validate DjioniDev API key
 */
export declare function getApiKey(): string;
/**
 * Get model name from env or use default
 */
export declare function getModel(): string;
/**
 * Generate content via DjioniDev proxy (license API → Gemini)
 */
export declare function generateWithGemini(systemPrompt: string, userPrompt: string, model?: string): Promise<string>;
