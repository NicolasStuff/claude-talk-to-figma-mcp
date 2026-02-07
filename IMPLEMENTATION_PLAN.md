# Plan d'implémentation — Features manquantes Claude Talk to Figma MCP

> Ce fichier est la source de vérité pour l'implémentation. Il est mis à jour par les teammates au fur et à mesure de leur avancement.

## Statut global

| Phase | Description | Statut | Progression |
|-------|------------|--------|-------------|
| Phase 0 | Refactoring préparatoire | DONE | 2/3 |
| Phase 1 | Propriétés visuelles de base | DONE | 9/9 |
| Phase 2 | Recherche & Navigation | DONE | 10/10 |
| Phase 3 | Features visuelles avancées | DONE | 10/10 |
| Phase 4 | Features expert | IN PROGRESS | 3/4 |

---

## Architecture du flux de commandes (pattern à suivre)

Pour ajouter une feature, il faut modifier **3 endroits** :

### 1. MCP Tool (TypeScript) — `src/talk_to_figma_mcp/tools/*.ts`
```typescript
server.tool(
  "nom_commande",
  "Description pour l'IA",
  { /* Zod schema */ },
  async (params) => {
    try {
      const result = await sendCommandToFigma("nom_commande", { ...params });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }] };
    }
  }
);
```

### 2. Type FigmaCommand — `src/talk_to_figma_mcp/types/index.ts`
Ajouter le nom de la commande au type union `FigmaCommand`.

### 3. Plugin Handler (JavaScript) — `src/claude_mcp_plugin/code.js`
- Ajouter le case dans le switch de `handleCommand()` (~ligne 94-212)
- Implémenter la fonction async qui utilise l'API Figma
- Pattern de lookup node :
```javascript
async function maFonction(params) {
  const { nodeId, ...rest } = params;
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error(`Node not found: ${nodeId}`);
  if (!("propriete" in node)) throw new Error(`Node does not support propriete`);
  node.propriete = rest.valeur;
  return { id: node.id, name: node.name, propriete: node.propriete };
}
```

### 4. Enregistrement — `src/talk_to_figma_mcp/tools/index.ts`
Si un nouveau fichier de tools est créé, ajouter `registerXxxTools(server)` dans `registerAllTools()`.

### Conventions critiques
- **Couleurs** : float 0-1 (convention Figma), JAMAIS 0-255
- **Defaults** : Utiliser `applyDefault()` de `utils/defaults.ts` — préserve les valeurs falsy (`opacity=0`)
- **Logging** : Toujours `logger.error/info()` vers stderr, JAMAIS `console.log`
- **Channel** : `join_channel` obligatoire avant toute commande
- **Font loading** : Requis avant toute modification de texte — `await figma.loadFontAsync(node.fontName)`

---

## Phase 0 — Refactoring préparatoire

### 0.1 Extraire schemas Zod communs
- **Fichier à créer** : `src/talk_to_figma_mcp/schemas/common.ts`
- **Statut** : DONE
- **Contenu** :
```typescript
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
```
- **Ensuite** : Remplacer toutes les duplications dans creation-tools.ts, modification-tools.ts, text-tools.ts, component-tools.ts
- **Attention** : Ne PAS changer le comportement, seulement extraire les schemas dupliqués

### 0.2 Créer wrapper `createTool()`
- **Fichier à créer** : `src/talk_to_figma_mcp/utils/tool-factory.ts`
- **Statut** : TODO
- **Note** : OPTIONNEL pour Phase 1. Peut être fait après si ça ralentit. Le pattern try/catch actuel fonctionne.

### 0.3 Ajouter `commitUndo` dans le plugin après chaque commande
- **Fichier** : `src/claude_mcp_plugin/code.js`
- **Statut** : DONE
- **API** : `figma.commitUndo()` — crée un checkpoint dans l'historique undo
- **Pourquoi** : Sans ça, TOUTES les actions du plugin = 1 seul undo. Avec, chaque commande MCP = 1 undo séparé
- **Implémentation** : Appeler `figma.commitUndo()` à la fin du handler `handleCommand()`, après chaque commande réussie
- **Piège** : Ne PAS appeler en cas d'erreur (pas de commit d'un état invalide)

---

## Phase 1 — Propriétés visuelles de base

### 1.1 `set_opacity`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.opacity` — `number` (0 à 1)
- **Disponible sur** : Tous les `SceneNode` SAUF `SectionNode`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), opacity: z.number().min(0).max(1) }
```
- **PIEGE CRITIQUE** : `opacity: 0` est falsy en JS. Utiliser `applyDefault()` si on a des defaults, ou simplement assigner directement car c'est un paramètre requis ici.
- **Handler plugin** :
```javascript
async function setOpacity(params) {
  const { nodeId, opacity } = params;
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error(`Node not found: ${nodeId}`);
  if (!("opacity" in node)) throw new Error("Node does not support opacity");
  node.opacity = opacity;
  return { id: node.id, name: node.name, opacity: node.opacity };
}
```

### 1.2 `set_visibility`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.visible` — `boolean`
- **Disponible sur** : Tous les `SceneNode`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), visible: z.boolean() }
```
- **Handler plugin** :
```javascript
async function setVisibility(params) {
  const { nodeId, visible } = params;
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error(`Node not found: ${nodeId}`);
  node.visible = visible;
  return { id: node.id, name: node.name, visible: node.visible };
}
```

### 1.3 `set_locked`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.locked` — `boolean`
- **Disponible sur** : Tous les `SceneNode`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), locked: z.boolean() }
```

### 1.4 `set_rotation`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.rotation` — `number` (-180 à 180 degrés)
- **Disponible sur** : Tous les `SceneNode`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), rotation: z.number().min(-180).max(180) }
```
- **PIEGE** : Modifier `rotation` modifie aussi `relativeTransform` (m00, m01, m10, m11). C'est en DEGRES, pas en radians.

### 1.5 `set_blend_mode`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.blendMode` — `BlendMode` (19 valeurs)
- **Valeurs** : `PASS_THROUGH | NORMAL | DARKEN | MULTIPLY | LINEAR_BURN | COLOR_BURN | LIGHTEN | SCREEN | LINEAR_DODGE | COLOR_DODGE | OVERLAY | SOFT_LIGHT | HARD_LIGHT | DIFFERENCE | EXCLUSION | HUE | SATURATION | COLOR | LUMINOSITY`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), blendMode: blendModeSchema }
```
- **PIEGE** : `PASS_THROUGH` est spécifique aux layers (pas aux paints/effets). `SectionNode` ne supporte PAS blendMode.

### 1.6 `set_constraints`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** : `node.constraints` — `{ horizontal: ConstraintType, vertical: ConstraintType }`
- **ConstraintType** : `MIN | CENTER | MAX | STRETCH | SCALE`
  - `MIN` = Pin to left/top
  - `MAX` = Pin to right/bottom
  - `CENTER` = Center relative to parent
  - `STRETCH` = Stretch with both edges
  - `SCALE` = Scale proportionally
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  horizontal: z.enum(["MIN", "CENTER", "MAX", "STRETCH", "SCALE"]),
  vertical: z.enum(["MIN", "CENTER", "MAX", "STRETCH", "SCALE"]),
}
```
- **PIEGE** : Ne fonctionne PAS sur les enfants d'auto layout, SAUF si `layoutPositioning = "ABSOLUTE"`.

### 1.7 `set_text_align`
- **Statut** : DONE
- **Fichiers** : `text-tools.ts`, `types/index.ts`, `code.js`
- **API Figma** :
  - `node.textAlignHorizontal` — `"LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED"`
  - `node.textAlignVertical` — `"TOP" | "CENTER" | "BOTTOM"`
  - `node.textAutoResize` — `"NONE" | "HEIGHT" | "WIDTH_AND_HEIGHT" | "TRUNCATE"`
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  textAlignHorizontal: z.enum(["LEFT", "CENTER", "RIGHT", "JUSTIFIED"]).optional(),
  textAlignVertical: z.enum(["TOP", "CENTER", "BOTTOM"]).optional(),
  textAutoResize: z.enum(["NONE", "HEIGHT", "WIDTH_AND_HEIGHT", "TRUNCATE"]).optional(),
}
```
- **PIEGE CRITIQUE** : La font DOIT être chargée avant modification ! Pattern :
```javascript
if (node.fontName !== figma.mixed) {
  await figma.loadFontAsync(node.fontName);
} else {
  // Mixed fonts — charger toutes les fonts du node
  const fonts = node.getRangeAllFontNames(0, node.characters.length);
  for (const font of fonts) {
    await figma.loadFontAsync(font);
  }
}
```

### 1.8 `create_vector` (MCP tool seulement — le plugin handler EXISTE DÉJÀ)
- **Statut** : DONE
- **Fichiers** : `creation-tools.ts`, `types/index.ts` (code.js DÉJÀ FAIT lignes 3259 et 191)
- **API Figma** : `figma.createVector()` + `node.vectorPaths`
- **VectorPaths** :
```typescript
node.vectorPaths = [{
  windingRule: "EVENODD" | "NONE" | "NONZERO",
  data: "M 0 100 L 100 100 L 50 0 Z"  // SVG path syntax
}];
```
- **Schema Zod** (basé sur le handler existant dans code.js) :
```typescript
{
  x: z.number(),
  y: z.number(),
  name: z.string().optional(),
  parentId: z.string().optional(),
  vectorPaths: z.array(z.object({
    windingRule: z.enum(["EVENODD", "NONE", "NONZERO"]),
    data: z.string().describe("SVG path data string, must start with M"),
  })).optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  fillColor: colorSchema.optional(),
  strokeColor: colorSchema.optional(),
  strokeWeight: z.number().optional(),
}
```
- **PIEGE** : Les paths DOIVENT commencer par `M`. Après set de `vectorPaths`, la position du node se recalcule automatiquement.

### 1.9 `create_line` (MCP tool seulement — le plugin handler EXISTE DÉJÀ)
- **Statut** : DONE
- **Fichiers** : `creation-tools.ts`, `types/index.ts` (code.js DÉJÀ FAIT lignes 3353 et 193)
- **Schema Zod** (basé sur le handler existant dans code.js) :
```typescript
{
  x: z.number(),
  y: z.number(),
  length: z.number().positive().optional().describe("Length of the line, default 100"),
  name: z.string().optional(),
  parentId: z.string().optional(),
  strokeColor: colorSchema.optional(),
  strokeWeight: z.number().optional(),
  rotation: z.number().optional(),
  strokeCap: z.enum(["NONE", "ROUND", "SQUARE", "ARROW_LINES", "ARROW_EQUILATERAL"]).optional(),
}
```

---

## Phase 2 — Recherche & Navigation

### 2.1 `find_nodes_by_type`
- **Statut** : DONE
- **Fichier MCP à créer** : `src/talk_to_figma_mcp/tools/query-tools.ts` avec `registerQueryTools(server)`
- **Fichier plugin** : `code.js`
- **API** : `node.findAllWithCriteria({ types: [...] })` — très performant
- **Optimisation** : `figma.skipInvisibleInstanceChildren = true` avant la recherche (centaines de fois plus rapide)
- **Schema Zod** :
```typescript
{
  types: z.array(z.string()).describe("Node types: TEXT, FRAME, RECTANGLE, ELLIPSE, COMPONENT, INSTANCE, GROUP, VECTOR, LINE, etc."),
  parentNodeId: z.string().optional(),
  maxResults: z.number().optional().default(100),
}
```
- **Retour** : `{ count, totalFound, nodes: [{ id, name, type, visible }] }`

### 2.2 `find_nodes_by_name`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `node.findAll(callback)` avec matching sur `node.name`
- **Schema Zod** :
```typescript
{
  name: z.string(),
  nameMatch: z.enum(["exact", "contains", "startsWith", "regex"]).optional().default("contains"),
  parentNodeId: z.string().optional(),
  caseSensitive: z.boolean().optional().default(false),
  maxResults: z.number().optional().default(100),
}
```
- **PIEGE perf** : `findAll` parcourt TOUT le sous-arbre. Sur gros documents (dizaines de milliers de nodes), utiliser `figma.skipInvisibleInstanceChildren = true` et limiter les résultats.

### 2.3 `set_selection`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `figma.currentPage.selection = [node1, node2]`
- **Schema Zod** :
```typescript
{
  nodeIds: z.array(z.string()),
  focusViewport: z.boolean().optional().default(false),
}
```
- **PIEGE** : `.push()` ne fonctionne PAS sur selection (object not extensible). Toujours assigner un nouveau tableau.
- **Si `focusViewport=true`** : appeler `figma.viewport.scrollAndZoomIntoView(nodes)` après

### 2.4 `get_node_tree`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **Schema Zod** :
```typescript
{
  nodeId: z.string().optional().describe("Root node ID, defaults to current page"),
  depth: z.number().min(1).max(10).optional().default(3),
  includeInvisible: z.boolean().optional().default(true),
}
```
- **Implémentation** : Récursion avec limite de profondeur, retourne `{ id, name, type, visible, childCount, children? }`

### 2.5 `zoom_to_node`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `figma.viewport.scrollAndZoomIntoView(nodes[])`
- **Schema Zod** :
```typescript
{ nodeIds: z.array(z.string()) }
```

### 2.6 `zoom_to_fit`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `figma.viewport.scrollAndZoomIntoView([...figma.currentPage.children])`
- **Schema Zod** : `{}` (pas de params)

### 2.7 `get_viewport_info`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `figma.viewport.center`, `figma.viewport.zoom`, `figma.viewport.bounds`
- **Schema Zod** : `{}` (pas de params)

### 2.8 `set_viewport`
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **Schema Zod** :
```typescript
{
  centerX: z.number().optional(),
  centerY: z.number().optional(),
  zoom: z.number().positive().optional(),
}
```

### 2.9 `set_fill_style_id`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** : `await node.setFillStyleIdAsync(styleId)`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), styleId: z.string() }
```

### 2.10 `set_stroke_style_id`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** : `await node.setStrokeStyleIdAsync(styleId)`
- **Schema Zod** :
```typescript
{ nodeId: z.string(), styleId: z.string() }
```

---

## Phase 3 — Features visuelles avancées

### 3.1 `set_gradient_fill`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** : Assigner un `GradientPaint` dans `node.fills`
- **Types** : `GRADIENT_LINEAR | GRADIENT_RADIAL | GRADIENT_ANGULAR | GRADIENT_DIAMOND`
- **Structure** :
```typescript
interface GradientPaint {
  type: "GRADIENT_LINEAR" | "GRADIENT_RADIAL" | "GRADIENT_ANGULAR" | "GRADIENT_DIAMOND";
  gradientTransform: [[number, number, number], [number, number, number]]; // Matrice 2x3
  gradientStops: Array<{ position: number; color: RGBA }>;
  visible?: boolean;
  opacity?: number;
}
```
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  gradientType: z.enum(["GRADIENT_LINEAR", "GRADIENT_RADIAL", "GRADIENT_ANGULAR", "GRADIENT_DIAMOND"]),
  gradientStops: z.array(z.object({
    position: z.number().min(0).max(1),
    color: colorSchema,
  })).min(2),
  gradientTransform: z.array(z.array(z.number()).length(3)).length(2).optional()
    .describe("2x3 affine transform matrix. Default: [[1,0,0],[0,1,0]] for left-to-right"),
}
```
- **PIEGE** : `gradientTransform` est une matrice 2x3 complexe. Fournir un défaut raisonnable `[[1,0,0],[0,1,0]]` (gauche à droite).

### 3.2 `set_stroke_properties`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** :
  - `node.strokeAlign` — `"INSIDE" | "OUTSIDE" | "CENTER"`
  - `node.strokeCap` — `"NONE" | "ROUND" | "SQUARE" | "ARROW_LINES" | "ARROW_EQUILATERAL" | "DIAMOND_FILLED" | "CIRCLE_FILLED" | "TRIANGLE_FILLED" | "TRIANGLE_LINED" | "HIGHLIGHT"`
  - `node.strokeJoin` — `"MITER" | "BEVEL" | "ROUND"`
  - `node.dashPattern` — `number[]` (ex: `[10, 5]` pour dash 10px, gap 5px)
  - `node.strokeMiterLimit` — `number`
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  strokeAlign: z.enum(["INSIDE", "OUTSIDE", "CENTER"]).optional(),
  strokeCap: z.enum(["NONE", "ROUND", "SQUARE", "ARROW_LINES", "ARROW_EQUILATERAL"]).optional(),
  strokeJoin: z.enum(["MITER", "BEVEL", "ROUND"]).optional(),
  dashPattern: z.array(z.number()).optional().describe("Array of dash and gap lengths, e.g. [10, 5]"),
  strokeMiterLimit: z.number().optional(),
}
```

### 3.3 `boolean_operation`
- **Statut** : DONE
- **Fichier MCP à créer** : `src/talk_to_figma_mcp/tools/operation-tools.ts` avec `registerOperationTools(server)`
- **Fichier plugin** : `code.js`
- **API** :
```typescript
figma.union(nodes, parent, index?): BooleanOperationNode
figma.subtract(nodes, parent, index?): BooleanOperationNode
figma.intersect(nodes, parent, index?): BooleanOperationNode
figma.exclude(nodes, parent, index?): BooleanOperationNode
```
- **Schema Zod** :
```typescript
{
  nodeIds: z.array(z.string()).min(2).describe("IDs of nodes to combine"),
  operation: z.enum(["UNION", "SUBTRACT", "INTERSECT", "EXCLUDE"]),
  name: z.string().optional(),
}
```
- **PIEGE** : `createBooleanOperation()` est DEPRECATED. Utiliser `figma.union/subtract/intersect/exclude`.
- **PIEGE** : Les enfants restent éditables (non destructif), mais les nodes sont déplacés dans le BooleanOperationNode.

### 3.4 `set_mask`
- **Statut** : DONE
- **Fichiers** : `operation-tools.ts`, `code.js`
- **API** : `node.isMask = true` et `node.maskType = "ALPHA" | "VECTOR"`
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  isMask: z.boolean(),
  maskType: z.enum(["ALPHA", "VECTOR"]).optional().default("ALPHA"),
}
```
- **PIEGE MAJEUR** : Un masque affecte TOUS ses siblings suivants. Si le node n'est pas dans un groupe, il peut masquer des éléments non voulus. L'IA devrait toujours grouper les éléments avant de set `isMask`.

### 3.5 `set_auto_layout_advanced`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** :
  - `node.primaryAxisSizingMode` — `"FIXED" | "AUTO"`
  - `node.counterAxisSizingMode` — `"FIXED" | "AUTO"`
  - `node.layoutSizingHorizontal` — `"FIXED" | "HUG" | "FILL"` (API plus récente)
  - `node.layoutSizingVertical` — `"FIXED" | "HUG" | "FILL"`
  - `node.itemReverseZIndex` — `boolean`
  - `node.counterAxisAlignContent` — `"AUTO" | "SPACE_BETWEEN"` (wrap mode)
  - `node.counterAxisSpacing` — `number | null`
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  primaryAxisSizingMode: z.enum(["FIXED", "AUTO"]).optional(),
  counterAxisSizingMode: z.enum(["FIXED", "AUTO"]).optional(),
  layoutSizingHorizontal: z.enum(["FIXED", "HUG", "FILL"]).optional(),
  layoutSizingVertical: z.enum(["FIXED", "HUG", "FILL"]).optional(),
  itemReverseZIndex: z.boolean().optional(),
  counterAxisAlignContent: z.enum(["AUTO", "SPACE_BETWEEN"]).optional(),
  counterAxisSpacing: z.number().optional(),
}
```

### 3.6 `set_auto_layout_child`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** (propriétés sur l'ENFANT d'un auto layout) :
  - `node.layoutAlign` — `"INHERIT" | "STRETCH" | "MIN" | "MAX" | "CENTER"`
  - `node.layoutGrow` — `number` (0 ou 1, où 1 = fill remaining space)
  - `node.layoutPositioning` — `"AUTO" | "ABSOLUTE"` (ABSOLUTE sort du flow)
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  layoutAlign: z.enum(["INHERIT", "STRETCH", "MIN", "MAX", "CENTER"]).optional(),
  layoutGrow: z.number().min(0).max(1).optional().describe("0 = fixed, 1 = fill remaining space"),
  layoutPositioning: z.enum(["AUTO", "ABSOLUTE"]).optional(),
}
```
- **PIEGE** : Un frame auto-layout ne peut PAS simultanément stretch/grow pour remplir son parent ET hug ses enfants.

### 3.7 `batch_set_properties`
- **Statut** : DONE
- **Fichier MCP à créer** : `src/talk_to_figma_mcp/tools/batch-tools.ts` avec `registerBatchTools(server)`
- **Fichier plugin** : `code.js`
- **Schema Zod** :
```typescript
{
  operations: z.array(z.object({
    nodeId: z.string(),
    properties: z.record(z.string(), z.any()).describe("Key-value pairs of properties to set"),
  })),
}
```
- **Implémentation plugin** : Boucle sur les opérations, chaque opération fetch le node et set les propriétés.
- **PIEGE** : Timeout sur grands ensembles. Limiter à ~50 opérations par batch. Réutiliser le pattern de chunking de `setMultipleTextContents`.

### 3.8 `commit_undo`
- **Statut** : DONE
- **Fichiers** : `operation-tools.ts`, `code.js`
- **API** : `figma.commitUndo()` — crée un checkpoint dans l'historique
- **Schema Zod** : `{}` (pas de params)
- **Note** : Différent du commitUndo automatique de Phase 0.3. Ce tool permet au LLM de créer des checkpoints manuels.

### 3.9 `find_nodes` (recherche générique multi-critères)
- **Statut** : DONE
- **Fichiers** : `query-tools.ts`, `code.js`
- **Schema Zod** :
```typescript
{
  parentNodeId: z.string().optional(),
  types: z.array(z.string()).optional(),
  name: z.string().optional(),
  nameMatch: z.enum(["exact", "contains", "startsWith", "regex"]).optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
  hasChildren: z.boolean().optional(),
  widthMin: z.number().optional(),
  widthMax: z.number().optional(),
  heightMin: z.number().optional(),
  heightMax: z.number().optional(),
  caseSensitive: z.boolean().optional().default(false),
  maxResults: z.number().optional().default(100),
}
```
- **Implémentation** : Pré-filtre avec `findAllWithCriteria({ types })` si types fourni, puis filtre callback sur les autres critères.

### 3.10 `get_component_properties` / `set_component_properties`
- **Statut** : DONE
- **Fichiers** : `component-tools.ts`, `code.js`
- **API get** :
  - Component/ComponentSet : `node.componentPropertyDefinitions`
  - Instance : `node.componentProperties`, `node.mainComponent`
- **API set** :
  - Instance : `node.setProperties({ 'propName#uniqueId': value })`
- **Types de props** : `VARIANT | BOOLEAN | TEXT | INSTANCE_SWAP`
- **PIEGE** : Les noms TEXT/BOOLEAN/INSTANCE_SWAP sont suffixés avec `#uniqueId`

---

## Phase 4 — Features expert

### 4.1 `set_image_fill`
- **Statut** : DONE
- **Fichiers** : `modification-tools.ts`, `code.js`
- **API** :
  1. `figma.createImage(bytes: Uint8Array)` ou `figma.createImageAsync(url: string)`
  2. Assigner `ImagePaint` comme fill avec le `imageHash`
- **Structure ImagePaint** :
```typescript
{
  type: "IMAGE",
  scaleMode: "FILL" | "FIT" | "TILE" | "CROP",
  imageHash: string,
  imageTransform?: Transform,
  scalingFactor?: number,
  rotation?: number,
}
```
- **Schema Zod** :
```typescript
{
  nodeId: z.string(),
  imageData: z.string().describe("Base64-encoded image data"),
  scaleMode: z.enum(["FILL", "FIT", "TILE", "CROP"]).optional().default("FILL"),
}
```
- **PIEGES** :
  - Formats supportés : PNG, JPEG, GIF uniquement
  - Max 4096x4096 pixels
  - Les images n'existent pas seules dans Figma — toujours un fill d'un node
  - Transport base64 via WebSocket peut être lent pour grandes images

### 4.2 `get_variables` / `create_variable`
- **Statut** : DONE
- **Fichier MCP créé** : `src/talk_to_figma_mcp/tools/variable-tools.ts` avec `registerVariableTools(server)`
- **API** :
```typescript
figma.variables.getLocalVariablesAsync(type?): Promise<Variable[]>
figma.variables.getLocalVariableCollectionsAsync(): Promise<VariableCollection[]>
figma.variables.createVariableCollection(name): VariableCollection
figma.variables.createVariable(name, collection, resolvedType): Variable
```
- **Types** : `"BOOLEAN" | "FLOAT" | "STRING" | "COLOR"`
- **PIEGE** : Les méthodes synchrones (`getVariableById`, etc.) sont DEPRECATED et lancent une exception avec `documentAccess: "dynamic-page"`. Toujours utiliser les versions async.

### 4.3 `bind_variable_to_node`
- **Statut** : DONE
- **Fichiers** : `variable-tools.ts`, `code.js`
- **API** :
```typescript
node.setBoundVariable('fills', 0, variable); // Bind variable to first fill color
node.setBoundVariable('opacity', variable);
node.setBoundVariable('itemSpacing', variable);
// etc.
```
- **Dépendance** : Requiert `get_variables` pour obtenir les IDs de variables

### 4.4 `get_node_tree` multi-page
- **Statut** : TODO
- **Fichiers** : `query-tools.ts`, `code.js`
- **API** : `await figma.loadAllPagesAsync()` nécessaire avant traversal multi-pages
- **Note** : Extension du `get_node_tree` de Phase 2 avec support cross-page

---

## Nouveaux fichiers à créer (résumé)

| Fichier | Phase | Contenu |
|---------|-------|---------|
| `src/talk_to_figma_mcp/schemas/common.ts` | 0 | Schemas Zod communs |
| `src/talk_to_figma_mcp/utils/tool-factory.ts` | 0 | Wrapper createTool() (optionnel) |
| `src/talk_to_figma_mcp/tools/query-tools.ts` | 2 | find_nodes_by_type/name, set_selection, get_node_tree, viewport tools |
| `src/talk_to_figma_mcp/tools/operation-tools.ts` | 3 | boolean_operation, set_mask, commit_undo |
| `src/talk_to_figma_mcp/tools/batch-tools.ts` | 3 | batch_set_properties |
| `src/talk_to_figma_mcp/tools/variable-tools.ts` | 4 | get_variables, create_variable, bind_variable_to_node |

## Fichiers existants à modifier (résumé)

| Fichier | Phases |
|---------|--------|
| `src/talk_to_figma_mcp/tools/modification-tools.ts` | 1, 2, 3 |
| `src/talk_to_figma_mcp/tools/creation-tools.ts` | 1 |
| `src/talk_to_figma_mcp/tools/text-tools.ts` | 1 |
| `src/talk_to_figma_mcp/tools/component-tools.ts` | 3 |
| `src/talk_to_figma_mcp/tools/index.ts` | 2, 3, 4 |
| `src/talk_to_figma_mcp/types/index.ts` | 1, 2, 3, 4 |
| `src/claude_mcp_plugin/code.js` | 0, 1, 2, 3, 4 |

---

## Notes et découvertes importantes

### Undo/Redo
- `figma.commitUndo()` : Crée un checkpoint (séparateur), PAS un undo
- `figma.triggerUndo()` : Existe mais peu documenté
- Sans commitUndo, TOUTES les actions du plugin = 1 seul Ctrl+Z
- Recommandation : appeler `commitUndo()` après chaque commande réussie dans le plugin

### Performance
- `figma.skipInvisibleInstanceChildren = true` : TOUJOURS l'activer avant les recherches (centaines de fois plus rapide)
- `findAllWithCriteria` >> `findAll` en performance
- Limiter les résultats de recherche (default 100)
- Batch operations : limiter à ~50 opérations par batch

### SectionNode
- Ne supporte PAS `opacity` ni `blendMode` via l'API Plugin
- Toujours vérifier `"opacity" in node` avant d'assigner

### Gradients
- `gradientTransform` est une matrice 2x3 complexe
- Défaut raisonnable : `[[1,0,0],[0,1,0]]` (gauche à droite)
- La conversion angle CSS → matrice est non triviale

### Masks
- Affectent TOUS les siblings suivants — toujours grouper avant
- `maskType` ne set PAS automatiquement `isMask = true`

### Variables
- API récente, méthodes sync DEPRECATED
- Toujours utiliser les versions async (`getVariableByIdAsync`, etc.)
