// Configuration object for the visualization
const RadialConfig = {
    viewport: {
        get width() { return window.innerWidth },
        get height() { return window.innerHeight }
    },

    theme: {
        mode: 'dark',
        light: {
            background: '#EBDFCE',
            text: '#000',
            subtext: '#666',
            grid: '#ccc',
            stroke: '#bbb',
            highlight: '#000'
        },
        dark: {
            background: '#1a1a1a',
            text: '#fff',
            subtext: '#aaa',
            grid: '#444',
            stroke: '#555',
            highlight: '#fff'
        },
        get current() {
            return this[this.mode];
        }
    },

    typography: {
        title: {
            fontFamily: '"IBM Plex Sans", sans-serif',
            fontSize: '24px',
            fontWeight: 'bold',
            x: 30,
            y: 40
        },
        legend: {
            fontFamily: '"IBM Plex Sans", sans-serif',
            fontSize: '12px',
            title: {
                fontSize: '14px',
                fontWeight: 'bold'
            },
            padding: 15,
            x: 30,
            bottomMargin: 15,
            entrySpacing: 25,
            columnSpacing: 120,
            colorSymbolRadius: 6,
            shapeSymbolSize: 100,
            textOffset: 20,
            extraTitleSpace: 30
        },
        labels: {
            fontFamily: '"IBM Plex Sans", sans-serif',
            fontSize: '10px'
        }
    },

    encoding: {
        shapes: new Map([
            ['Person', d3.symbolCircle],
            ['Entity', d3.symbolSquare],
            ['Division', d3.symbolCross],
            ['Fund', d3.symbolTriangle]
        ]),
        colors: new Map([
            ['Current', '#DC322F'],
            ['Former', '#00AB93'],
            ['Other', '#DFA91E']
        ]),
        nodeSize: 140,
        centralNodeSizeMultiple: 5,
        get centralNodeSize() { return this.nodeSize * this.centralNodeSizeMultiple },
        highlightStrokeWidth: 3,
        defaultOpacity: 1,
        fadedOpacity: 0.2,
        defaultLinkOpacity: 0.6
    },

    layout: {
        levels: 5,
        levelSpacing: 90,
        force: {
            collideRadius: 20,
            collideRadiusCenter: 30,
            linkStrength: 0,
            radialStrength: 1
        }
    },

    zoom: {
        minScale: 0.5,
        maxScale: 4,
        alphaTarget: 0.3,
        toggleX: 20,
        toggleY: 20
    },

    animation: {
        resizeDebounce: 250,
        zoomDuration: 750
    }
};

/**
 * Radial visualization for displaying hierarchical relationships
 */
class RadialVisualization {
    constructor() {
        // SVG and simulation
        this.svg = null;
        this.simulation = null;
        this.container = null;

        // Data
        this.nodes = [];
        this.links = [];
        this.adjacencyMap = new Map();

        // Dimensions - updated dynamically
        this.width = RadialConfig.viewport.width;
        this.height = RadialConfig.viewport.height;
        this.center = { x: this.width / 2, y: this.height / 2 };

        // SVG groups
        this.staticGroup = null;
        this.zoomGroup = null;
        this.proximityCircles = null;
        this.linksGroup = null;
        this.nodesGroup = null;
        this.labelsGroup = null;

        // State
        this.selectedNode = null;
        this.zoomState = { k: 1, x: 0, y: 0 };
        this.zoomBehavior = null;

        // Cleanup references
        this.tooltipInstances = [];
        this.resizeHandler = null;
        this.resizeTimeout = null;
    }

    toggleTheme() {
        RadialConfig.theme.mode = RadialConfig.theme.mode === 'light' ? 'dark' : 'light';
        const isDark = RadialConfig.theme.mode === 'dark';
        
        // Toggle dark theme class on body
        document.body.classList.toggle('dark-theme', isDark);

        // Update visualization container background
        this.container.node().style.backgroundColor = RadialConfig.theme.current.background;

        // Update theme-dependent colors
        const theme = RadialConfig.theme.current;
        
        // Update links
        this.linksGroup.selectAll('line')
            .attr('stroke', theme.stroke);

        // Update proximity circles
        this.proximityCircles.selectAll('circle')
            .attr('stroke', theme.grid);

        // Update labels
        this.labelsGroup.selectAll('text')
            .style('fill', theme.subtext);

        // Update title
        this.staticGroup.select('.title')
            .style('fill', theme.text);

        // Update legend
        const legendGroup = this.staticGroup.select('.legend');
        legendGroup.select('rect')
            .attr('fill', theme.background)
            .attr('stroke', theme.stroke);
        
        legendGroup.selectAll('text')
            .style('fill', theme.text);

        // Update shape legend paths
        this.staticGroup.selectAll('.shape-legend path')
            .style('fill', theme.text);

        // Update SVG background
        this.svg.style('background-color', theme.background);

        // Reapply highlighting if a node is selected
        if (this.selectedNode) {
            this.highlightConnections(this.selectedNode);
        }
    }

    /**
     * Initializes the visualization with error handling and full viewport support
     * @param {string} containerId - CSS selector for the container element
     * @returns {RadialVisualization} Returns this for method chaining
     * @throws {Error} If container not found or dependencies missing
     */
    initialize(containerId) {
        // Validate dependencies
        if (typeof d3 === 'undefined') {
            throw new Error('D3.js library not loaded');
        }
        if (typeof tippy === 'undefined') {
            console.warn('Tippy.js not loaded - tooltips will not work');
        }

        // Validate container
        this.container = d3.select(containerId);
        if (this.container.empty()) {
            throw new Error(`Container "${containerId}" not found in DOM`);
        }

        // Update dimensions to fill viewport
        this.updateDimensions();

        // Create SVG with full viewport dimensions
        this.svg = this.container
            .append('svg')
            .attr('width', this.width)
            .attr('height', this.height)
            .attr('role', 'img')
            .attr('aria-label', 'Interactive radial relationship visualization')
            .style('background-color', RadialConfig.theme.current.background);

        // Add theme toggle switch
        const toggleContainer = this.container
            .append('label')
            .attr('class', 'theme-toggle')
            .attr('aria-label', 'Toggle dark mode')
            .style('top', `${RadialConfig.zoom.toggleY}px`)
            .style('right', `${RadialConfig.zoom.toggleX}px`);

        toggleContainer.append('input')
            .attr('type', 'checkbox')
            .attr('aria-checked', true)
            .property('checked', true)
            .on('change', () => {
                this.toggleTheme();
                toggleContainer.select('input')
                    .attr('aria-checked', RadialConfig.theme.mode === 'dark');
            });

        const slider = toggleContainer.append('span');
        slider.append('span');

        // Initialize dark theme
        document.body.classList.add('dark-theme');
        this.container.node().style.backgroundColor = RadialConfig.theme.current.background;

        // Create static group for non-transforming elements
        this.staticGroup = this.svg.append('g')
            .attr('class', 'static-elements');

        // Create zoomable group for visualization elements
        this.zoomGroup = this.svg.append('g')
            .attr('class', 'zoom-elements')
            .attr('transform', `translate(${this.center.x}, ${this.center.y})`);

        // Create main groups for visualization elements inside zoomGroup
        this.proximityCircles = this.zoomGroup.append('g').attr('class', 'proximity-circles');
        this.linksGroup = this.zoomGroup.append('g').attr('class', 'links');
        this.nodesGroup = this.zoomGroup.append('g').attr('class', 'nodes');
        this.labelsGroup = this.zoomGroup.append('g').attr('class', 'labels');

        // Add window resize handler
        this.resizeHandler = this.handleResize.bind(this);
        window.addEventListener('resize', this.resizeHandler);

        return this;
    }

    /**
     * Loads and validates data for the visualization
     * @param {Object} data - The data object containing nodes and links
     * @param {Array<Object>} data.nodes - Array of node objects
     * @param {Array<Object>} data.links - Array of link objects
     * @returns {RadialVisualization} Returns this for method chaining
     * @throws {Error} If data structure is invalid
     */
    loadData(data) {
        // Validate data structure
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid data: expected an object');
        }

        if (!Array.isArray(data.nodes) || !Array.isArray(data.links)) {
            throw new Error('Invalid data: nodes and links must be arrays');
        }

        if (data.nodes.length === 0) {
            throw new Error('Invalid data: nodes array is empty');
        }

        // Validate and sanitize nodes
        data.nodes.forEach((node, i) => {
            if (!node.id || typeof node.id !== 'string') {
                throw new Error(`Invalid node at index ${i}: missing or invalid id`);
            }

            // Validate and default node type
            if (!node.type || !RadialConfig.encoding.shapes.has(node.type)) {
                console.warn(`Node "${node.id}": unknown type "${node.type}", defaulting to Person`);
                node.type = 'Person';
            }

            // Validate and default node status
            if (!node.status || !RadialConfig.encoding.colors.has(node.status)) {
                console.warn(`Node "${node.id}": unknown status "${node.status}", defaulting to Other`);
                node.status = 'Other';
            }

            // Validate proximity
            if (typeof node.proximity !== 'number' || node.proximity < 0) {
                console.warn(`Node "${node.id}": invalid proximity, defaulting to 1`);
                node.proximity = 1;
            }

            // Ensure description exists
            if (!node.description) {
                node.description = '';
            }
        });

        // Build node ID set for link validation
        const nodeIds = new Set(data.nodes.map(n => n.id));

        // Validate links reference existing nodes
        data.links.forEach((link, i) => {
            const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
            const targetId = typeof link.target === 'object' ? link.target.id : link.target;

            if (!nodeIds.has(sourceId)) {
                throw new Error(`Link at index ${i}: source "${sourceId}" not found in nodes`);
            }
            if (!nodeIds.has(targetId)) {
                throw new Error(`Link at index ${i}: target "${targetId}" not found in nodes`);
            }
        });

        this.nodes = data.nodes;
        this.links = data.links;

        // Build adjacency map for O(1) connection lookups
        this.adjacencyMap = new Map();
        this.nodes.forEach(node => {
            this.adjacencyMap.set(node.id, new Set());
        });

        return this;
    }

    /**
     * Updates viewport dimensions to fill entire screen
     */
    updateDimensions() {
        this.width = RadialConfig.viewport.width;
        this.height = RadialConfig.viewport.height;
        this.center = { x: this.width / 2, y: this.height / 2 };
    }

    /**
     * Handles window resize events with debouncing
     */
    handleResize() {
        clearTimeout(this.resizeTimeout);
        this.resizeTimeout = setTimeout(() => {
            // Update dimensions
            this.updateDimensions();

            // Update SVG dimensions
            this.svg
                .attr('width', this.width)
                .attr('height', this.height);

            // Reposition zoom group to new center
            this.zoomGroup.attr('transform',
                `translate(${this.center.x + this.zoomState.x}, ${this.center.y + this.zoomState.y}) scale(${this.zoomState.k})`);

            // Recreate legend at new position
            this.staticGroup.select('.legend').remove();
            this.createLegend();

            // Restart simulation if it exists
            if (this.simulation) {
                this.simulation.alpha(0.3).restart();
            }
        }, RadialConfig.animation.resizeDebounce);
    }

    createTitle() {
        const { x, y, fontFamily, fontSize, fontWeight } = RadialConfig.typography.title;
        this.staticGroup.append('text')
            .attr('x', x)
            .attr('y', y)
            .attr('class', 'title')
            .style('font-family', fontFamily)
            .style('font-size', fontSize)
            .style('font-weight', fontWeight)
            .style('fill', RadialConfig.theme.current.text)
            .text('Radial Relationship Chart');
        return this;
    }

    /**
     * Helper to create a legend entry with shape
     */
    createShapeLegendEntry(parent, type, symbol, x, y) {
        const config = RadialConfig.typography.legend;
        const entry = parent.append('g')
            .attr('transform', `translate(${x}, ${y})`);

        entry.append('path')
            .attr('d', d3.symbol().type(symbol).size(config.shapeSymbolSize))
            .style('fill', RadialConfig.theme.current.text);

        entry.append('text')
            .attr('x', config.textOffset)
            .attr('y', 5)
            .style('font-family', config.fontFamily)
            .style('font-size', config.fontSize)
            .style('fill', RadialConfig.theme.current.text)
            .text(type);

        return entry;
    }

    /**
     * Helper to create a legend entry with color circle
     */
    createColorLegendEntry(parent, status, color, x, y) {
        const config = RadialConfig.typography.legend;
        const entry = parent.append('g')
            .attr('transform', `translate(${x}, ${y})`);

        entry.append('circle')
            .attr('r', config.colorSymbolRadius)
            .attr('fill', color);

        entry.append('text')
            .attr('x', config.textOffset)
            .attr('y', 5)
            .style('font-family', config.fontFamily)
            .style('font-size', config.fontSize)
            .style('fill', RadialConfig.theme.current.text)
            .text(status);

        return entry;
    }

    createLegend() {
        const config = RadialConfig.typography.legend;
        const { x, padding, entrySpacing, columnSpacing, extraTitleSpace, bottomMargin } = config;

        // Create temporary group to measure content size
        const tempGroup = this.staticGroup.append('g')
            .attr('class', 'temp-legend')
            .attr('visibility', 'hidden');

        // Add shape legend items to measure
        const shapeEntries = Array.from(RadialConfig.encoding.shapes.entries());
        const shapeLegend = tempGroup.append('g');

        shapeEntries.forEach(([type, symbol], i) => {
            this.createShapeLegendEntry(shapeLegend, type, symbol, 0, i * entrySpacing);
        });

        // Add color legend items to measure
        const colorEntries = Array.from(RadialConfig.encoding.colors.entries());
        const colorLegend = tempGroup.append('g')
            .attr('transform', `translate(${columnSpacing}, 0)`);

        colorEntries.forEach(([status, color], i) => {
            this.createColorLegendEntry(colorLegend, status, color, 0, i * entrySpacing);
        });

        // Get the bounding box of the content
        const contentBox = tempGroup.node().getBBox();

        // Remove temporary group
        tempGroup.remove();

        // Calculate legend dimensions based on content
        const legendWidth = contentBox.width + (padding * 2);
        const legendHeight = contentBox.height + (padding * 2) + extraTitleSpace;

        // Create actual legend group - positioned at bottom with margin
        const legendY = this.height - legendHeight - bottomMargin;
        const legendGroup = this.staticGroup.append('g')
            .attr('class', 'legend')
            .attr('transform', `translate(${x}, ${legendY})`);

        // Add legend box
        legendGroup.append('rect')
            .attr('width', legendWidth)
            .attr('height', legendHeight)
            .attr('rx', 5)
            .attr('ry', 5)
            .attr('fill', RadialConfig.theme.current.background)
            .attr('stroke', RadialConfig.theme.current.stroke);

        // Add legend title
        legendGroup.append('text')
            .attr('x', padding)
            .attr('y', padding + 5)
            .style('font-family', config.fontFamily)
            .style('font-size', config.title.fontSize)
            .style('font-weight', config.title.fontWeight)
            .style('fill', RadialConfig.theme.current.text)
            .text('Legend');

        // Add shape legend
        const actualShapeLegend = legendGroup.append('g')
            .attr('class', 'shape-legend')
            .attr('transform', `translate(${padding}, ${padding + 25})`);

        shapeEntries.forEach(([type, symbol], i) => {
            this.createShapeLegendEntry(actualShapeLegend, type, symbol, 0, i * entrySpacing);
        });

        // Add color legend
        const actualColorLegend = legendGroup.append('g')
            .attr('class', 'color-legend')
            .attr('transform', `translate(${padding + columnSpacing}, ${padding + 25})`);

        colorEntries.forEach(([status, color], i) => {
            this.createColorLegendEntry(actualColorLegend, status, color, 0, i * entrySpacing);
        });

        return this;
    }

    createProximityCircles() {
        const levels = Array.from({ length: RadialConfig.layout.levels }, (_, i) => i);
        
        // Create background circles (including level 0)
        this.proximityCircles.selectAll('circle')
            .data(levels)
            .join('circle')
            .attr('cx', 0)
            .attr('cy', 0)
            .attr('r', d => d * RadialConfig.layout.levelSpacing)
            .attr('fill', 'none')
            .attr('stroke', RadialConfig.theme.current.grid)
            .attr('stroke-width', 1)
            .attr('stroke-dasharray', '5,5');

        return this;
    }

    createControls() {
        // Create zoom behavior with config-based scale extents
        this.zoomBehavior = d3.zoom()
            .scaleExtent([RadialConfig.zoom.minScale, RadialConfig.zoom.maxScale])
            .on('zoom', (event) => this.handleZoom(event));

        // Enable zoom on svg and disable double-click zoom
        this.svg.call(this.zoomBehavior)
            .on('dblclick.zoom', null);

        // Reset to center
        const initialTransform = d3.zoomIdentity.translate(0, 0).scale(1);
        this.svg.call(this.zoomBehavior.transform, initialTransform);

        return this;
    }

    /**
     * Handles zoom events with mouse-centered zooming
     */
    handleZoom(event) {
        if (!event.sourceEvent) return; // Ignore programmatic zooming

        const transform = event.transform;
        const mouse = [event.sourceEvent.offsetX, event.sourceEvent.offsetY];

        // Calculate the point relative to the center before zooming
        const x0 = mouse[0] - this.center.x - this.zoomState.x;
        const y0 = mouse[1] - this.center.y - this.zoomState.y;

        // Calculate the same point after zooming
        const x1 = x0 * (transform.k / this.zoomState.k);
        const y1 = y0 * (transform.k / this.zoomState.k);

        // Calculate the translation needed to keep the point under the mouse
        const dx = x0 - x1;
        const dy = y0 - y1;

        // Update the transform state
        this.zoomState.k = transform.k;
        this.zoomState.x = transform.x + dx;
        this.zoomState.y = transform.y + dy;

        this.zoomGroup.attr('transform',
            `translate(${this.center.x + this.zoomState.x}, ${this.center.y + this.zoomState.y}) scale(${this.zoomState.k})`);
    }

    /**
     * Resets zoom to initial state with animation
     */
    resetZoom() {
        if (this.zoomBehavior && this.svg) {
            const initialTransform = d3.zoomIdentity.translate(0, 0).scale(1);
            this.svg.transition()
                .duration(RadialConfig.animation.zoomDuration)
                .call(this.zoomBehavior.transform, initialTransform);
        }
    }

    initializeSimulation() {
        const forceConfig = RadialConfig.layout.force;

        this.simulation = d3.forceSimulation(this.nodes)
            .force('link', d3.forceLink(this.links)
                .id(d => d.id)
                .strength(forceConfig.linkStrength))
            .force('collide', d3.forceCollide()
                .radius(d => d.proximity === 0
                    ? forceConfig.collideRadiusCenter
                    : forceConfig.collideRadius))
            .force('radial', d3.forceRadial(
                d => d.proximity * RadialConfig.layout.levelSpacing,
                0,
                0
            ).strength(forceConfig.radialStrength));

        return this;
    }

    /**
     * Builds adjacency map after simulation has initialized links
     * Call this after the simulation has processed links
     */
    buildAdjacencyMap() {
        this.links.forEach(link => {
            const sourceId = link.source.id;
            const targetId = link.target.id;
            if (this.adjacencyMap.has(sourceId) && this.adjacencyMap.has(targetId)) {
                this.adjacencyMap.get(sourceId).add(targetId);
                this.adjacencyMap.get(targetId).add(sourceId);
            }
        });
    }

    /**
     * Gets connected nodes using O(1) adjacency map lookup
     * @param {Object} node - The node to find connections for
     * @returns {Set} Set of connected node IDs
     */
    getConnectedNodes(node) {
        return this.adjacencyMap.get(node.id) || new Set();
    }

    /**
     * Resets all highlights to default state
     */
    resetHighlights() {
        this.selectedNode = null;
        const theme = RadialConfig.theme.current;
        const encoding = RadialConfig.encoding;

        this.nodesGroup.selectAll('path')
            .style('opacity', encoding.defaultOpacity)
            .style('stroke', null)
            .style('stroke-width', null);

        this.linksGroup.selectAll('line')
            .style('opacity', encoding.defaultLinkOpacity)
            .style('stroke', theme.stroke)
            .style('stroke-width', 1);

        this.labelsGroup.selectAll('text')
            .style('opacity', encoding.defaultOpacity);
    }

    /**
     * Highlights a node and its connections with optimized single-pass selection
     * @param {Object} node - The node to highlight
     */
    highlightConnections(node) {
        const connectedNodes = this.getConnectedNodes(node);
        const theme = RadialConfig.theme.current;
        const encoding = RadialConfig.encoding;

        // Single-pass node highlighting
        this.nodesGroup.selectAll('path')
            .style('opacity', d =>
                d.id === node.id || connectedNodes.has(d.id)
                    ? encoding.defaultOpacity
                    : encoding.fadedOpacity
            )
            .style('stroke', d =>
                d.id === node.id || connectedNodes.has(d.id)
                    ? theme.highlight
                    : null
            )
            .style('stroke-width', d =>
                d.id === node.id || connectedNodes.has(d.id)
                    ? encoding.highlightStrokeWidth
                    : null
            );

        // Single-pass link highlighting
        this.linksGroup.selectAll('line')
            .style('opacity', d =>
                d.source.id === node.id || d.target.id === node.id
                    ? encoding.defaultOpacity
                    : encoding.fadedOpacity
            )
            .style('stroke', d =>
                d.source.id === node.id || d.target.id === node.id
                    ? theme.highlight
                    : theme.stroke
            )
            .style('stroke-width', d =>
                d.source.id === node.id || d.target.id === node.id
                    ? encoding.highlightStrokeWidth
                    : 1
            );

        // Single-pass label highlighting
        this.labelsGroup.selectAll('text')
            .style('opacity', d =>
                d.id === node.id || connectedNodes.has(d.id)
                    ? encoding.defaultOpacity
                    : encoding.fadedOpacity
            );
    }

    /**
     * Sanitizes HTML content to prevent XSS attacks
     * @param {string} str - String to sanitize
     * @returns {string} Sanitized string
     */
    sanitizeHTML(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Creates tooltip content for a node
     * @param {Object} d - Node data
     * @returns {string} HTML content for tooltip
     */
    createTooltipContent(d) {
        return `
            <strong>${this.sanitizeHTML(d.id)}</strong><br>
            Type: ${this.sanitizeHTML(d.type)}<br>
            Status: ${this.sanitizeHTML(d.status)}<br>
            ${d.description ? `Description: ${this.sanitizeHTML(d.description)}` : ''}
        `;
    }

    /**
     * Destroys all tooltip instances to prevent memory leaks
     */
    destroyTooltips() {
        this.tooltipInstances.forEach(instance => {
            if (instance && instance.destroy) {
                instance.destroy();
            }
        });
        this.tooltipInstances = [];
    }

    /**
     * Handles node interaction (click or keyboard)
     */
    handleNodeInteraction(event, d) {
        event.stopPropagation();

        if (this.selectedNode === d) {
            this.resetHighlights();
        } else {
            this.resetHighlights();
            this.selectedNode = d;
            this.highlightConnections(d);
        }
    }

    render() {
        // Destroy old tooltips before creating new ones
        this.destroyTooltips();

        const theme = RadialConfig.theme.current;
        const encoding = RadialConfig.encoding;

        // Render links
        const links = this.linksGroup
            .selectAll('line')
            .data(this.links)
            .join('line')
            .attr('stroke', theme.stroke)
            .attr('stroke-opacity', encoding.defaultLinkOpacity);

        // Render nodes
        const nodes = this.nodesGroup
            .selectAll('path')
            .data(this.nodes)
            .join('path')
            .attr('d', d => {
                const symbol = encoding.shapes.get(d.type) || d3.symbolCircle;
                const size = d.proximity === 0 ? encoding.centralNodeSize : encoding.nodeSize;
                return d3.symbol().type(symbol).size(size)();
            })
            .attr('fill', d => encoding.colors.get(d.status) || '#999')
            .attr('tabindex', 0)
            .attr('role', 'button')
            .attr('aria-label', d => `${d.type} ${d.id}, Status: ${d.status}`)
            .style('cursor', 'pointer')
            .call(this.drag());

        // Add click and keyboard interaction
        nodes
            .on('click', (event, d) => this.handleNodeInteraction(event, d))
            .on('keydown', (event, d) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    this.handleNodeInteraction(event, d);
                }
            });

        // Reset highlights on background click
        this.svg.on('click', () => {
            this.resetHighlights();
        });

        // Create tooltips with memory management
        if (typeof tippy !== 'undefined') {
            nodes.each((d, i, nodeElements) => {
                const instance = tippy(nodeElements[i], {
                    content: this.createTooltipContent(d),
                    allowHTML: true,
                    placement: 'top',
                    theme: RadialConfig.theme.mode
                });
                this.tooltipInstances.push(instance);
            });
        }

        // Render labels
        const labels = this.labelsGroup
            .selectAll('text')
            .data(this.nodes)
            .join('text')
            .text(d => d.id)
            .attr('font-family', RadialConfig.typography.labels.fontFamily)
            .attr('font-size', RadialConfig.typography.labels.fontSize)
            .style('fill', theme.subtext)
            .attr('text-anchor', 'middle')
            .attr('dy', d => d.proximity === 0 ? 25 : 15);

        // Build adjacency map after links are initialized
        this.buildAdjacencyMap();

        // Update positions on each simulation tick
        this.simulation.on('tick', () => {
            links
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);

            nodes
                .attr('transform', d => `translate(${d.x},${d.y})`);

            labels
                .attr('x', d => d.x)
                .attr('y', d => d.y);
        });

        return this;
    }

    drag() {
        const dragstarted = (event) => {
            if (!event.active) {
                this.simulation.alphaTarget(RadialConfig.zoom.alphaTarget).restart();
            }
            event.subject.fx = event.subject.x;
            event.subject.fy = event.subject.y;
        };

        const dragged = (event) => {
            event.subject.fx = event.x;
            event.subject.fy = event.y;
        };

        const dragended = (event) => {
            if (!event.active) {
                this.simulation.alphaTarget(0);
            }
            event.subject.fx = null;
            event.subject.fy = null;
        };

        return d3.drag()
            .on('start', dragstarted)
            .on('drag', dragged)
            .on('end', dragended);
    }

    /**
     * Cleans up and destroys the visualization
     * Call this before removing the visualization to prevent memory leaks
     */
    destroy() {
        // Stop simulation
        if (this.simulation) {
            this.simulation.stop();
            this.simulation = null;
        }

        // Destroy tooltips
        this.destroyTooltips();

        // Remove event listeners
        if (this.svg) {
            this.svg.on('.zoom', null);
            this.svg.on('click', null);
        }

        if (this.resizeHandler) {
            window.removeEventListener('resize', this.resizeHandler);
            this.resizeHandler = null;
        }

        // Clear resize timeout
        if (this.resizeTimeout) {
            clearTimeout(this.resizeTimeout);
            this.resizeTimeout = null;
        }

        // Clear DOM elements
        if (this.container) {
            this.container.selectAll('*').remove();
        }

        // Clear references
        this.nodes = [];
        this.links = [];
        this.adjacencyMap.clear();
        this.selectedNode = null;
        this.zoomBehavior = null;

        // Clear SVG groups
        this.staticGroup = null;
        this.zoomGroup = null;
        this.proximityCircles = null;
        this.linksGroup = null;
        this.nodesGroup = null;
        this.labelsGroup = null;
        this.svg = null;
        this.container = null;
    }
}

// Initialize visualization when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    d3.json("anondata.json")
        .then(data => {
            try {
                const vis = new RadialVisualization();
                vis.initialize('#visualization-container')
                    .loadData(data)
                    .createTitle()
                    .createLegend()
                    .createProximityCircles()
                    .createControls()
                    .initializeSimulation()
                    .render();

                // Store instance globally for debugging (optional)
                window.radialVis = vis;
            } catch (error) {
                console.error('Error initializing visualization:', error);
                // Display user-friendly error message
                const container = document.getElementById('visualization-container');
                if (container) {
                    container.innerHTML = `
                        <div style="display: flex; align-items: center; justify-content: center;
                                    height: 100vh; font-family: 'IBM Plex Sans', sans-serif; color: #DC322F;">
                            <div style="text-align: center; padding: 2rem;">
                                <h2>Error Loading Visualization</h2>
                                <p>${error.message || 'An unexpected error occurred'}</p>
                                <p style="font-size: 0.9em; color: #666; margin-top: 1rem;">
                                    Please check the console for more details.
                                </p>
                            </div>
                        </div>
                    `;
                }
            }
        })
        .catch(error => {
            console.error('Error loading data file:', error);
            // Display user-friendly error message for data loading failure
            const container = document.getElementById('visualization-container');
            if (container) {
                container.innerHTML = `
                    <div style="display: flex; align-items: center; justify-content: center;
                                height: 100vh; font-family: 'IBM Plex Sans', sans-serif; color: #DC322F;">
                        <div style="text-align: center; padding: 2rem;">
                            <h2>Data Loading Error</h2>
                            <p>Failed to load 'anondata.json'</p>
                            <p style="font-size: 0.9em; color: #666; margin-top: 1rem;">
                                ${error.message || 'Please ensure the data file exists and is accessible.'}
                            </p>
                        </div>
                    </div>
                `;
            }
        });
});
