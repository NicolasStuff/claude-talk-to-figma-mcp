# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Claude Talk to Figma MCP is a Model Context Protocol plugin that enables AI tools (Claude Desktop, Cursor) to interact with Figma. The system has three decoupled components connected via WebSocket:

```
AI Client <-> MCP Server (stdio) <-> WebSocket Relay (port 3055) <-> Figma Plugin
```

## Commands

```bash
# Build
bun run build            # Build with tsup (CJS + ESM to dist/)
bun run dev              # Watch mode build

# Run
bun run start            # Start MCP server
bun run socket           # Start WebSocket relay server

# Test
bun run test             # Run all Jest tests
bun run test:watch       # Watch mode
bun run test:coverage    # With coverage
bun run test:integration # Guided integration tests (interactive)

# Package
bun run build:dxt        # Build and create DXT package
```

## Architecture

### MCP Server (`src/talk_to_figma_mcp/`)
- **`server.ts`**: Entry point. Creates McpServer, registers tools/prompts, connects via stdio transport.
- **`tools/`**: Tool categories registered via `register*Tools(server)` pattern. Each tool uses Zod schemas for validation and sends commands via `sendCommandToFigma()`.
  - `document-tools.ts` — document info, selection, export, pages
  - `creation-tools.ts` — shapes, frames, text, groups, clones
  - `modification-tools.ts` — colors, positioning, sizing, effects, auto layout
  - `text-tools.ts` — text content, fonts, styling
  - `component-tools.ts` — component instances, sets
- **`utils/websocket.ts`**: WebSocket connection, channel management, command routing with UUID-tracked pending requests.
- **`utils/defaults.ts`**: Handles falsy value preservation (critical: `opacity=0` must not become `opacity=1`).
- **`utils/logger.ts`**: Logs to stderr to avoid interfering with stdio MCP transport.
- **`config/config.ts`**: CLI args parsing (`--server=`, `--port=`, `--reconnect-interval=`).

### WebSocket Relay (`src/socket.ts`)
Bun-native HTTP/WebSocket server on port 3055. Routes messages between MCP server and Figma plugin via named channels. Has `/status` health endpoint.

### Figma Plugin (`src/claude_mcp_plugin/`)
- `code.js`: Main thread with Figma API access, handles all commands.
- `ui.html`: WebSocket client in iframe.
- Installed manually via Figma Development mode by importing `manifest.json`.

## Key Patterns

- **Color values**: 0-1 float range (Figma convention), not 0-255.
- **Channel flow**: `join_channel` must be called before sending any other commands.
- **Logging**: Always use the stderr logger, never `console.log` (breaks stdio transport).
- **Default values**: Use `applyDefault()`/`applyColorDefaults()` from `utils/defaults.ts` — they preserve falsy values like `0`.
- **ESM project**: `"type": "module"` in package.json. Bun is the primary runtime/package manager.
- **DXT packaging**: Entry point is `dist/talk_to_figma_mcp/server.cjs` (CJS for DXT compatibility).

## Testing

Tests use Jest with ts-jest in ESM mode. Path alias `@/` maps to `src/`.
- **Unit tests** (`tests/unit/`): Pure utility function tests.
- **Integration tests** (`tests/integration/`): Mock WebSocket layer, test tool registration and Zod validation.
- Run a single test: `bunx jest tests/unit/utils/defaults.test.ts`
