# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a D3.js-based radial relationship visualization that displays connections between entities, people, divisions, and funds. The visualization features:
- Radial force-directed layout with proximity levels
- Interactive node highlighting and connection exploration
- Dark/light theme toggle
- Zoom and pan controls
- Tooltip overlays with entity details

## Running the Project

This is a static HTML/JavaScript project with no build system. To run:

```bash
# Option 1: Open HTML directly in browser
open radial-modular.html

# Option 2: Use a local server (recommended)
python3 -m http.server 8000
# Then navigate to http://localhost:8000/radial-modular.html
```

The visualization automatically loads data from `anondata.json` on page load.

## Code Architecture

### Main Files

- **radial-modular.html** - Current working HTML file with theme toggle UI
- **radial-modular.js** - Main visualization implementation (modular, class-based)
- **anondata.json** - Anonymized relationship data
- **index.html** / **script.js** - Legacy files (kept for reference)

### RadialVisualization Class Structure

The visualization is implemented as a single `RadialVisualization` class with these key methods:

1. **initialize()** - Sets up SVG, creates static and zoomable groups, adds theme toggle
2. **loadData()** - Ingests nodes and links from JSON
3. **createTitle()** - Renders static title in top-left
4. **createLegend()** - Builds dynamic legend showing shape/color encoding
5. **createProximityCircles()** - Draws concentric circles for radial levels
6. **createControls()** - Adds zoom/pan behavior
7. **initializeSimulation()** - Configures D3 force simulation
8. **render()** - Creates and updates nodes, links, and labels
9. **toggleTheme()** - Switches between light and dark themes

### Configuration System

All visualization parameters are centralized in the `RadialConfig` object:

- **viewport** - Dynamic sizing based on window dimensions
- **theme** - Light/dark mode colors with `theme.current` getter
- **typography** - Font families (IBM Plex Sans), sizes, weights
- **encoding** - Maps for shapes (Person→circle, Entity→square) and colors (Current→red, Former→teal)
- **layout** - Force simulation parameters and radial level spacing
- **components** - Positioning for title, legend, controls

### Data Format

The JSON data must have this structure:

```json
{
  "nodes": [
    {
      "id": "Entity Name",
      "type": "Person|Entity|Division|Fund",
      "status": "Current|Former|Other",
      "proximity": 0-5,
      "description": "Optional description"
    }
  ],
  "links": [
    {
      "source": "node_id",
      "target": "node_id"
    }
  ]
}
```

- **proximity**: 0 = center node, higher numbers = farther from center
- **type**: Determines node shape via `RadialConfig.encoding.shapes`
- **status**: Determines node color via `RadialConfig.encoding.colors`

### SVG Layer Architecture

The SVG has two main groups:

1. **staticGroup** (.static-elements) - Fixed UI elements (title, legend) that don't zoom/pan
2. **zoomGroup** (.zoom-elements) - Visualization elements that respond to zoom/pan
   - .proximity-circles - Concentric guide circles
   - .links - Connection lines
   - .nodes - Entity shapes
   - .labels - Text labels

### Interaction Patterns

- **Click node** - Highlights node and its connections, fades others
- **Click same node again** - Resets highlighting
- **Click background** - Resets highlighting
- **Drag node** - Repositions node within force simulation
- **Scroll wheel** - Zooms in/out (centered on mouse position)
- **Theme toggle** - Top-right switch changes between light/dark modes

### Theme Implementation

Theme switching updates:
- Background colors (body, container, SVG)
- Text colors (title, labels, legend)
- Stroke colors (links, proximity circles, legend border)
- Maintains current highlighting state when switching themes

The theme persists in `RadialConfig.theme.mode` and reapplies all theme-dependent styles dynamically.

## Common Development Tasks

### Modifying Visual Encoding

To change shapes, colors, or sizes, edit the `RadialConfig.encoding` object:

```javascript
colors: new Map([
  ['Current', '#DC322F'],  // Red
  ['Former', '#00AB93'],   // Teal
  ['Other', '#DFA91E']     // Gold
])
```

### Adjusting Layout

Change radial spacing or force parameters in `RadialConfig.layout`:

```javascript
layout: {
  levels: 5,              // Number of concentric circles
  levelSpacing: 90,       // Pixels between each level
  force: {
    collideRadius: 20,    // Minimum node spacing
    radialStrength: 1     // How strongly nodes stick to their level
  }
}
```

### Adding New Node Types

1. Add shape to `RadialConfig.encoding.shapes`
2. Ensure data uses the new type value
3. Legend will update automatically

### Debugging

Open browser console to see:
- Data loading errors from `d3.json()`
- Force simulation tick events
- Theme toggle state changes

Access the visualization instance via browser console if needed (currently scoped to DOMContentLoaded callback).
