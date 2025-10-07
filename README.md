# Radial Relationship Visualization

An interactive D3.js visualization for displaying hierarchical entity relationships in a radial layout.

## Features

- **Radial Force-Directed Layout**: Entities are organized in concentric circles based on proximity to the central node
- **Interactive Highlighting**: Click nodes to highlight connections
- **Dark/Light Themes**: Toggle between dark and light color schemes
- **Zoom & Pan**: Navigate large relationship networks with smooth zoom and pan controls
- **Keyboard Accessible**: Full keyboard navigation support
- **Responsive**: Automatically adapts to viewport size changes

## Visual Encoding

### Node Shapes
- **Circle**: Person
- **Square**: Entity
- **Cross**: Division
- **Triangle**: Fund

### Node Colors
- **Red**: Current (Persons only)
- **Teal**: Former (Persons only)
- **Gold**: Other (Organizations, Funds, Divisions)

### Proximity Levels
Nodes are arranged in 4 concentric circles (proximity 1-4) radiating from the central entity (proximity 0).

## Running the Visualization

This is a static HTML project with no build step required.

### Option 1: Open Directly
```bash
open radial-modular.html
```

### Option 2: Local Server (Recommended)
```bash
python3 -m http.server 8000
```
Then navigate to `http://localhost:8000/radial-modular.html`

## Data Format

The visualization reads from `anondata.json` with the following structure:

```json
{
  "nodes": [
    {
      "id": "Node Name",
      "type": "Person|Entity|Division|Fund",
      "status": "Current|Former|Other",
      "proximity": 0-4,
      "description": "Optional description"
    }
  ],
  "links": [
    {
      "source": "source_node_id",
      "target": "target_node_id",
      "description": "Optional relationship description"
    }
  ]
}
```

## Configuration

Visual parameters can be adjusted in `radial-modular.js` via the `RadialConfig` object:

- **Colors**: `RadialConfig.encoding.colors`
- **Shapes**: `RadialConfig.encoding.shapes`
- **Node Sizes**: `RadialConfig.encoding.nodeSize`
- **Layout Spacing**: `RadialConfig.layout.levelSpacing`
- **Theme Colors**: `RadialConfig.theme.light` / `RadialConfig.theme.dark`

## Browser Compatibility

Requires a modern browser with ES6 support:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Dependencies

All dependencies are loaded via CDN:
- D3.js v7
- Tippy.js v6
- Popper.js v2
- D3 Legend v2.25.6

## Documentation

- See `CLAUDE.md` for development guidance
- See `CODE_REVIEW.md` for optimization notes

## License

Copyright © 2024 Mintz Group
