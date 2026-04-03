// Gemini proxy client — calls djioni-license-api instead of Google AI directly.
// The server-side Google AI key is never exposed to MCP users.
const LICENSE_API_URL = process.env.DJIONI_LICENSE_API_URL ||
    "https://djioni-license-api-520910306453.europe-west1.run.app/v1";
const DEFAULT_MODEL = "gemini-2.5-flash";
/**
 * Get and validate DjioniDev API key
 */
export function getApiKey() {
    const apiKey = process.env.DJIONI_API_KEY ||
        process.env.API_KEY;
    if (!apiKey) {
        throw new Error("Missing DJIONI_API_KEY environment variable. " +
            "Get your key at https://djioni.dev/products/gemini-design-mcp");
    }
    if (!apiKey.startsWith("djg_live_")) {
        const hint = apiKey.startsWith("dj_live_")
            ? " It looks like you're using a NestAuth key."
            : apiKey.startsWith("djf_live_")
                ? " It looks like you're using a Firebase Hosting key."
                : apiKey.startsWith("dje_live_")
                    ? " It looks like you're using a Firebase Edge key."
                    : apiKey.startsWith("AIza")
                        ? " It looks like you're using a Google AI key directly. Gemini Design MCP uses DjioniDev keys instead."
                        : "";
        throw new Error(`Invalid API key format. Gemini Design MCP keys must start with "djg_live_".${hint}\n` +
            `Get your key at https://djioni.dev/products/gemini-design-mcp`);
    }
    return apiKey;
}
/**
 * Get model name from env or use default
 */
export function getModel() {
    return process.env.GEMINI_MODEL || DEFAULT_MODEL;
}
/**
 * Generate content via DjioniDev proxy (license API → Gemini)
 */
export async function generateWithGemini(systemPrompt, userPrompt, model = DEFAULT_MODEL) {
    const apiKey = getApiKey();
    const response = await fetch(`${LICENSE_API_URL}/gemini/generate`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            systemPrompt,
            userPrompt,
            model,
            temperature: 1,
        }),
    });
    if (!response.ok) {
        const errorBody = await response.text();
        let message;
        try {
            const parsed = JSON.parse(errorBody);
            message = parsed.message || errorBody;
        }
        catch {
            message = errorBody;
        }
        if (response.status === 401) {
            throw new Error(`Authentication failed: ${message}`);
        }
        if (response.status === 402) {
            throw new Error(`Quota exceeded: ${message}`);
        }
        if (response.status === 429) {
            throw new Error(`Rate limited: ${message}`);
        }
        throw new Error(`Gemini proxy error (${response.status}): ${message}`);
    }
    const data = (await response.json());
    if (!data.text) {
        throw new Error("No content in response from Gemini proxy");
    }
    return data.text;
}
