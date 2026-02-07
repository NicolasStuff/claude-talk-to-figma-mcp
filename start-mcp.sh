#!/bin/bash
cd /Users/nicolasivorra/claude-talk-to-figma-mcp
exec node dist/talk_to_figma_mcp/server.js 2>/tmp/figma-mcp-debug.log
