import fs from "node:fs";
import path from "node:path";

/**
 * Resolve project root, defaulting to cwd
 */
export function resolveProjectRoot(projectRoot?: string): string {
  return path.resolve(projectRoot ?? process.cwd());
}

/**
 * Load design-system.md from project root if it exists
 */
export function loadDesignSystemIfExists(projectRoot?: string): string | null {
  const root = resolveProjectRoot(projectRoot);
  const possiblePaths = [
    path.join(root, "design-system.md"),
    path.join(root, "DESIGN-SYSTEM.md"),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, "utf-8");
    }
  }
  return null;
}

/**
 * Strip markdown code fences from a string
 */
export function stripCodeFences(code: string): string {
  let result = code.trim();
  result = result.replace(/^```[\w]*\s*\n?/i, "");
  result = result.replace(/\n?```\s*$/i, "");
  return result.trim();
}

/**
 * Parse an LLM response that contains both a code block and a design system block,
 * delimited by HTML-style markers.
 */
export function parseCodeAndDesignSystem(response: string): {
  code: string;
  designSystem: string | null;
} {
  const codeMatch = response.match(
    /<!-- CODE_START -->([\s\S]*?)<!-- CODE_END -->/,
  );
  const dsMatch = response.match(
    /<!-- DESIGN_SYSTEM_START -->([\s\S]*?)<!-- DESIGN_SYSTEM_END -->/,
  );

  return {
    code: codeMatch ? codeMatch[1].trim() : response,
    designSystem: dsMatch ? dsMatch[1].trim() : null,
  };
}
