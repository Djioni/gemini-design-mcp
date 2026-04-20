# UI Design MCP

AI-powered frontend design via MCP — generate premium UI components, pages, and design systems from natural language.

## What it does

This MCP server turns natural language into production-grade frontend code:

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
2. **DjioniDev API key** — get yours at [djioni.dev/products/ui-design-mcp](https://djioni.dev/products/ui-design-mcp)

## Installation

```bash
npm install -g @djionidev/ui-design-mcp
```

## Configuration

### Claude Code

```bash
claude mcp add ui-design --env DJIONI_API_KEY=djd_live_your-key -- npx -y @djionidev/ui-design-mcp
```

### Claude Desktop / Cursor / Windsurf

```json
{
  "mcpServers": {
    "ui-design": {
      "command": "npx",
      "args": ["-y", "@djionidev/ui-design-mcp"],
      "env": {
        "DJIONI_API_KEY": "djd_live_your-key-here"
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
4. Receive complete, styled code

### Existing project

Pass your CSS/theme files as context so generated code matches your design system:

> "Create a settings page matching my existing design"

### Design system

On the first page, set `generateDesignSystem: true`. The tool returns both the code AND a complete design system (colors, typography, spacing, buttons, inputs, cards). Save it as `design-system.md` at your project root — all subsequent pages will automatically match.

## Billing

Each successful generation consumes 1 credit. Your monthly plan credits are used first, then any bonus credits from one-time top-ups. When you run out, the tool returns a clear upgrade link.

Manage your subscription and credit packs at [djioni.dev/products/ui-design-mcp](https://djioni.dev/products/ui-design-mcp).

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DJIONI_API_KEY` | Yes | Your DjioniDev API key (`djd_live_...`) |
| `LLM_MODEL` | No | Override the underlying model |
| `DJIONI_LICENSE_API_URL` | No | Override the license API URL (default: production) |

## License

MIT
