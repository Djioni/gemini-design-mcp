import fs from "node:fs";
import path from "node:path";

/**
 * Resolve project root, defaulting to cwd
 */
export function resolveProjectRoot(projectRoot?: string): string {
  return path.resolve(projectRoot ?? process.cwd());
}

/**
 * Resolve a path within root, preventing escape
 */
export function resolveInRoot(root: string, relPath: string): string {
  const full = path.resolve(root, relPath);
  const rootAbs = path.resolve(root);
  if (!full.startsWith(rootAbs + path.sep) && full !== rootAbs) {
    throw new Error(`Path escapes project root: ${relPath}`);
  }
  return full;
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
 * Read a file if it exists, return null otherwise
 */
export function readFileIfExists(filePath: string): string | null {
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, "utf-8");
  }
  return null;
}

/**
 * Write a file, creating parent directories if needed
 */
export function writeFileWithDirs(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, content, "utf-8");
}

/**
 * Strip markdown code fences from a string
 */
export function stripCodeFences(code: string): string {
  let result = code.trim();
  // Remove opening fence: ```tsx, ```jsx, ```typescript, etc.
  result = result.replace(/^```[\w]*\s*\n?/i, "");
  // Remove closing fence: ```
  result = result.replace(/\n?```\s*$/i, "");
  return result.trim();
}

/**
 * Parse Gemini response containing both code and design system
 */
export function parseGeminiResponseWithDesignSystem(response: string): {
  code: string;
  designSystem: string | null;
} {
  const codeMatch = response.match(
    /<!-- CODE_START -->([\s\S]*?)<!-- CODE_END -->/
  );
  const dsMatch = response.match(
    /<!-- DESIGN_SYSTEM_START -->([\s\S]*?)<!-- DESIGN_SYSTEM_END -->/
  );

  return {
    code: codeMatch ? codeMatch[1].trim() : response,
    designSystem: dsMatch ? dsMatch[1].trim() : null,
  };
}

/**
 * Parse FIND/REPLACE format from Gemini output
 */
export function parseFindReplace(geminiOutput: string): {
  imports?: string;
  dependency?: string;
  find: string;
  replace: string;
} | null {
  try {
    let imports: string | undefined;
    let dependency: string | undefined;

    // Extract dependency if present
    const depMatch = geminiOutput.match(
      /\/\/ REQUIRED DEPENDENCY:\s*(.+?)(?:\n|$)/
    );
    if (depMatch) {
      dependency = depMatch[1].trim();
    }

    // Extract imports if present
    const importsMatch = geminiOutput.match(
      /\/\/ NEW IMPORTS NEEDED:\s*([\s\S]*?)(?=\/\/ FIND THIS CODE:)/
    );
    if (importsMatch) {
      imports = stripCodeFences(importsMatch[1].trim());
    }

    // Extract find section
    const findMatch = geminiOutput.match(
      /\/\/ FIND THIS CODE:\s*([\s\S]*?)(?=\/\/ REPLACE WITH:)/
    );
    if (!findMatch) return null;

    // Extract replace section
    const replaceMatch = geminiOutput.match(/\/\/ REPLACE WITH:\s*([\s\S]*?)$/);
    if (!replaceMatch) return null;

    return {
      imports,
      dependency,
      find: stripCodeFences(findMatch[1]),
      replace: stripCodeFences(replaceMatch[1]),
    };
  } catch {
    return null;
  }
}

/**
 * Parse SNIPPET format from Gemini output
 */
export function parseSnippet(geminiOutput: string): {
  imports?: string;
  dependency?: string;
  snippet: string;
} | null {
  try {
    let imports: string | undefined;
    let dependency: string | undefined;

    // Extract dependency if present
    const depMatch = geminiOutput.match(
      /\/\/ REQUIRED DEPENDENCY:\s*(.+?)(?:\n|$)/
    );
    if (depMatch) {
      dependency = depMatch[1].trim();
    }

    // Extract imports if present
    const importsMatch = geminiOutput.match(
      /\/\/ NEW IMPORTS NEEDED:\s*([\s\S]*?)(?=\/\/ SNIPPET:)/
    );
    if (importsMatch) {
      imports = stripCodeFences(importsMatch[1].trim());
    }

    // Extract snippet
    const snippetMatch = geminiOutput.match(/\/\/ SNIPPET:\s*([\s\S]*?)$/);
    if (!snippetMatch) {
      // If no SNIPPET marker, assume the whole thing is the snippet
      return {
        imports,
        dependency,
        snippet: stripCodeFences(geminiOutput),
      };
    }

    return {
      imports,
      dependency,
      snippet: stripCodeFences(snippetMatch[1]),
    };
  } catch {
    return null;
  }
}
