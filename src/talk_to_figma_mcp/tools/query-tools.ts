import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sendCommandToFigma } from "../utils/websocket.js";

/**
 * Register query and navigation tools to the MCP server
 * This module contains tools for searching nodes and controlling the viewport in Figma
 * @param server - The MCP server instance
 */
export function registerQueryTools(server: McpServer): void {
  // Find Nodes by Type
  server.tool(
    "find_nodes_by_type",
    "Find all nodes of specific type(s) in the current page or under a parent node. Uses optimized search with findAllWithCriteria.",
    {
      types: z.array(z.string()).describe("Node types to search for: TEXT, FRAME, RECTANGLE, ELLIPSE, COMPONENT, INSTANCE, GROUP, VECTOR, LINE, POLYGON, STAR, SECTION, etc."),
      parentNodeId: z.string().optional().describe("Optional parent node ID to search within. Defaults to current page."),
      maxResults: z.number().optional().describe("Maximum number of results to return (default: 100)"),
    },
    async ({ types, parentNodeId, maxResults }) => {
      try {
        const result = await sendCommandToFigma("find_nodes_by_type", {
          types,
          parentNodeId,
          maxResults: maxResults ?? 100,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error finding nodes by type: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Find Nodes by Name
  server.tool(
    "find_nodes_by_name",
    "Find nodes by name with flexible matching (exact, contains, startsWith, regex). Searches current page or a specific subtree.",
    {
      name: z.string().describe("The name or pattern to search for"),
      nameMatch: z.enum(["exact", "contains", "startsWith", "regex"]).optional().describe("Matching mode (default: contains)"),
      parentNodeId: z.string().optional().describe("Optional parent node ID to search within. Defaults to current page."),
      caseSensitive: z.boolean().optional().describe("Whether matching is case-sensitive (default: false)"),
      maxResults: z.number().optional().describe("Maximum number of results to return (default: 100)"),
    },
    async ({ name, nameMatch, parentNodeId, caseSensitive, maxResults }) => {
      try {
        const result = await sendCommandToFigma("find_nodes_by_name", {
          name,
          nameMatch: nameMatch ?? "contains",
          parentNodeId,
          caseSensitive: caseSensitive ?? false,
          maxResults: maxResults ?? 100,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error finding nodes by name: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Set Selection
  server.tool(
    "set_selection",
    "Set the current selection in Figma to the specified nodes. Optionally scroll and zoom to show them.",
    {
      nodeIds: z.array(z.string()).describe("Array of node IDs to select"),
      focusViewport: z.boolean().optional().describe("Whether to scroll and zoom the viewport to show the selected nodes (default: false)"),
    },
    async ({ nodeIds, focusViewport }) => {
      try {
        const result = await sendCommandToFigma("set_selection", {
          nodeIds,
          focusViewport: focusViewport ?? false,
        });
        const typedResult = result as { selectedCount: number };
        return {
          content: [{ type: "text", text: `Selected ${typedResult.selectedCount} node(s)` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error setting selection: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Get Node Tree
  server.tool(
    "get_node_tree",
    "Get a hierarchical tree of nodes starting from a given node or the current page. Useful for understanding document structure.",
    {
      nodeId: z.string().optional().describe("Root node ID to start from. Defaults to current page."),
      depth: z.number().min(1).max(10).optional().describe("Maximum depth to traverse (1-10, default: 3)"),
      includeInvisible: z.boolean().optional().describe("Whether to include invisible nodes (default: true)"),
    },
    async ({ nodeId, depth, includeInvisible }) => {
      try {
        const result = await sendCommandToFigma("get_node_tree", {
          nodeId,
          depth: depth ?? 3,
          includeInvisible: includeInvisible ?? true,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error getting node tree: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Zoom to Node
  server.tool(
    "zoom_to_node",
    "Scroll and zoom the viewport to show the specified nodes in Figma.",
    {
      nodeIds: z.array(z.string()).describe("Array of node IDs to zoom to"),
    },
    async ({ nodeIds }) => {
      try {
        const result = await sendCommandToFigma("zoom_to_node", { nodeIds });
        return {
          content: [{ type: "text", text: `Viewport scrolled and zoomed to ${nodeIds.length} node(s)` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error zooming to node: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Zoom to Fit
  server.tool(
    "zoom_to_fit",
    "Zoom the viewport to fit all content on the current page.",
    {},
    async () => {
      try {
        const result = await sendCommandToFigma("zoom_to_fit", {});
        return {
          content: [{ type: "text", text: "Viewport zoomed to fit all content" }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error zooming to fit: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Get Viewport Info
  server.tool(
    "get_viewport_info",
    "Get current viewport information including center position, zoom level, and visible bounds.",
    {},
    async () => {
      try {
        const result = await sendCommandToFigma("get_viewport_info", {});
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error getting viewport info: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Set Viewport
  server.tool(
    "set_viewport",
    "Set the viewport center position and/or zoom level in Figma.",
    {
      centerX: z.number().optional().describe("X coordinate of the viewport center"),
      centerY: z.number().optional().describe("Y coordinate of the viewport center"),
      zoom: z.number().positive().optional().describe("Zoom level (e.g., 1 = 100%, 0.5 = 50%, 2 = 200%)"),
    },
    async ({ centerX, centerY, zoom }) => {
      try {
        const result = await sendCommandToFigma("set_viewport", { centerX, centerY, zoom });
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error setting viewport: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );

  // Find Nodes (generic multi-criteria search)
  server.tool(
    "find_nodes",
    "Find nodes using multiple criteria: type, name, visibility, locked state, dimensions. Pre-filters with findAllWithCriteria when types are provided for optimal performance.",
    {
      parentNodeId: z.string().optional().describe("Parent node ID to search within. Defaults to current page."),
      types: z.array(z.string()).optional().describe("Node types to filter by: TEXT, FRAME, RECTANGLE, ELLIPSE, COMPONENT, INSTANCE, GROUP, VECTOR, LINE, etc."),
      name: z.string().optional().describe("Name or pattern to match"),
      nameMatch: z.enum(["exact", "contains", "startsWith", "regex"]).optional().describe("Name matching mode (default: contains)"),
      visible: z.boolean().optional().describe("Filter by visibility"),
      locked: z.boolean().optional().describe("Filter by locked state"),
      hasChildren: z.boolean().optional().describe("Filter nodes that have (or don't have) children"),
      widthMin: z.number().optional().describe("Minimum width filter"),
      widthMax: z.number().optional().describe("Maximum width filter"),
      heightMin: z.number().optional().describe("Minimum height filter"),
      heightMax: z.number().optional().describe("Maximum height filter"),
      caseSensitive: z.boolean().optional().describe("Whether name matching is case-sensitive (default: false)"),
      maxResults: z.number().optional().describe("Maximum number of results to return (default: 100)"),
    },
    async ({ parentNodeId, types, name, nameMatch, visible, locked, hasChildren, widthMin, widthMax, heightMin, heightMax, caseSensitive, maxResults }) => {
      try {
        const result = await sendCommandToFigma("find_nodes", {
          parentNodeId,
          types,
          name,
          nameMatch: nameMatch ?? "contains",
          visible,
          locked,
          hasChildren,
          widthMin,
          widthMax,
          heightMin,
          heightMax,
          caseSensitive: caseSensitive ?? false,
          maxResults: maxResults ?? 100,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error finding nodes: ${error instanceof Error ? error.message : String(error)}` }],
        };
      }
    }
  );
}
