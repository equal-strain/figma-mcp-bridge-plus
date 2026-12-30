# Figma MCP Bridge Plus

Let Claude, Cursor and other AI tools read and edit your Figma files through a local plugin. No Figma API key, no personal access token, and no rate limits.

- [What's different in Plus](#whats-different-in-plus)
- [Quick Start](#quick-start)
- [Available Tools](#available-tools)
- [Troubleshooting](#troubleshooting)
- [Anonymous user count](#anonymous-user-count)
- [Local development](#local-development)
- [How it works](#how-it-works)
- [Credits](#credits)

> [!NOTE]
> Requires the Figma desktop app (macOS/Windows). The browser version of Figma does not support importing development plugins.

Figma MCP Bridge Plus is a plugin and an MCP server. The plugin runs inside the Figma file you have open and streams it to your AI tool over a local connection, so nothing goes through Figma's REST API and its request limits never apply.

You can connect several files at once: open the plugin in each one, and your AI tool can target any of them by `fileKey`. It also has write tools, so the AI can build and edit designs, not just read them (see [Editing Notes](#editing-notes)).

This is a fork of [Figma MCP Bridge](https://github.com/gethopp/figma-mcp-bridge) by [Hopp](https://gethopp.app). See [Credits](#credits).

## What's different in Plus

- **Screenshots come back as images.** `get_screenshot` returns PNG and JPG exports as real images the AI can look at, instead of base64 text. A large frame used to cost millions of characters of context; now it costs about as much as any other image. SVG exports come back as markup. Long frames that would be too big for the AI client are shrunk or sent as JPG automatically, with a note saying so; `save_screenshots` always saves full size.
- **Choose where files are saved.** Set `FIGMA_BRIDGE_WORKDIR` to the folder `save_screenshots` writes to and the file tools read from. Without it, desktop AI apps often start the server in a system folder (on Windows, `C:\Windows\System32`) and saving fails.
- **Search instead of reading everything.** `find_nodes` looks up layers by name or text inside Figma and returns only the matches, so the AI can find things in very large files. Page overviews from `get_design_context` also stop at the requested depth instead of reading every layer first, which used to freeze Figma on big pages.
- **Twelve more tools.** Place and edit component instances (local or from a library), style part of a text layer, apply text and effect styles, find and replace text across a page, swap the image in an existing layer, set undo checkpoints, list installed fonts, and check a frame for common problems.
- **A quieter plugin window.** It shows the file, the selection, the last action and the connection status, and collapses to a single line so it stays out of your way.

## Quick Start

The full setup guide, with screenshots of each step, is at [unslop.email/tools/figma-mcp-bridge](https://unslop.email/tools/figma-mcp-bridge).

### 1. Add the MCP server to your AI tool

You need [Node.js](https://nodejs.org) 20 or newer. Add this to your AI tool's MCP configuration (Claude Desktop, Cursor, Windsurf and others):

```json
{
  "figma-mcp-bridge-plus": {
    "command": "npx",
    "args": ["-y", "figma-mcp-bridge-plus"],
    "env": {
      "FIGMA_BRIDGE_WORKDIR": "/path/to/a/folder/for/screenshots"
    }
  }
}
```

On Windows, Claude Desktop needs `"command": "cmd"` and `"args": ["/c", "npx", "-y", "figma-mcp-bridge-plus"]`. `FIGMA_BRIDGE_WORKDIR` is optional: it's the folder screenshots are saved to when you ask the AI to save them. Restart your AI tool afterwards. Updates install themselves each time it starts.

### 2. Download the Figma plugin

Download [figma-mcp-bridge-plus.zip](https://github.com/equal-strain/figma-mcp-bridge-plus/releases/latest/download/figma-mcp-bridge-plus.zip) and unzip it somewhere you won't delete it. If you'd rather not use npm, the zip also has the server as one file you can run with `node server/figma-mcp-bridge-plus.mjs`.

### 3. Add the Figma plugin

In the Figma desktop app, go to `Plugins > Development > Import plugin from manifest` and pick `plugin/manifest.json` from the unzipped folder. The same plugin runs in Figma design files, Dev Mode (read-only) and FigJam boards.

### 4. Start using it

Open a Figma file, run the plugin, and start prompting your AI tool. The server connects to the plugin on its own. Keep the plugin window open while the AI works; you can collapse it, but closing it disconnects.

## Available Tools

| Tool                           | Description                                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `list_files`                   | List all connected Figma files (supports multi-file workflows)                                           |
| `get_document`                 | Get the current Figma page document tree                                                                 |
| `get_selection`                | Get the currently selected nodes in Figma                                                                |
| `find_nodes`                   | Search the current page by layer name or text and return only the matches                                |
| `list_components`              | List components and component sets with their ids, library keys and properties                           |
| `create_instance`              | Place an instance of a local or library component, choosing the variant                                  |
| `set_instance_properties`      | Change variant, text, toggle and instance-swap properties on an instance                                 |
| `swap_component`               | Swap an instance to another component or variant                                                         |
| `detach_instance`              | Detach instances into plain frames                                                                       |
| `set_text_range_style`         | Style part of a text layer: colour, font, size, underline, case, spacing, link                           |
| `apply_style`                  | Apply text, effect, grid or colour styles, local or from a library                                       |
| `find_replace_text`            | Find and replace text across a page or frame, keeping formatting (dry run option)                        |
| `commit_undo`                  | Mark an undo checkpoint so one Ctrl/Cmd+Z reverts a whole step                                           |
| `set_image_fill`               | Replace the image in an existing layer, keeping crop and fit                                             |
| `list_fonts`                   | List the fonts available to Figma on this computer                                                       |
| `check_design`                 | Flag missing fonts, empty text, uneven padding, small text or off-palette colours                        |
| `get_node`                     | Get a specific Figma node by ID (colon format, e.g. `4029:12345`)                                        |
| `get_prototype_connections`    | Read prototype interactions on a node and its descendants                                                |
| `trace_prototype_flow`         | Trace prototype navigation between screens                                                               |
| `set_reactions`                | Replace the prototype interactions on a node (e.g. on-click navigation)                                  |
| `get_styles`                   | Get all local paint, text, effect, and grid styles                                                       |
| `get_metadata`                 | Get file name, pages, and current page info                                                              |
| `get_design_context`           | Get a depth-limited tree optimized for understanding design context                                      |
| `get_variable_defs`            | Get all variable collections, modes, and values (design tokens)                                          |
| `get_screenshot`               | Export nodes as PNG/JPG (returned as images), SVG (markup) or PDF (metadata)                             |
| `save_screenshots`             | Export and save screenshots directly to the local filesystem                                             |
| `get_motion_styles`            | List all available animation presets (beta)                                                              |
| `get_node_motion`              | Read a node's current animation styles and properties (beta)                                             |
| `apply_animation_style`        | Apply a preset animation style to a node (beta)                                                          |
| `remove_animation_style`       | Remove an applied animation style from a node (beta)                                                     |
| `apply_manual_keyframe_track`  | Apply a manual keyframe track to a node property (beta)                                                  |
| `remove_manual_keyframe_track` | Remove a manual keyframe track from a node property (beta)                                               |
| `set_timeline_duration`        | Set the duration of a timeline in seconds (beta)                                                         |
| `set_node_visibility`          | Show or hide specific nodes                                                                              |
| `set_text_content`             | Replace the contents of a text node (TEXT, FigJam sticky, or shape label)                                |
| `set_text_properties`          | Patch font, size, alignment, auto-resize, color, and bounds on text nodes/sublayers                      |
| `set_node_properties`          | Patch common node properties: name, position, size, visibility, opacity, corner radius (single or batch) |
| `set_node_constraints`         | Set native Figma constraints (horizontal/vertical) for one or multiple compatible nodes                  |
| `apply_paint_style`            | Link local Figma Paint Styles to fills or strokes (single or batch), preserving the native style ID      |
| `create_component_from_node`   | Convert a frame (or other eligible node) into a Component in place                                       |
| `combine_as_variants`          | Combine Components into a Component Set (Variants) and lay the variants out                              |
| `set_solid_fill`               | Replace a node's fill or stroke with a single solid paint                                                |
| `set_gradient_fill`            | Replace a node's fill or stroke with a linear/radial/angular/diamond gradient                            |
| `set_effects`                  | Replace a node's effects list (drop/inner shadows, layer/background blurs)                               |
| `set_stroke_properties`        | Patch stroke weight, align, dash pattern, cap, and join                                                  |
| `set_auto_layout`              | Configure auto-layout direction, padding, gap, alignment, sizing, and wrap (not sections)                |
| `create_page`                  | Create a new page in the document, optionally switching to it                                            |
| `create_frame`                 | Create a new frame, optionally under a parent                                                            |
| `create_section`               | Create a section — a named, resizable container (Figma and FigJam)                                       |
| `create_text`                  | Create a new text node                                                                                   |
| `create_shape`                 | Create a rectangle, ellipse, or line                                                                     |
| `create_shape_with_text`       | Create a FigJam shape with its own text label (SHAPE_WITH_TEXT), incl. text fill                         |
| `create_image`                 | Create an image-backed rectangle from a local path, URL, or data URI                                     |
| `create_svg`                   | Import raw SVG markup or a workspace-local SVG file as editable vector layers                            |
| `create_sticky`                | Create a sticky note in FigJam                                                                           |
| `create_connector`             | Create a connector between two nodes in FigJam, with attachment anchors                                  |
| `import_html_layers`           | Bulk-import an html-figma layer tree (JSON) as frames, text, rectangles, and vectors                     |
| `duplicate_nodes`              | Duplicate nodes in place                                                                                 |
| `duplicate_with_offset`        | Duplicate nodes and move each duplicate by a fixed offset                                                |
| `fit_to_content`               | Resize a SECTION around its children with optional padding                                               |
| `distribute_horizontally`      | Space 3+ nodes with equal horizontal gaps (first/last stay fixed)                                        |
| `distribute_vertically`        | Space 3+ nodes with equal vertical gaps (first/last stay fixed)                                          |
| `align_to_grid`                | Snap node positions to a grid of the given size                                                          |
| `place_below`                  | Move a node below another with gap and start/center alignment                                            |
| `place_right_of`               | Move a node to the right of another with gap and start/center alignment                                  |
| `reparent_nodes`               | Move nodes into another parent                                                                           |
| `group_nodes`                  | Wrap a list of nodes (sharing a parent) in a new group                                                   |
| `ungroup_node`                 | Ungroup a group or frame — children move up to its parent                                                |
| `set_selection`                | Set the page selection to a list of node IDs (works in Dev Mode)                                         |
| `scroll_and_zoom_into_view`    | Frame the viewport around the given nodes (works in Dev Mode)                                            |
| `delete_nodes`                 | Delete nodes with explicit confirmation                                                                  |
| `run_script`                   | Run Plugin API JavaScript in the plugin sandbox (opt-in, see Editing Notes)                              |

All tools accept an optional `fileKey` parameter when multiple Figma files are connected. Use `list_files` to discover connected files and their keys.

### Prototype Notes

- `get_prototype_connections` and `trace_prototype_flow` are read-only; `set_reactions` writes reactions. All prototype tools are unavailable in FigJam. Set `includePrototype: true` on `get_node` to include the same interactions.
- Reactions are Figma's own trigger and action data, with destinations, variables, and modes resolved to names.
- Flow edges list their enclosing branch `conditions` from outermost to innermost (`null` marks an else branch).
- Observed `AFTER_TIMEOUT` values are in seconds (for example, `0.8` for 800 ms).

### Editing Notes

- Edit tools work only when the plugin is opened in Figma's design editor (Dev Mode is read-only — they will return a clear error there).
- In **FigJam**, read tools plus the write tools (`set_text_content`, `set_text_properties`, `set_node_properties`, `set_solid_fill`, `create_text`, `create_shape`, `create_shape_with_text`, `create_sticky`, `create_connector`, `create_section`, `duplicate_nodes`, `duplicate_with_offset`, `fit_to_content`, `distribute_horizontally`, `distribute_vertically`, `align_to_grid`, `place_below`, `place_right_of`, `delete_nodes`, ...) are available. Auto-layout and motion/animation tools return a clear error in FigJam.
- `set_text_content` / `set_text_properties` edit a TEXT node's content directly, or the text sublayer of a FigJam STICKY / SHAPE_WITH_TEXT node. Alignment and auto-resize are TEXT-node-only — they return a clear error on stickies and shapes (x/y/width/height still apply to the containing node).
- `set_node_properties` accepts either `nodeId` or a `nodeIds` array to apply the same property changes to several nodes in one call.
- `apply_paint_style` accepts `nodeId` or `nodeIds`, a local `styleId` from `get_styles`, and `target` (`fill` default, or `stroke`). It works in Figma Design only, applies the native style (replacing paints on the selected target), and reports the linked ID; a batch reports successes and per-node errors. `get_node` exposes `styles.fillStyleId` and `styles.strokeStyleId` for independent verification (an empty ID means unlinked; `mixed` means the property has mixed values across the node). It does not import shared libraries or style individual text ranges.
- `set_node_constraints` accepts `nodeId` or `nodeIds` with `horizontal` and/or `vertical` (`MIN`, `MAX`, `CENTER`, `STRETCH`, `SCALE`). `MIN` means Left/Top, `MAX` Right/Bottom, and `STRETCH` Left & Right/Top & Bottom. Unspecified axes are preserved. It requires nodes inside a Figma frame, component, or instance; Auto Layout children must use absolute positioning. It is unavailable in FigJam and Dev Mode. The response reports previous and applied constraints.
- `create_component_from_node` converts one node in place and returns its new `nodeId` (the old ID no longer exists). An optional `name` such as `State=Hover` prepares it for `combine_as_variants`. It rejects nodes that are already components or component sets, or that sit inside a component, component set, or instance. Figma Design only (unavailable in FigJam and Dev Mode).
- `combine_as_variants` takes 2+ `nodeIds` of components that are not already in a set and creates the set under `parentId` (default: the first component's parent). Figma stacks the variants at (0,0), so the tool lays them out in a `ROW` (default) or `COLUMN` with `gap` (default 100) and 20 px padding, then resizes the set. It returns the set ID and each variant's ID and position. Figma Design only (unavailable in FigJam and Dev Mode).
- `set_auto_layout` targets frames; SECTION nodes have no auto-layout in Figma's API and return an explicit error.
- `set_reactions` replaces every reaction on one node with the given list (`[]` clears them) and returns `previousReactions` so the old set can be restored. Each reaction needs a `trigger` (or `null`) and at least one action; the server checks the trigger and action `type`s, and Figma validates the remaining fields and destinations. It is unavailable in FigJam and Dev Mode.
- `fit_to_content` works on SECTION nodes only (Figma's API exposes no equivalent for other containers): it shifts children so their bounding box starts at `padding` and resizes the section to bbox + 2×padding.
- The current user must have permission to edit the target file.
- `delete_nodes` is intentionally gated behind `confirm: true`.
- `run_script` executes arbitrary JavaScript in the open file, so it is off unless the MCP server runs with `FIGMA_BRIDGE_ENABLE_RUN_SCRIPT=1` (see [Enabling `run_script`](#enabling-run_script)). The code is the body of an async function with `figma` in scope, and its `return` value must be JSON-serializable. Code that calls `.remove()` is rejected unless `allowRemove: true` is passed; this guards against accidental deletions and is not a security boundary. The server stops waiting after 3 minutes, but a script stuck in a loop keeps the plugin busy until it is closed. Works in Figma and FigJam.
- Text edits automatically load the fonts currently used by the target text node before applying the new content.
- New text nodes default to `Inter Regular` unless a font is provided.
- `create_image` reads PNG, JPG, GIF and WebP files from any absolute path, or relative to the working folder (`FIGMA_BRIDGE_WORKDIR`). Figma only accepts images up to 4096 × 4096 pixels.
- `create_svg` accepts raw `<svg>` markup or a local SVG path inside the MCP server working directory. SVG payloads are limited to 2 MiB.
- `import_html_layers` takes a JSON file produced by [html-figma](https://github.com/sergcen/html-to-figma)'s browser `htmlToFigma()`. The path resolves relative to the MCP server working directory and must stay inside it, even when absolute. Everything lands inside one wrapper frame, and the response reports `layerCount` against `expectedLayerCount` so partial imports are visible.
- `create_page` returns the new page's ID — pass it as `parentId` to `create_frame` / `create_text` / `create_shape` / `create_image` to author content on that page without switching the editor.

### Enabling `run_script`

`run_script` is off by default. To turn it on, add `FIGMA_BRIDGE_ENABLE_RUN_SCRIPT` to the server's `env` in your MCP configuration and restart your AI tool:

```json
{
  "figma-mcp-bridge-plus": {
    "command": "node",
    "args": ["/path/to/figma-mcp-bridge-plus/server/figma-mcp-bridge-plus.mjs"],
    "env": {
      "FIGMA_BRIDGE_ENABLE_RUN_SCRIPT": "1"
    }
  }
}
```

If several AI tools run the bridge at the same time, set the variable in each of their configurations. Only one bridge process talks to Figma at a time, and it rejects `run_script` unless it was started with the variable.

### What You Can Build

With the current write surface, an agent can build a basic slide deck in a new empty Figma file: create slide frames, style titles and body copy, lay out rectangles/ellipses/lines for cards and dividers, duplicate slide templates, reparent content into the right frame, and adjust common geometry/visual properties — including solid/gradient paints, shadows and blurs, stroke geometry, and auto-layout configuration.

The current version is intentionally limited — no components/instances, no variables/styles authoring, no per-segment text styling, and no vector boolean operations yet.

## Troubleshooting

**The plugin says "Not connected".** Check that the MCP server is in your AI tool's configuration and restart the AI tool. The plugin retries on its own every couple of seconds.

**Don't run this and the original Figma MCP Bridge at the same time.** Both use port 1994 on your computer, so only one of them can talk to Figma. Remove the other one from your MCP configuration.

**Saving screenshots fails with "outputPath must be inside …".** Set `FIGMA_BRIDGE_WORKDIR` to the folder you want files saved in, then restart your AI tool.

**Your AI tool doesn't show the screenshots.** Some tools don't display images returned by MCP tools. Use `save_screenshots` to write them to files instead.

## Anonymous user count

On each day you use the bridge, it tells unslop.email once that someone used it. That's how we know how many people it's for.

It sends the bridge version and whether this is your first time ever, this week and this month. It doesn't send an ID, your name, file names, prompts or anything from your designs, and we don't store your IP address. Our server sees which country the request comes from and adds one to that country's total. The date you were last counted is kept on your computer, in `.figma-mcp-bridge-plus/last-counted` in your home folder. The code is in [server/src/stats.ts](server/src/stats.ts).

To turn it off, add `"FIGMA_BRIDGE_STATS": "off"` to the `env` part of the config and restart your AI tool. `DO_NOT_TRACK=1` works too.

## Local development

This repo uses [Bun](https://bun.sh) as its package manager and script runner throughout. Install it first if you don't have it.

#### 1. Clone this repository locally

```bash
git clone https://github.com/equal-strain/figma-mcp-bridge-plus.git
```

#### 2. Install root tooling

Install the root dependencies once. This runs Husky's `prepare` script, which installs the Git pre-commit hook that formats staged files with Prettier.

```bash
cd figma-mcp-bridge-plus && bun install
```

#### 3. Build the server

```bash
cd server && bun install && bun run build
```

#### 4. Build the plugin

```bash
cd plugin && bun install && bun run build
```

To rebuild the download zip after that, run `node server/scripts/build-zip.mjs` from the repo root. It bundles the server into one file and packs it with the built plugin into `figma-mcp-bridge-plus.zip`.

#### 5. Add the MCP server to your favourite AI tool

For local development, add the following to your AI tool's MCP config:

```json
{
  "figma-mcp-bridge-plus": {
    "command": "node",
    "args": ["/path/to/figma-mcp-bridge-plus/server/dist/index.js"],
    "env": {
      "FIGMA_BRIDGE_WORKDIR": "/path/to/a/folder/for/screenshots"
    }
  }
}
```

### Code style

The repo is formatted with [Prettier](https://prettier.io) (config in `.prettierrc`). A Husky pre-commit hook runs `lint-staged`, which formats only your staged files, so commits stay formatted automatically. You can also run it manually:

```bash
bun run format        # format the whole repo
bun run format:check  # verify formatting without writing (useful in CI)
```

## Structure

```
figma-mcp-bridge-plus/
├── plugin/   # Figma plugin (TypeScript/React)
└── server/   # MCP server (TypeScript/Node.js)
    └── src/
        ├── index.ts      # Entry point
        ├── bridge.ts     # WebSocket bridge to Figma plugin
        ├── leader.ts     # Leader: HTTP server + bridge
        ├── follower.ts   # Follower: proxies to leader via HTTP
        ├── node.ts       # Dynamic leader/follower role switching
        ├── election.ts   # Leader election & health monitoring
        ├── stats.ts      # Anonymous user count, once a day
        ├── tools.ts      # MCP tool definitions
        └── types.ts      # Shared types
```

## How it works

There are two main components:

### 1. The Figma Plugin

The Figma plugin is the part you see. You run this inside the Figma file you want to use the MCP server for, and its responsible for getting you all the information you need.

### 2. The MCP Server

The MCP server is the core of the bridge. It maintains a registry of WebSocket connections keyed by `fileKey`, so multiple Figma files can be connected simultaneously. The server is responsible for:

- Handling WebSocket connections from one or more Figma plugin instances
- Routing tool calls to the correct file based on `fileKey`
- Forwarding responses back to the AI client
- Handling leader election (as we can have only one WS connection to an MCP server at a time)

The leader listens on `127.0.0.1` only. Its endpoints have no authentication, so other machines on the network must not reach them. If the plugin runs on another host (for example, the MCP server runs in a VM or a container), set `FIGMA_BRIDGE_HOST=0.0.0.0` (or `::`) in the MCP server environment. Use this only on a network that you trust.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           FIGMA (Desktop app)                               │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                         Figma Plugin                                  │  │
│  │                    (TypeScript/React)                                 │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      │ WebSocket
                                      │ (ws://localhost:1994/ws)
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          PRIMARY MCP SERVER                                 │
│                         (Leader on :1994)                                   │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Bridge                                    Endpoints:               │    │
│  │  • Manages WebSocket conn                  • /ws    (plugin)        │    │
│  │  • Forwards requests to plugin             • /ping  (health)        │    │
│  │  • Routes responses back                   • /rpc   (followers)     │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
                           ▲                              ▲
                           │ HTTP /rpc                    │ HTTP /rpc
                           │ POST requests                │ POST requests
                           │                              │
         ┌─────────────────┴───────────┐    ┌─────────────┴───────────────┐
         │    FOLLOWER MCP SERVER 1    │    │    FOLLOWER MCP SERVER 2    │
         │                             │    │                             │
         │  • Pings leader /ping       │    │  • Pings leader /ping       │
         │  • Forwards tool calls      │    │  • Forwards tool calls      │
         │    via HTTP /rpc            │    │    via HTTP /rpc            │
         │  • If leader dies →         │    │  • If leader dies →         │
         │    attempts takeover        │    │    attempts takeover        │
         └─────────────────────────────┘    └─────────────────────────────┘
                    ▲                                      ▲
                    │                                      │
                    │ MCP Protocol                         │ MCP Protocol
                    │ (stdio)                              │ (stdio)
                    ▼                                      ▼
         ┌─────────────────────────────┐    ┌─────────────────────────────┐
         │      AI Tool / IDE 1        │    │      AI Tool / IDE 2        │
         │      (e.g., Cursor)         │    │      (e.g., Cursor)         │
         └─────────────────────────────┘    └─────────────────────────────┘
```

## Credits

Figma MCP Bridge Plus is a fork of [Figma MCP Bridge](https://github.com/gethopp/figma-mcp-bridge), built by the team at [Hopp](https://gethopp.app) and released under the MIT licence. Almost all of the bridge (the plugin, the server, the leader election and the tools) is their work. The original licence and copyright are kept in [LICENSE.md](LICENSE.md).

Plus is maintained by [unslop.email](https://unslop.email).
