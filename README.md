# Generate PDF Templates for Your Project (`codepdf`)

A portable, standards-compliant **Agent Skill** (`SKILL.md` + `references/` + `scripts/`) that detects your project's language and runtime first, then generates, edits, and previews production PDF templates, Draft 2020-12 JSON Schemas, and runnable PDF code across **23 PDF libraries in 8 languages**.

- **Website:** https://codepdf.dev
- **Skill Endpoint:** https://skill.codepdf.dev (also via RFC Well-Known on `https://codepdf.dev`)
- **Remote MCP Server (Zero-Auth Streamable HTTP):** `https://mcp.codepdf.dev`

## 1-Command Install (`skills.sh` CLI)

Install across your detected coding agents via [skills.sh](https://skills.sh):

```bash
# Install from GitHub (codepdflabs/codepdf-skills)
npx skills add codepdflabs/codepdf-skills

# Install globally for specific agents (e.g. Claude Code, Cursor, Codex, Antigravity)
npx skills add codepdflabs/codepdf-skills -g -a claude-code cursor codex antigravity

# Or install directly via RFC Agent Skills Well-Known Discovery
npx skills add https://codepdf.dev
```

### Optional: Mount the Remote CodePDF MCP Server

The skill includes a zero-dependency Node.js fallback (`scripts/invoke-codepdf.mjs`) when MCP is not mounted, or you can mount the live Streamable HTTP MCP server in 1 line:

```bash
# Claude Code
claude mcp add --transport http codepdf https://mcp.codepdf.dev
```

```json
{
  "mcpServers": {
    "codepdf": {
      "url": "https://mcp.codepdf.dev"
    }
  }
}
```

## Included Files

```text
codepdf-skills/
├── README.md                             # Installation guide across AI coding agents
└── skills/
    └── pdf-templates/
        ├── SKILL.md                      # Primary agent instructions + 8-Language × 23-Library Selection Matrix
        ├── references/
        │   ├── tools-and-schema.md       # Stateless coding-agent tools (discover_templates, create_template, edit_template) & catalog resources
        │   └── libraries-and-runtimes.md # All 23 PDF libraries across 8 languages, runtime environments & caveats
        └── scripts/
            └── invoke-codepdf.mjs        # Stateless zero-dependency Node.js CLI fallback calling https://codepdf.dev/api/mcp
```

## Supported Languages & PDF Libraries (23 Engines across 8 Languages)

| Language / Runtime | Supported PDF Libraries |
|---|---|
| **JavaScript / TypeScript (Node.js, Next.js, Browser & Edge)** | `@react-pdf/renderer`, `pdf-lib`, `jsPDF`, `pdfmake`, `PDFKit`, `Puppeteer`, `Playwright`, `HTML / Print CSS` |
| **Python** | `ReportLab`, `WeasyPrint`, `fpdf2`, `xhtml2pdf` |
| **PHP** | `Dompdf`, `TCPDF`, `FPDF` |
| **Rust** | `printpdf`, `lopdf`, `pdf-writer` |
| **Go** | `gpdf`, `gofpdf` |
| **C# / .NET** | `QuestPDF` |
| **Java** | `Apache PDFBox` |
| **Ruby** | `Prawn` |

> **AcroForm Privacy Guarantee:** Interactive AcroForm fields (`FormTextField`, `Checkbox`, `RadioButton`, `Dropdown`, `Signature`) are never pre-filled with sample data or bound to `dataModel` — they remain strictly empty for the person filling out the PDF.

## Manual Install by Agent

- **Claude Code:** Copy into `.claude/skills/codepdf/` (project) or `~/.claude/skills/codepdf/` (global), or install [`codepdflabs/codepdf-claude-plugin`](https://github.com/codepdflabs/codepdf-claude-plugin).
- **Cursor:** Copy into `.cursor/skills/codepdf/` or `.agents/skills/codepdf/`, or install [`codepdflabs/codepdf-cursor-plugin`](https://github.com/codepdflabs/codepdf-cursor-plugin).
- **OpenAI Codex:** Copy into `.agents/skills/codepdf/` or `~/.codex/skills/codepdf/`, or install [`codepdflabs/codepdf-codex-plugin`](https://github.com/codepdflabs/codepdf-codex-plugin).
- **Google Antigravity:** Copy into `.agents/skills/codepdf/` or `~/.gemini/config/skills/codepdf/`, or install [`codepdflabs/codepdf-antigravity-plugin`](https://github.com/codepdflabs/codepdf-antigravity-plugin).
- **Gemini CLI:** `gemini extensions install https://github.com/codepdflabs/codepdf-gemini-extension`
- **VS Code / GitHub Copilot:** See [`codepdflabs/codepdf-vscode`](https://github.com/codepdflabs/codepdf-vscode).
- **OpenCode & Pi (`pi.dev`):** See [`codepdflabs/opencode-codepdf`](https://github.com/codepdflabs/opencode-codepdf) and [`codepdflabs/pi-codepdf`](https://github.com/codepdflabs/pi-codepdf).

## CLI Fallback Smoke Test

When running outside an MCP host, invoke the zero-dependency helper script directly:

```bash
# Discover matching built-in PDF templates via discover_templates
node ./scripts/invoke-codepdf.mjs tool discover_templates --args '{"query":"SaaS subscription invoice","limit":5}'

# List Python PDF libraries and runtime caveats
node ./scripts/invoke-codepdf.mjs libraries --runtime py

# Create a template + Draft 2020-12 JSON Schema + runnable React-PDF code
node ./scripts/invoke-codepdf.mjs tool create_template --args '{
  "templateSlug": "invoice-saas-subscription",
  "library": "react-pdf-renderer",
  "title": "Acme Cloud Invoice"
}'
```
