// LLM proxy client — calls djioni-license-api.
// The provider key (OpenAI) is never exposed to MCP users.

const LICENSE_API_URL =
  process.env.DJIONI_LICENSE_API_URL ||
  "https://djioni-license-api-520910306453.europe-west1.run.app/v1";

const DEFAULT_MODEL = "gpt-4.1";
const PRODUCT_URL = "https://djioni.dev/products/ui-design-mcp";

export interface GenerateResult {
  text: string;
  creditsRemaining: number | null;
  billingSource: string | null;
}

/**
 * Get and validate DjioniDev API key
 */
export function getApiKey(): string {
  const apiKey = process.env.DJIONI_API_KEY || process.env.API_KEY;

  if (!apiKey) {
    throw new Error(
      `Missing DJIONI_API_KEY environment variable. Get your key at ${PRODUCT_URL}`,
    );
  }

  if (!apiKey.startsWith("djd_live_")) {
    const hint = apiKey.startsWith("dj_live_")
      ? " It looks like you're using a NestAuth key."
      : apiKey.startsWith("djf_live_")
        ? " It looks like you're using a Firebase Hosting key."
        : apiKey.startsWith("dje_live_")
          ? " It looks like you're using a Firebase Edge key."
          : apiKey.startsWith("djg_live_")
            ? " It looks like you're using an old Gemini Design key — the product was renamed to UI Design and reissued under the djd_live_ prefix."
            : "";

    throw new Error(
      `Invalid API key format. UI Design MCP keys must start with "djd_live_".${hint}\nGet your key at ${PRODUCT_URL}`,
    );
  }

  return apiKey;
}

/**
 * Get model name from env or use default
 */
export function getModel(): string {
  return process.env.LLM_MODEL || DEFAULT_MODEL;
}

/**
 * Generate content via DjioniDev proxy (license API → OpenAI)
 */
export async function generateWithLLM(
  systemPrompt: string,
  userPrompt: string,
  model: string = DEFAULT_MODEL,
  responseFormat?: "json_object",
): Promise<GenerateResult> {
  const apiKey = getApiKey();

  const response = await fetch(`${LICENSE_API_URL}/ui-design/generate`, {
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
      ...(responseFormat && { responseFormat }),
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    let parsed: any = null;
    try {
      parsed = JSON.parse(errorBody);
    } catch {
      // not JSON, fall through
    }
    const message = parsed?.message || parsed?.error || errorBody;

    if (response.status === 401) {
      throw new Error(`Authentication failed: ${message}`);
    }
    if (response.status === 402) {
      const upgradeUrl = parsed?.upgradeUrl || PRODUCT_URL;
      throw new Error(
        `Insufficient credits — your UI Design plan is out of generations. ${message}\nBuy more credits or upgrade your plan: ${upgradeUrl}`,
      );
    }
    if (response.status === 429) {
      throw new Error(`Rate limited: ${message}`);
    }
    throw new Error(`LLM proxy error (${response.status}): ${message}`);
  }

  const data = (await response.json()) as {
    text: string;
    creditsRemaining?: number | null;
    billingSource?: string | null;
  };

  if (!data.text) {
    throw new Error("No content in response from LLM proxy");
  }

  return {
    text: data.text,
    creditsRemaining: data.creditsRemaining ?? null,
    billingSource: data.billingSource ?? null,
  };
}
