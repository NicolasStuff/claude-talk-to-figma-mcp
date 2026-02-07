import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sendCommandToFigma } from "../utils/websocket.js";

/**
 * Register batch operation tools to the MCP server
 * This module contains tools for bulk modifications in Figma
 * @param server - The MCP server instance
 */
export function registerBatchTools(server: McpServer): void {
  // Batch Set Properties Tool
  server.tool(
    "batch_set_properties",
    "Modify properties of multiple nodes in a single batch operation. Supports common properties like opacity, visible, locked, rotation, x, y, width, height, fills, strokes, etc. Limited to 50 operations per batch to avoid timeouts.",
    {
      operations: z.array(z.object({
        nodeId: z.string().describe("The ID of the node to modify"),
        properties: z.record(z.string(), z.any()).describe("Key-value pairs of properties to set (e.g., { opacity: 0.5, visible: true, locked: false })"),
      })).min(1).max(50).describe("Array of operations, each with a nodeId and properties to set (max 50)"),
    },
    async ({ operations }) => {
      try {
        const result = await sendCommandToFigma("batch_set_properties", {
          operations,
        });
        const typedResult = result as { successCount: number; errorCount: number; errors?: string[] };
        let text = `Batch update: ${typedResult.successCount} succeeded, ${typedResult.errorCount} failed`;
        if (typedResult.errors && typedResult.errors.length > 0) {
          text += `\nErrors:\n${typedResult.errors.join("\n")}`;
        }
        return {
          content: [{ type: "text", text }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error in batch operation: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );
}
