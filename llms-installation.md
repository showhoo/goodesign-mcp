# Installing Goodesign AI MCP Server (`goodesign-mcp`)

This guide is formatted for automated agent installers (Cline, Cursor, Claude Code, VS Code, Windsurf).

## Option 1: Remote Streamable HTTP (Recommended — No Local Install)

Use the hosted endpoint with either OAuth 2.1 or a personal API key (`gd_live_...` from [https://www.goodesign.io/account#mcp-api-keys](https://www.goodesign.io/account#mcp-api-keys)):

```json
{
  "mcpServers": {
    "goodesign": {
      "url": "https://www.goodesign.io/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_GOODESIGN_API_KEY"
      }
    }
  }
}
```

## Option 2: Local Stdio Bridge (`npx goodesign-mcp`)

Supports uploading local files via `local_image_path` and saving renders directly into `GOODESIGN_OUTPUT_DIR`:

```json
{
  "mcpServers": {
    "goodesign": {
      "command": "npx",
      "args": ["-y", "goodesign-mcp"],
      "env": {
        "GOODESIGN_API_KEY": "YOUR_GOODESIGN_API_KEY",
        "GOODESIGN_OUTPUT_DIR": "./goodesign-outputs"
      }
    }
  }
}
```

## Verification Step

1. Ask the agent to call `list_tools` or `list_styles`.
2. Confirm 6 tools (`list_tools`, `list_styles`, `get_account_status`, `edit_room_photo`, `generate_product_scene`, `get_generation_job`) and 34 interior style presets are returned.
3. New accounts include 5 free watermark-free credits (no credit card required), and anonymous web users can test 1 instant watermarked preview at [https://www.goodesign.io/virtual-staging](https://www.goodesign.io/virtual-staging).
