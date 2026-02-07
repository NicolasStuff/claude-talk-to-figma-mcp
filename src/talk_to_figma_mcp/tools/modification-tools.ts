import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sendCommandToFigma } from "../utils/websocket.js";
import { applyColorDefaults, applyDefault, FIGMA_DEFAULTS } from "../utils/defaults.js";
import { Color } from "../types/color.js";
import { blendModeSchema, constraintTypeSchema, colorSchema } from "../schemas/common.js";

/**
 * Register modification tools to the MCP server
 * This module contains tools for modifying existing elements in Figma
 * @param server - The MCP server instance
 */
export function registerModificationTools(server: McpServer): void {
  // Set Fill Color Tool
  server.tool(
    "set_fill_color",
    "Set the fill color of a node in Figma. Alpha component defaults to 1 (fully opaque) if not specified. Use alpha 0 for fully transparent.",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      r: z.number().min(0).max(1).describe("Red component (0-1)"),
      g: z.number().min(0).max(1).describe("Green component (0-1)"),
      b: z.number().min(0).max(1).describe("Blue component (0-1)"),
      a: z.number().min(0).max(1).optional().describe("Alpha component (0-1, defaults to 1 if not specified)"),
    },
    async ({ nodeId, r, g, b, a }) => {
      try {
        // Additional validation: Ensure RGB values are provided (they should not be undefined)
        if (r === undefined || g === undefined || b === undefined) {
          throw new Error("RGB components (r, g, b) are required and cannot be undefined");
        }
        
        // Apply default values safely - preserves opacity 0 for transparency
        const colorInput: Color = { r, g, b, a };
        const colorWithDefaults = applyColorDefaults(colorInput);
        
        const result = await sendCommandToFigma("set_fill_color", {
          nodeId,
          color: colorWithDefaults,
        });
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set fill color of node "${typedResult.name}" to RGBA(${r}, ${g}, ${b}, ${colorWithDefaults.a})`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting fill color: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Stroke Color Tool
  server.tool(
    "set_stroke_color",
    "Set the stroke color of a node in Figma (defaults: opacity 1, weight 1)",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      r: z.number().min(0).max(1).describe("Red component (0-1)"),
      g: z.number().min(0).max(1).describe("Green component (0-1)"),
      b: z.number().min(0).max(1).describe("Blue component (0-1)"),
      a: z.number().min(0).max(1).optional().describe("Alpha component (0-1)"),
      strokeWeight: z.number().min(0).optional().describe("Stroke weight >= 0)"),
    },
    async ({ nodeId, r, g, b, a, strokeWeight }) => {
      try {

        if (r === undefined || g === undefined || b === undefined) {
          throw new Error("RGB components (r, g, b) are required and cannot be undefined");
        }
        
        const colorInput: Color = { r, g, b, a };
        const colorWithDefaults = applyColorDefaults(colorInput);
        
        const strokeWeightWithDefault = applyDefault(strokeWeight, FIGMA_DEFAULTS.stroke.weight);
        
        const result = await sendCommandToFigma("set_stroke_color", {
          nodeId,
          color: colorWithDefaults,
          strokeWeight: strokeWeightWithDefault,
        });
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set stroke color of node "${typedResult.name}" to RGBA(${r}, ${g}, ${b}, ${colorWithDefaults.a}) with weight ${strokeWeightWithDefault}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting stroke color: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Move Node Tool
  server.tool(
    "move_node",
    "Move a node to a new position in Figma",
    {
      nodeId: z.string().describe("The ID of the node to move"),
      x: z.number().describe("New X position"),
      y: z.number().describe("New Y position"),
    },
    async ({ nodeId, x, y }) => {
      try {
        const result = await sendCommandToFigma("move_node", { nodeId, x, y });
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Moved node "${typedResult.name}" to position (${x}, ${y})`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error moving node: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Resize Node Tool
  server.tool(
    "resize_node",
    "Resize a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to resize"),
      width: z.number().positive().describe("New width"),
      height: z.number().positive().describe("New height"),
    },
    async ({ nodeId, width, height }) => {
      try {
        const result = await sendCommandToFigma("resize_node", {
          nodeId,
          width,
          height,
        });
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Resized node "${typedResult.name}" to width ${width} and height ${height}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error resizing node: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Delete Node Tool
  server.tool(
    "delete_node",
    "Delete a node from Figma",
    {
      nodeId: z.string().describe("The ID of the node to delete"),
    },
    async ({ nodeId }) => {
      try {
        await sendCommandToFigma("delete_node", { nodeId });
        return {
          content: [
            {
              type: "text",
              text: `Deleted node with ID: ${nodeId}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error deleting node: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Corner Radius Tool
  server.tool(
    "set_corner_radius",
    "Set the corner radius of a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      radius: z.number().min(0).describe("Corner radius value"),
      corners: z
        .array(z.boolean())
        .length(4)
        .optional()
        .describe(
          "Optional array of 4 booleans to specify which corners to round [topLeft, topRight, bottomRight, bottomLeft]"
        ),
    },
    async ({ nodeId, radius, corners }) => {
      try {
        const result = await sendCommandToFigma("set_corner_radius", {
          nodeId,
          radius,
          corners: corners || [true, true, true, true],
        });
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set corner radius of node "${typedResult.name}" to ${radius}px`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting corner radius: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Auto Layout Tool
  server.tool(
    "set_auto_layout",
    "Configure auto layout properties for a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to configure auto layout"),
      layoutMode: z.enum(["HORIZONTAL", "VERTICAL", "NONE"]).describe("Layout direction"),
      paddingTop: z.number().optional().describe("Top padding in pixels"),
      paddingBottom: z.number().optional().describe("Bottom padding in pixels"),
      paddingLeft: z.number().optional().describe("Left padding in pixels"),
      paddingRight: z.number().optional().describe("Right padding in pixels"),
      itemSpacing: z.number().optional().describe("Spacing between items in pixels"),
      primaryAxisAlignItems: z.enum(["MIN", "CENTER", "MAX", "SPACE_BETWEEN"]).optional().describe("Alignment along primary axis"),
      counterAxisAlignItems: z.enum(["MIN", "CENTER", "MAX"]).optional().describe("Alignment along counter axis"),
      layoutWrap: z.enum(["WRAP", "NO_WRAP"]).optional().describe("Whether items wrap to new lines"),
      strokesIncludedInLayout: z.boolean().optional().describe("Whether strokes are included in layout calculations")
    },
    async ({ nodeId, layoutMode, paddingTop, paddingBottom, paddingLeft, paddingRight, 
             itemSpacing, primaryAxisAlignItems, counterAxisAlignItems, layoutWrap, strokesIncludedInLayout }) => {
      try {
        const result = await sendCommandToFigma("set_auto_layout", { 
          nodeId, 
          layoutMode, 
          paddingTop, 
          paddingBottom, 
          paddingLeft, 
          paddingRight, 
          itemSpacing, 
          primaryAxisAlignItems, 
          counterAxisAlignItems, 
          layoutWrap, 
          strokesIncludedInLayout 
        });
        
        const typedResult = result as { name: string };
        return {
          content: [
            {
              type: "text",
              text: `Applied auto layout to node "${typedResult.name}" with mode: ${layoutMode}`
            }
          ]
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting auto layout: ${error instanceof Error ? error.message : String(error)}`
            }
          ]
        };
      }
    }
  );

  // Set Effects Tool
  server.tool(
    "set_effects",
    "Set the visual effects of a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      effects: z.array(
        z.object({
          type: z.enum(["DROP_SHADOW", "INNER_SHADOW", "LAYER_BLUR", "BACKGROUND_BLUR"]).describe("Effect type"),
          color: z.object({
            r: z.number().min(0).max(1).describe("Red (0-1)"),
            g: z.number().min(0).max(1).describe("Green (0-1)"),
            b: z.number().min(0).max(1).describe("Blue (0-1)"),
            a: z.number().min(0).max(1).describe("Alpha (0-1)")
          }).optional().describe("Effect color (for shadows)"),
          offset: z.object({
            x: z.number().describe("X offset"),
            y: z.number().describe("Y offset")
          }).optional().describe("Offset (for shadows)"),
          radius: z.number().optional().describe("Effect radius"),
          spread: z.number().optional().describe("Shadow spread (for shadows)"),
          visible: z.boolean().optional().describe("Whether the effect is visible"),
          blendMode: z.string().optional().describe("Blend mode")
        })
      ).describe("Array of effects to apply")
    },
    async ({ nodeId, effects }) => {
      try {
        const result = await sendCommandToFigma("set_effects", {
          nodeId,
          effects
        });
        
        const typedResult = result as { name: string, effects: any[] };
        
        return {
          content: [
            {
              type: "text",
              text: `Successfully applied ${effects.length} effect(s) to node "${typedResult.name}"`
            }
          ]
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting effects: ${error instanceof Error ? error.message : String(error)}`
            }
          ]
        };
      }
    }
  );

  // Set Effect Style ID Tool
  server.tool(
    "set_effect_style_id",
    "Apply an effect style to a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      effectStyleId: z.string().describe("The ID of the effect style to apply")
    },
    async ({ nodeId, effectStyleId }) => {
      try {
        const result = await sendCommandToFigma("set_effect_style_id", {
          nodeId,
          effectStyleId
        });
        
        const typedResult = result as { name: string, effectStyleId: string };
        
        return {
          content: [
            {
              type: "text",
              text: `Successfully applied effect style to node "${typedResult.name}"`
            }
          ]
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting effect style: ${error instanceof Error ? error.message : String(error)}`
            }
          ]
        };
      }
    }
  );

  // Rename Node Tool
  server.tool(
    "rename_node",
    "Rename a node (frame, component, group, etc.) in Figma",
    {
      nodeId: z.string().describe("The ID of the node to rename"),
      name: z.string().describe("The new name for the node"),
    },
    async ({ nodeId, name }) => {
      try {
        const result = await sendCommandToFigma("rename_node", {
          nodeId,
          name,
        });
        const typedResult = result as { id: string; name: string; oldName: string; type: string };
        return {
          content: [
            {
              type: "text",
              text: `Renamed ${typedResult.type} from "${typedResult.oldName}" to "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error renaming node: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Opacity Tool
  server.tool(
    "set_opacity",
    "Set the opacity of a node in Figma (0 = fully transparent, 1 = fully opaque)",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      opacity: z.number().min(0).max(1).describe("Opacity value (0-1)"),
    },
    async ({ nodeId, opacity }) => {
      try {
        const result = await sendCommandToFigma("set_opacity", { nodeId, opacity });
        const typedResult = result as { id: string; name: string; opacity: number };
        return {
          content: [
            {
              type: "text",
              text: `Set opacity of node "${typedResult.name}" to ${typedResult.opacity}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting opacity: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Visibility Tool
  server.tool(
    "set_visibility",
    "Set the visibility of a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      visible: z.boolean().describe("Whether the node should be visible"),
    },
    async ({ nodeId, visible }) => {
      try {
        const result = await sendCommandToFigma("set_visibility", { nodeId, visible });
        const typedResult = result as { id: string; name: string; visible: boolean };
        return {
          content: [
            {
              type: "text",
              text: `Set visibility of node "${typedResult.name}" to ${typedResult.visible}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting visibility: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Locked Tool
  server.tool(
    "set_locked",
    "Set the locked state of a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      locked: z.boolean().describe("Whether the node should be locked"),
    },
    async ({ nodeId, locked }) => {
      try {
        const result = await sendCommandToFigma("set_locked", { nodeId, locked });
        const typedResult = result as { id: string; name: string; locked: boolean };
        return {
          content: [
            {
              type: "text",
              text: `Set locked state of node "${typedResult.name}" to ${typedResult.locked}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting locked state: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Rotation Tool
  server.tool(
    "set_rotation",
    "Set the rotation of a node in Figma (in degrees)",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      rotation: z.number().min(-180).max(180).describe("Rotation angle in degrees (-180 to 180)"),
    },
    async ({ nodeId, rotation }) => {
      try {
        const result = await sendCommandToFigma("set_rotation", { nodeId, rotation });
        const typedResult = result as { id: string; name: string; rotation: number };
        return {
          content: [
            {
              type: "text",
              text: `Set rotation of node "${typedResult.name}" to ${typedResult.rotation} degrees`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting rotation: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Blend Mode Tool
  server.tool(
    "set_blend_mode",
    "Set the blend mode of a node in Figma",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      blendMode: blendModeSchema.describe("The blend mode to apply"),
    },
    async ({ nodeId, blendMode }) => {
      try {
        const result = await sendCommandToFigma("set_blend_mode", { nodeId, blendMode });
        const typedResult = result as { id: string; name: string; blendMode: string };
        return {
          content: [
            {
              type: "text",
              text: `Set blend mode of node "${typedResult.name}" to ${typedResult.blendMode}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting blend mode: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Image Fill Tool
  server.tool(
    "set_image_fill",
    "Set an image fill on a node in Figma using base64-encoded image data. Supports PNG, JPEG, GIF formats. Max 4096x4096 pixels. Images always exist as fills on nodes, never standalone.",
    {
      nodeId: z.string().describe("The ID of the node to apply the image fill to"),
      imageData: z.string().describe("Base64-encoded image data (PNG, JPEG, or GIF)"),
      scaleMode: z.enum(["FILL", "FIT", "TILE", "CROP"]).optional().describe("How the image is scaled within the node (default: FILL)"),
    },
    async ({ nodeId, imageData, scaleMode }) => {
      try {
        const result = await sendCommandToFigma("set_image_fill", {
          nodeId,
          imageData,
          scaleMode: scaleMode || "FILL",
        });
        const typedResult = result as { id: string; name: string; scaleMode: string };
        return {
          content: [
            {
              type: "text",
              text: `Set image fill on node "${typedResult.name}" with scale mode: ${typedResult.scaleMode}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting image fill: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Fill Style ID Tool
  server.tool(
    "set_fill_style_id",
    "Apply a fill style to a node in Figma by style ID. Use get_styles to find available style IDs.",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      styleId: z.string().describe("The ID of the fill style to apply"),
    },
    async ({ nodeId, styleId }) => {
      try {
        const result = await sendCommandToFigma("set_fill_style_id", { nodeId, styleId });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Applied fill style to node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting fill style: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Stroke Style ID Tool
  server.tool(
    "set_stroke_style_id",
    "Apply a stroke style to a node in Figma by style ID. Use get_styles to find available style IDs.",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      styleId: z.string().describe("The ID of the stroke style to apply"),
    },
    async ({ nodeId, styleId }) => {
      try {
        const result = await sendCommandToFigma("set_stroke_style_id", { nodeId, styleId });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Applied stroke style to node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting stroke style: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Constraints Tool
  server.tool(
    "set_constraints",
    "Set the constraints of a node in Figma (how it resizes relative to its parent). Does not work on children of auto layout unless layoutPositioning is ABSOLUTE.",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      horizontal: constraintTypeSchema.describe("Horizontal constraint (MIN=left, CENTER=center, MAX=right, STRETCH=left+right, SCALE=scale)"),
      vertical: constraintTypeSchema.describe("Vertical constraint (MIN=top, CENTER=center, MAX=bottom, STRETCH=top+bottom, SCALE=scale)"),
    },
    async ({ nodeId, horizontal, vertical }) => {
      try {
        const result = await sendCommandToFigma("set_constraints", { nodeId, horizontal, vertical });
        const typedResult = result as { id: string; name: string; constraints: { horizontal: string; vertical: string } };
        return {
          content: [
            {
              type: "text",
              text: `Set constraints of node "${typedResult.name}" to horizontal: ${typedResult.constraints.horizontal}, vertical: ${typedResult.constraints.vertical}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting constraints: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Gradient Fill Tool
  server.tool(
    "set_gradient_fill",
    "Set a gradient fill on a node in Figma. Supports linear, radial, angular, and diamond gradients. Requires at least 2 gradient stops.",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      gradientType: z.enum(["GRADIENT_LINEAR", "GRADIENT_RADIAL", "GRADIENT_ANGULAR", "GRADIENT_DIAMOND"]).describe("Type of gradient"),
      gradientStops: z.array(z.object({
        position: z.number().min(0).max(1).describe("Position along the gradient (0-1)"),
        color: colorSchema.describe("Color at this stop"),
      })).min(2).describe("Array of gradient stops (minimum 2)"),
      gradientTransform: z.array(z.array(z.number()).length(3)).length(2).optional()
        .describe("2x3 affine transform matrix. Default: [[1,0,0],[0,1,0]] for left-to-right linear gradient"),
    },
    async ({ nodeId, gradientType, gradientStops, gradientTransform }) => {
      try {
        const result = await sendCommandToFigma("set_gradient_fill", {
          nodeId,
          gradientType,
          gradientStops,
          gradientTransform: gradientTransform ?? [[1, 0, 0], [0, 1, 0]],
        });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set ${gradientType} gradient fill on node "${typedResult.name}" with ${gradientStops.length} stops`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting gradient fill: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Stroke Properties Tool
  server.tool(
    "set_stroke_properties",
    "Set advanced stroke properties of a node in Figma (alignment, cap, join, dash pattern, miter limit).",
    {
      nodeId: z.string().describe("The ID of the node to modify"),
      strokeAlign: z.enum(["INSIDE", "OUTSIDE", "CENTER"]).optional().describe("Stroke alignment relative to the node boundary"),
      strokeCap: z.enum(["NONE", "ROUND", "SQUARE", "ARROW_LINES", "ARROW_EQUILATERAL"]).optional().describe("Stroke cap style for line endpoints"),
      strokeJoin: z.enum(["MITER", "BEVEL", "ROUND"]).optional().describe("Stroke join style for corners"),
      dashPattern: z.array(z.number()).optional().describe("Array of dash and gap lengths, e.g. [10, 5] for 10px dash, 5px gap"),
      strokeMiterLimit: z.number().optional().describe("Miter limit for MITER stroke joins"),
    },
    async ({ nodeId, strokeAlign, strokeCap, strokeJoin, dashPattern, strokeMiterLimit }) => {
      try {
        const result = await sendCommandToFigma("set_stroke_properties", {
          nodeId,
          strokeAlign,
          strokeCap,
          strokeJoin,
          dashPattern,
          strokeMiterLimit,
        });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set stroke properties on node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting stroke properties: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Auto Layout Advanced Tool
  server.tool(
    "set_auto_layout_advanced",
    "Set advanced auto layout properties on a frame in Figma (sizing modes, reverse z-index, counter axis alignment for wrap, counter axis spacing).",
    {
      nodeId: z.string().describe("The ID of the auto layout frame to modify"),
      primaryAxisSizingMode: z.enum(["FIXED", "AUTO"]).optional().describe("Primary axis sizing: FIXED or AUTO (hug)"),
      counterAxisSizingMode: z.enum(["FIXED", "AUTO"]).optional().describe("Counter axis sizing: FIXED or AUTO (hug)"),
      layoutSizingHorizontal: z.enum(["FIXED", "HUG", "FILL"]).optional().describe("Horizontal sizing mode (newer API)"),
      layoutSizingVertical: z.enum(["FIXED", "HUG", "FILL"]).optional().describe("Vertical sizing mode (newer API)"),
      itemReverseZIndex: z.boolean().optional().describe("Whether to reverse the z-index order of items"),
      counterAxisAlignContent: z.enum(["AUTO", "SPACE_BETWEEN"]).optional().describe("Counter axis alignment for wrapped layouts"),
      counterAxisSpacing: z.number().optional().describe("Spacing between rows/columns in wrapped layouts (null for auto)"),
    },
    async ({ nodeId, primaryAxisSizingMode, counterAxisSizingMode, layoutSizingHorizontal, layoutSizingVertical, itemReverseZIndex, counterAxisAlignContent, counterAxisSpacing }) => {
      try {
        const result = await sendCommandToFigma("set_auto_layout_advanced", {
          nodeId,
          primaryAxisSizingMode,
          counterAxisSizingMode,
          layoutSizingHorizontal,
          layoutSizingVertical,
          itemReverseZIndex,
          counterAxisAlignContent,
          counterAxisSpacing,
        });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set advanced auto layout properties on node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting advanced auto layout: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );

  // Set Auto Layout Child Tool
  server.tool(
    "set_auto_layout_child",
    "Set auto layout child properties on a node that is inside an auto layout frame. Controls alignment, grow behavior, and positioning within the parent layout.",
    {
      nodeId: z.string().describe("The ID of the child node inside an auto layout frame"),
      layoutAlign: z.enum(["INHERIT", "STRETCH", "MIN", "MAX", "CENTER"]).optional().describe("Alignment of this child along the counter axis"),
      layoutGrow: z.number().min(0).max(1).optional().describe("0 = fixed size, 1 = fill remaining space along primary axis"),
      layoutPositioning: z.enum(["AUTO", "ABSOLUTE"]).optional().describe("AUTO = participates in layout flow, ABSOLUTE = positioned freely (ignores layout)"),
    },
    async ({ nodeId, layoutAlign, layoutGrow, layoutPositioning }) => {
      try {
        const result = await sendCommandToFigma("set_auto_layout_child", {
          nodeId,
          layoutAlign,
          layoutGrow,
          layoutPositioning,
        });
        const typedResult = result as { id: string; name: string };
        return {
          content: [
            {
              type: "text",
              text: `Set auto layout child properties on node "${typedResult.name}"`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error setting auto layout child properties: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    }
  );
}