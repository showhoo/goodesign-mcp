# goodesign-mcp

[![MCP Registry](https://img.shields.io/badge/MCP_Registry-io.goodesign%2Fmcp-1f6feb)](https://registry.modelcontextprotocol.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Goodesign AI MCP connector](https://glama.ai/mcp/connectors/io.goodesign/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.goodesign/mcp)
[![showhoo/goodesign-mcp MCP server](https://glama.ai/mcp/servers/showhoo/goodesign-mcp/badges/score.svg)](https://glama.ai/mcp/servers/showhoo/goodesign-mcp)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/showhoo/goodesign-mcp)

Official zero-dependency Model Context Protocol (MCP) stdio bridge and Streamable HTTP manifest for **[Goodesign AI](https://www.goodesign.io/mcp)** — AI virtual staging, interior redesign across 31 style guides (34 Studio/MCP style presets), real-estate photo enhancement, exterior edits, and e-commerce product scene generation from a single photo.

Operated by Henan Showhoo Industrial Co., Ltd. (Ruzhou, Pingdingshan, Henan, China). Goodesign AI (`goodesign.io`) is not affiliated with Anita Goodesign (embroidery), GOODesign (Seoul product design studio), or GooDesign (`goodesign.ca`, Halifax interior design).

## Capabilities

- **6 MCP Tools (`list_tools`, `list_styles`, `get_account_status`, `edit_room_photo`, `generate_product_scene`, `get_generation_job`)**
- **21 Live Web Tools (20 MCP Design Workflows + Retouch Studio on web)**: `virtual-staging`, `empty-your-space`, `redesign-furnished-rooms`, `interior-home-renovation`, `repaint-wall`, `day-to-dusk`, `sky-replacement`, `object-removal`, `add-pool`, `image-enhancement`, `image-upscale`, `lawn-replacement`, `render-exterior-structures`, `add-furniture-objects`, `swap-furniture-objects`, `furniture-facelift`, `restyle-surfaces`, `seasonal-reset`, `festive-flip`, `product-scenes` (`stage` / `edit`), plus interactive [Retouch Studio](https://www.goodesign.io/retouch) on the web.
- **Local File Support (`goodesign-mcp` bridge)**:
  - `local_image_path`: validates JPG/PNG/WebP magic bytes locally (`<= 10 MB`) and uploads cleanly via `/api/mcp/upload`.
  - `save_to_path`: downloads finished renders into `GOODESIGN_OUTPUT_DIR` (jailed to prevent path traversal or accidental overwrites).
- **Direct Remote Streamable HTTP**: connect without installing anything using `https://www.goodesign.io/api/mcp` (`2025-11-25` / `2025-06-18` / `2025-03-26`).

---

## Quick Start

Create a free account and generate an API key (`gd_live_...`) at **[https://www.goodesign.io/account#mcp-api-keys](https://www.goodesign.io/account#mcp-api-keys)**.

### Option A — Remote Streamable HTTP (No Local Install)

**Claude Code:**
```bash
claude mcp add --transport http goodesign https://www.goodesign.io/api/mcp \
  --header "Authorization: Bearer gd_live_YOUR_API_KEY"
```

**Cursor (`~/.cursor/mcp.json`) & VS Code (`.vscode/mcp.json`):**
```json
{
  "mcpServers": {
    "goodesign": {
      "url": "https://www.goodesign.io/api/mcp",
      "headers": {
        "Authorization": "Bearer gd_live_YOUR_API_KEY"
      }
    }
  }
}
```
> One-click **Add to Cursor** and **Install in VS Code** buttons are also available on [https://www.goodesign.io/mcp](https://www.goodesign.io/mcp).

**Codex CLI:**
```bash
codex mcp add goodesign --url https://www.goodesign.io/api/mcp --bearer-token-env-var GOODESIGN_API_KEY
```

### Option B — Local Stdio Bridge (`npx goodesign-mcp`)

Use this when you want the agent to upload photos directly from your local disk (`local_image_path`) and save outputs into a project folder (`save_to_path`):

```json
{
  "mcpServers": {
    "goodesign": {
      "command": "npx",
      "args": ["-y", "goodesign-mcp"],
      "env": {
        "GOODESIGN_API_KEY": "gd_live_YOUR_API_KEY",
        "GOODESIGN_OUTPUT_DIR": "./goodesign-outputs"
      }
    }
  }
}
```

## Security & Privacy
- API keys use prefix `gd_live_`, are SHA-256 hashed at rest, and can be revoked anytime from your Goodesign account.
- Zero third-party runtime dependencies in `goodesign-mcp` (Node.js >= 20 built-ins only).
- Signed render URLs expire after 15 minutes (`Cache-Control: private, no-store`).

## Glama Listing & MCP Inspector

Browse all 6 Goodesign AI tools, inspect quality scores and endpoint health, or test the server live in your browser with [Glama MCP Inspector](https://glama.ai/mcp/inspector):

- **Glama Connector (`io.goodesign/mcp`)**: [https://glama.ai/mcp/connectors/io.goodesign/mcp](https://glama.ai/mcp/connectors/io.goodesign/mcp)
- **Glama Server (`showhoo/goodesign-mcp`)**: [https://glama.ai/mcp/servers/showhoo/goodesign-mcp](https://glama.ai/mcp/servers/showhoo/goodesign-mcp)

## Links
- Developer Documentation: [https://www.goodesign.io/mcp](https://www.goodesign.io/mcp)
- Server Card: [https://www.goodesign.io/.well-known/mcp/server-card.json](https://www.goodesign.io/.well-known/mcp/server-card.json)
- Privacy Policy: [https://www.goodesign.io/privacy-policy](https://www.goodesign.io/privacy-policy)
- Agent Skill Definition: [`SKILL.md`](./SKILL.md)

## License
MIT © 2026 [Goodesign AI](https://www.goodesign.io)

## Maintainer

<p>
  <a href="https://isot.si/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://isot.si/assets/brand/badge-maintained-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="https://isot.si/assets/brand/badge-maintained-light.svg">
      <img alt="Powered by isot.si" src="https://isot.si/assets/brand/badge-maintained-dark.svg" height="28">
    </picture>
  </a>
</p>
