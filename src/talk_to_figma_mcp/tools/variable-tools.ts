import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sendCommandToFigma } from "../utils/websocket.js";

/**
 * Register variable tools to the MCP server
 * This module contains tools for working with Figma variables and variable collections
 * @param server - The MCP server instance
 */
export function registerVariableTools(server: McpServer): void {
  // Get Variables Tool
  server.tool(
    "get_variables",
    "Get all local variables and variable collections from the current Figma document. Optionally filter by variable type. Uses async API methods (sync methods are deprecated).",
    {
      type: z.enum(["BOOLEAN", "FLOAT", "STRING", "COLOR"]).optional().describe("Optional variable type to filter by"),
    },
    async ({ type }) => {
      try {
        const result = await sendCommandToFigma("get_variables", {
          type: type || undefined,
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error getting variables: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Create Variable Tool
  server.tool(
    "create_variable",
    "Create a new variable in a Figma variable collection. If the collection does not exist, it will be created. Uses async API methods (sync methods are deprecated).",
    {
      collectionName: z.string().describe("Name of the variable collection (created if it doesn't exist)"),
      variableName: z.string().describe("Name of the variable to create"),
      resolvedType: z.enum(["BOOLEAN", "FLOAT", "STRING", "COLOR"]).describe("The type of the variable"),
      value: z.any().describe("Initial value for the variable. Boolean for BOOLEAN, number for FLOAT, string for STRING, {r,g,b,a} object (0-1) for COLOR"),
    },
    async ({ collectionName, variableName, resolvedType, value }) => {
      try {
        const result = await sendCommandToFigma("create_variable", {
          collectionName,
          variableName,
          resolvedType,
          value,
        });
        const typedResult = result as { id: string; name: string; resolvedType: string; collectionName: string };
        return {
          content: [
            {
              type: "text",
              text: `Created variable "${typedResult.name}" (type: ${typedResult.resolvedType}) in collection "${typedResult.collectionName}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error creating variable: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Bind Variable to Node Tool
  server.tool(
    "bind_variable_to_node",
    "Bind a variable to a specific property of a node in Figma. Use get_variables first to obtain variable IDs. The field parameter specifies which property to bind (e.g., 'fills', 'opacity', 'itemSpacing').",
    {
      nodeId: z.string().describe("The ID of the node to bind the variable to"),
      field: z.string().describe("The property field to bind (e.g., 'fills', 'opacity', 'itemSpacing', 'topLeftRadius', 'visible', etc.)"),
      variableId: z.string().describe("The ID of the variable to bind (obtain from get_variables)"),
    },
    async ({ nodeId, field, variableId }) => {
      try {
        const result = await sendCommandToFigma("bind_variable_to_node", {
          nodeId,
          field,
          variableId,
        });
        const typedResult = result as { id: string; name: string; field: string; variableId: string };
        return {
          content: [
            {
              type: "text",
              text: `Bound variable "${typedResult.variableId}" to field "${typedResult.field}" on node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error binding variable to node: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );
}
