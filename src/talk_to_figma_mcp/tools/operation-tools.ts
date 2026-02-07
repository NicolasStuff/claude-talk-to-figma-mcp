import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sendCommandToFigma } from "../utils/websocket.js";

/**
 * Register operation tools to the MCP server
 * This module contains tools for boolean operations, masks, and undo management
 * @param server - The MCP server instance
 */
export function registerOperationTools(server: McpServer): void {
  // Boolean Operation Tool
  server.tool(
    "boolean_operation",
    "Perform a boolean operation (union, subtract, intersect, exclude) on two or more nodes in Figma. Uses figma.union/subtract/intersect/exclude (not the deprecated createBooleanOperation). Children remain editable inside the result.",
    {
      nodeIds: z.array(z.string()).min(2).describe("IDs of the nodes to combine (minimum 2)"),
      operation: z.enum(["UNION", "SUBTRACT", "INTERSECT", "EXCLUDE"]).describe("Boolean operation type"),
      name: z.string().optional().describe("Optional name for the resulting boolean operation node"),
    },
    async ({ nodeIds, operation, name }) => {
      try {
        const result = await sendCommandToFigma("boolean_operation", {
          nodeIds,
          operation,
          name,
        });
        const typedResult = result as { id: string; name: string; operation: string; childCount: number };
        return {
          content: [
            {
              type: "text",
              text: `Created ${operation} boolean operation "${typedResult.name}" with ID: ${typedResult.id}, containing ${typedResult.childCount} children`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error performing boolean operation: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Mask Tool
  server.tool(
    "set_mask",
    "Set a node as a mask in Figma. WARNING: A mask affects ALL sibling nodes that come after it in the layer order. Always group the mask and its target elements first to avoid unintended masking.",
    {
      nodeId: z.string().describe("The ID of the node to set as mask"),
      isMask: z.boolean().describe("Whether the node should be a mask"),
      maskType: z.enum(["ALPHA", "VECTOR"]).optional().describe("Mask type (default: ALPHA). ALPHA uses opacity, VECTOR uses shape outline."),
    },
    async ({ nodeId, isMask, maskType }) => {
      try {
        const result = await sendCommandToFigma("set_mask", {
          nodeId,
          isMask,
          maskType: maskType ?? "ALPHA",
        });
        const typedResult = result as { id: string; name: string; isMask: boolean; maskType: string };
        return {
          content: [
            {
              type: "text",
              text: `Set mask on node "${typedResult.name}": isMask=${typedResult.isMask}, maskType=${typedResult.maskType}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting mask: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Commit Undo Tool
  server.tool(
    "commit_undo",
    "Create a manual undo checkpoint in Figma. This allows the LLM to group multiple operations into a single undoable action, or to create explicit save points between operations.",
    {},
    async () => {
      try {
        const result = await sendCommandToFigma("commit_undo", {});
        return {
          content: [
            {
              type: "text",
              text: "Created undo checkpoint",
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error creating undo checkpoint: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );
}
