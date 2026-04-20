#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { scaleSchema, scaleDescriptions, getScaleInstructions, Scale } from "./scale.js";
import {
  loadDesignSystemIfExists,
  stripCodeFences,
  parseCodeAndDesignSystem,
} from "./filesystem.js";
import { generateWithLLM, getModel, GenerateResult } from "./llm.js";
import {
  CREATE_FRONTEND_PROMPT,
  MODIFY_FRONTEND_PROMPT,
  SNIPPET_FRONTEND_PROMPT,
  GENERATE_VIBES_PROMPT,
  DESIGN_SYSTEM_GENERATION_PROMPT,
  DESIGN_SYSTEM_USAGE_INSTRUCTIONS,
} from "./prompts.js";

const log = (...args: unknown[]) => console.error("[ui-design-mcp]", ...args);

const server = new McpServer({
  name: "ui-design-mcp",
  version: "1.1.0",
});

function appendCreditsFooter(text: string, result: GenerateResult): string {
  if (result.creditsRemaining === null) return text;
  const sourceLabel = result.billingSource ? ` (${result.billingSource})` : "";
  return `${text}\n\n---\nCredits remaining${sourceLabel}: ${result.creditsRemaining}`;
}

// =============================================================================
// TOOL 1: generate_vibes
// =============================================================================
server.tool(
  "generate_vibes",
  `Generate 5 unique design vibes for a new project.

Use this tool BEFORE calling create_frontend on a NEW project that has no existing design.
The user then selects one, and you pass it to create_frontend via designSystem.vibe.`,
  {
    projectDescription: z.string().describe("Brief description of the project."),
    projectType: z.string().optional().describe("Type of project: 'landing page', 'dashboard', 'e-commerce', etc."),
    targetAudience: z.string().optional().describe("Who will use this app: 'developers', 'enterprise clients', etc."),
  },
  async ({ projectDescription, projectType, targetAudience }) => {
    const contextParts = [`Project: ${projectDescription}`];
    if (projectType) contextParts.push(`Type: ${projectType}`);
    if (targetAudience) contextParts.push(`Target Audience: ${targetAudience}`);

    const userPrompt = contextParts.join("\n");
    const result = await generateWithLLM(
      GENERATE_VIBES_PROMPT,
      userPrompt,
      getModel(),
      "json_object",
    );

    try {
      const vibes = JSON.parse(result.text) as Array<{
        emoji: string;
        name: string;
        description: string;
        scale: Scale;
        keywords: string[];
      }>;

      const scaleLabels: Record<string, string> = {
        refined: "Refined (small, elegant)",
        balanced: "Balanced (standard)",
        zoomed: "Zoomed (large elements)",
      };

      const formattedVibes = vibes
        .map((vibe, index) => {
          const scaleDisplay = scaleLabels[vibe.scale] || vibe.scale;
          return `${index + 1}. ${vibe.emoji} "${vibe.name}"
   ${vibe.description}
   ${scaleDisplay}`;
        })
        .join("\n\n");

      const text = `Here are 5 design vibes for your project:\n\n${formattedVibes}\n\n---\n\nAsk the user to select one vibe. Pass the selection to create_frontend via designSystem.vibe with: name, description, scale, keywords.`;

      return {
        content: [
          {
            type: "text" as const,
            text: appendCreditsFooter(text, result),
          },
        ],
      };
    } catch {
      return {
        content: [
          {
            type: "text" as const,
            text: appendCreditsFooter(
              `Generated vibes:\n\n${result.text}\n\n---\n\nNote: Could not parse as JSON. Please extract the vibes manually.`,
              result,
            ),
          },
        ],
      };
    }
  },
);

// =============================================================================
// TOOL 2: create_frontend
// =============================================================================
server.tool(
  "create_frontend",
  `Create a NEW, complete frontend file with PREMIUM DESIGN quality.

WHEN TO USE THIS TOOL:
- "Create a pricing page" -> New file with designed UI
- "Create a dashboard" -> New file with designed UI
- "Create a landing page" -> New file with designed UI

DO NOT USE FOR:
- Creating utility functions -> You can do this yourself
- Creating TypeScript types -> You can do this yourself
- Creating config files -> You can do this yourself

MANDATORY FLOW BEFORE CALLING:
1. If NEW project with no frontend files -> Call generate_vibes first, user selects, then pass vibe here
2. If EXISTING project -> Pass the CSS/globals file with design tokens in 'context' parameter

OUTPUT: Returns the complete code. YOU are responsible for writing it to disk.`,
  {
    request: z.string().describe("What to create: describe the page, component, or section. Be specific."),
    filePath: z.string().describe("The path where this file will be created. Example: 'src/components/PricingPage.tsx'"),
    techStack: z.string().describe("The tech stack to use. Examples: 'React + TypeScript + Tailwind CSS', 'Next.js 14 App Router + shadcn/ui'"),
    context: z.string().optional().describe("CRITICAL FOR EXISTING PROJECTS: Pass the styling files (CSS, SCSS, theme config, etc.)."),
    designSystem: z
      .object({
        vibe: z.object({
          name: z.string().describe("Vibe name (e.g., 'Pristine Museum', 'Dark Luxe')"),
          description: z.string().describe("Rich, evocative description of the mood (2-3 sentences)"),
          scale: scaleSchema.describe("Scale: 'refined', 'balanced', or 'zoomed'"),
          keywords: z.array(z.string()).describe("Style keywords"),
        }),
      })
      .optional()
      .describe("Design system with selected vibe. REQUIRED for new projects without existing design."),
    generateDesignSystem: z
      .boolean()
      .optional()
      .describe("If true, the AI also generates a complete design system. Enable ONLY for the FIRST page of a project."),
  },
  async ({ request, filePath, techStack, context, designSystem, generateDesignSystem }) => {
    let designSystemInstructions = "";
    if (designSystem?.vibe) {
      const { vibe } = designSystem;
      const scale = vibe.scale || "balanced";
      designSystemInstructions = `
MANDATORY DESIGN SYSTEM (User Selected Vibe):

**Design Vibe: "${vibe.name}"**
${vibe.description}

${scaleDescriptions[scale] || scaleDescriptions.balanced}

Keywords: ${vibe.keywords.join(", ")}

Interpret this vibe creatively — choose colors, typography, and styling that embody this atmosphere.
The scale above is MANDATORY and defines how large or small UI elements should be.
`;
    }

    let contextInstructions = "";
    if (context && context !== "null" && context.trim() !== "") {
      contextInstructions = `
EXISTING PROJECT CONTEXT (match this design system):
${context}

IMPORTANT: Analyze the existing code carefully and match:
- Color palette and theme
- Typography and font choices
- Component patterns and naming conventions
- Spacing and layout rhythms
- Import patterns and file structure
`;
    }

    let designSystemGenerationInstructions = "";
    if (generateDesignSystem) {
      designSystemGenerationInstructions = DESIGN_SYSTEM_GENERATION_PROMPT;
    }

    const systemPrompt = `${CREATE_FRONTEND_PROMPT}
${designSystemInstructions}
${contextInstructions}
${designSystemGenerationInstructions}
TECH STACK: ${techStack}
FILE PATH: ${filePath}

Remember: Return a COMPLETE file ready to save at ${filePath}${generateDesignSystem ? ". IMPORTANT: Follow the exact output format with <!-- CODE_START/END --> and <!-- DESIGN_SYSTEM_START/END --> markers." : ""}`.trim();

    const result = await generateWithLLM(systemPrompt, request, getModel());

    if (generateDesignSystem) {
      const parsed = parseCodeAndDesignSystem(result.text);
      const code = stripCodeFences(parsed.code);

      let text = code;
      if (parsed.designSystem) {
        text += `\n\n---\n\nDESIGN SYSTEM (save to design-system.md):\n\n${parsed.designSystem}`;
      }

      return {
        content: [{ type: "text" as const, text: appendCreditsFooter(text, result) }],
      };
    }

    const code = stripCodeFences(result.text);
    return {
      content: [{ type: "text" as const, text: appendCreditsFooter(code, result) }],
    };
  },
);

// =============================================================================
// TOOL 3: modify_frontend
// =============================================================================
server.tool(
  "modify_frontend",
  `Redesign a SINGLE UI element. Returns ONLY the changed code (find/replace format).

CRITICAL: ONE MODIFICATION PER CALL
If you need multiple changes, call this tool MULTIPLE TIMES IN PARALLEL.

WHEN TO USE THIS TOOL:
- "The sidebar looks ugly, redesign it"
- "Make this card look more premium"
- "This header looks dated, refresh it"

DO NOT USE FOR:
- "Make the sidebar collapsible" -> Just logic (useState), do it yourself
- "Change background to blue" -> Just change the class yourself
- "Add onClick handler" -> Just code, do it yourself

CRITICAL: Pass your styling files in the 'context' parameter so the design matches your system.

OUTPUT: Returns a find/replace block. YOU are responsible for applying it to the file.`,
  {
    modification: z.string().describe("The SINGLE design modification to make. Be specific."),
    targetCode: z.string().describe("The specific code section to modify (NOT the full file)."),
    filePath: z.string().describe("The path of the file being modified."),
    context: z.string().optional().describe("CRITICAL: Pass the styling files with design tokens."),
    scale: scaleSchema.optional().describe("Element sizing: 'refined', 'balanced', or 'zoomed'."),
    projectRoot: z.string().optional().describe("Root directory of the project. Used to auto-load design-system.md."),
  },
  async ({ modification, targetCode, filePath, context, scale, projectRoot }) => {
    const autoDesignSystem = loadDesignSystemIfExists(projectRoot);

    let contextInstructions = "";
    if (autoDesignSystem) {
      contextInstructions = `
## Design System (MANDATORY - copy classes exactly)

${autoDesignSystem}

---

`;
    }
    if (context) {
      contextInstructions += `
DESIGN CONTEXT:
${context}
`;
    }

    const scaleInstructions = getScaleInstructions(scale);
    const designSystemRules = autoDesignSystem ? DESIGN_SYSTEM_USAGE_INSTRUCTIONS : "";

    const systemPrompt = `${MODIFY_FRONTEND_PROMPT}
${designSystemRules}
${scaleInstructions}
${contextInstructions}
FILE: ${filePath}

CODE TO MODIFY:
\`\`\`
${targetCode}
\`\`\`

MODIFICATION REQUESTED: ${modification}

Remember: Return ONLY the find/replace block. ONE modification, surgical precision.`.trim();

    const result = await generateWithLLM(systemPrompt, modification, getModel());

    return {
      content: [{ type: "text" as const, text: appendCreditsFooter(result.text, result) }],
    };
  },
);

// =============================================================================
// TOOL 4: snippet_frontend
// =============================================================================
server.tool(
  "snippet_frontend",
  `Generate the JSX/HTML for a NEW UI component to INSERT into an existing file.

SEPARATION OF CONCERNS:
- YOU (Claude) handle the LOGIC: useState, handlers, data, conditions
- This tool handles the JSX/HTML: the actual UI component with premium design

WHEN TO USE THIS TOOL:
- "Add a sidebar" -> You add state, this tool designs the sidebar JSX
- "Add a search dropdown" -> You add useState/filtering, this tool designs the dropdown JSX
- "Add a modal" -> You add open/close state, this tool designs the modal JSX

DO NOT USE FOR (too simple):
- "Add a single button" -> Just write <button>
- "Add an input field" -> Just write <input>
- "Add a loading spinner" -> Just a simple div with animation

THE RULE: If it has multiple elements + needs to look good -> snippet_frontend

CRITICAL: Pass your styling files in the 'context' parameter.

OUTPUT: Returns the snippet. YOU are responsible for inserting it into the correct location.`,
  {
    request: z.string().describe("What code snippet to generate. Be specific about what you need."),
    targetFile: z.string().describe("The file where this snippet will be inserted."),
    techStack: z.string().describe("The tech stack being used."),
    insertionContext: z.string().describe("WHERE in the file this snippet will go AND the design tokens to use."),
    context: z.string().optional().describe("CRITICAL FOR EXISTING PROJECTS: Pass the styling files."),
    scale: scaleSchema.optional().describe("Element sizing: 'refined', 'balanced', or 'zoomed'."),
    projectRoot: z.string().optional().describe("Root directory of the project. Used to auto-load design-system.md."),
  },
  async ({ request, targetFile, techStack, insertionContext, context, scale, projectRoot }) => {
    const autoDesignSystem = loadDesignSystemIfExists(projectRoot);

    let contextInstructions = "";
    if (autoDesignSystem) {
      contextInstructions = `
## Design System (MANDATORY - copy classes exactly)

${autoDesignSystem}

---

`;
    }
    if (context) {
      contextInstructions += `
PROJECT CONTEXT (match these patterns):
${context}
`;
    }

    const scaleInstructions = getScaleInstructions(scale);
    const designSystemRules = autoDesignSystem ? DESIGN_SYSTEM_USAGE_INSTRUCTIONS : "";

    const systemPrompt = `${SNIPPET_FRONTEND_PROMPT}
${designSystemRules}
${scaleInstructions}
${contextInstructions}
TECH STACK: ${techStack}
TARGET FILE: ${targetFile}

INSERTION CONTEXT:
${insertionContext}

Generate a snippet that will integrate smoothly at this location.`.trim();

    const result = await generateWithLLM(systemPrompt, request, getModel());

    return {
      content: [{ type: "text" as const, text: appendCreditsFooter(result.text, result) }],
    };
  },
);

// =============================================================================
// START SERVER
// =============================================================================
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  log("MCP server running over stdio.");
}

main().catch((e) => {
  log("Fatal:", e);
  process.exit(1);
});
