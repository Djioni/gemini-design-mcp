# Gemini Design MCP

AI-powered frontend design via MCP — generate premium UI components, pages, and design systems using Gemini.

## What it does

This MCP server turns natural language into production-grade frontend code. It uses Gemini AI to generate:

- Complete pages (dashboards, landing pages, settings, etc.)
- UI components with premium design quality
- Design systems with consistent tokens
- Surgical modifications to existing components
- Code snippets that integrate into existing projects

## Tools

| Tool | Description |
|------|-------------|
| `generate_vibes` | Generate 5 design vibe options for a new project |
| `create_frontend` | Create a new page or component with premium design |
| `modify_frontend` | Redesign a specific UI element (surgical find/replace) |
| `snippet_frontend` | Generate a JSX/HTML snippet to insert into existing code |

## Prerequisites

1. **Node.js** >= 18
2. **DjioniDev API key** — get yours at [djioni.dev](https://djioni.dev/products/gemini-design-mcp)

## Installation

```bash
npm install -g gemini-design-mcp
```

Or run directly:

```bash
npx gemini-design-mcp
```

## Configuration

### Claude Code

```bash
claude mcp add gemini-design --env DJIONI_API_KEY=your-key -- npx gemini-design-mcp
```

### Claude Desktop / Cursor / Windsurf

```json
{
  "mcpServers": {
    "gemini-design": {
      "command": "npx",
      "args": ["gemini-design-mcp"],
      "env": {
        "DJIONI_API_KEY": "djg_live_your-key-here"
      }
    }
  }
}
```

## Usage

### New project (recommended flow)

1. Ask: "Generate design vibes for my SaaS dashboard"
2. Pick your favorite vibe
3. Ask: "Create a pricing page with the selected vibe"
4. Gemini returns complete, styled code

### Existing project

Pass your CSS/theme files as context so Gemini matches your design system:

> "Create a settings page matching my existing design"

### Design system

On the first page, set `generateDesignSystem: true`. Gemini returns both the code AND a complete design system (colors, typography, spacing, buttons, inputs, cards). Save it as `design-system.md` — all subsequent pages will automatically match.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DJIONI_API_KEY` | Yes | Your DjioniDev API key (`djg_live_...`) |
| `GEMINI_MODEL` | No | Override model (default: `gemini-2.5-flash`) |

## License

MIT
