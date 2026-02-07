import { z } from "zod";

export const nodeIdSchema = z.string().describe("The ID of the node to modify");

export const colorSchema = z.object({
  r: z.number().min(0).max(1).describe("Red component (0-1)"),
  g: z.number().min(0).max(1).describe("Green component (0-1)"),
  b: z.number().min(0).max(1).describe("Blue component (0-1)"),
  a: z.number().min(0).max(1).optional().describe("Alpha component (0-1, defaults to 1)"),
});

export const positionSchema = {
  x: z.number().describe("X position"),
  y: z.number().describe("Y position"),
};

export const sizeSchema = {
  width: z.number().positive().describe("Width"),
  height: z.number().positive().describe("Height"),
};

export const fillColorSchema = z.object({
  r: z.number().min(0).max(1).describe("Red component (0-1)"),
  g: z.number().min(0).max(1).describe("Green component (0-1)"),
  b: z.number().min(0).max(1).describe("Blue component (0-1)"),
  a: z.number().min(0).max(1).optional().describe("Alpha component (0-1)"),
}).optional().describe("Fill color in RGBA format");

export const strokeColorSchema = z.object({
  r: z.number().min(0).max(1).describe("Red component (0-1)"),
  g: z.number().min(0).max(1).describe("Green component (0-1)"),
  b: z.number().min(0).max(1).describe("Blue component (0-1)"),
  a: z.number().min(0).max(1).optional().describe("Alpha component (0-1)"),
}).optional().describe("Stroke color in RGBA format");

export const blendModeSchema = z.enum([
  "PASS_THROUGH", "NORMAL", "DARKEN", "MULTIPLY", "LINEAR_BURN", "COLOR_BURN",
  "LIGHTEN", "SCREEN", "LINEAR_DODGE", "COLOR_DODGE", "OVERLAY", "SOFT_LIGHT",
  "HARD_LIGHT", "DIFFERENCE", "EXCLUSION", "HUE", "SATURATION", "COLOR", "LUMINOSITY"
]);

export const constraintTypeSchema = z.enum(["MIN", "CENTER", "MAX", "STRETCH", "SCALE"]);
