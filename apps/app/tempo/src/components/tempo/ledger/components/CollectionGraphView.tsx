/**
 * Collection Graph View
 *
 * Force-directed graph visualization for collections, showing entries as nodes
 * and relationships as edges. Uses D3.js for physics simulation and SVG rendering.
 *
 * Features:
 * - D3.js force-directed layout
 * - Nodes colored by entry type
 * - Click to navigate to entry
 * - Hover tooltips
 * - Zoom and pan support
 * - Legend showing entry type colors
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, onMount, onCleanup, Show, For, createSignal, createMemo } from 'solid-js';
import * as d3 from 'd3';
import type { D3ZoomEvent, Selection, DragBehavior, SubjectPosition } from 'd3';
import { User, Buildings, CalendarBlank, MapPin, Cube } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type {
  LedgerEntry,
  LedgerRelation,
  LedgerEntryType,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('CollectionGraphView');

// =============================================================================
// TYPES
// =============================================================================

export interface CollectionGraphViewProps {
  collectionTag: string;
  entries: LedgerEntry[];
  relations: LedgerRelation[];
  onEntryClick: (entryId: string) => void;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: LedgerEntryType;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  label?: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const ENTRY_TYPE_COLORS: Record<LedgerEntryType, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
};

const ENTRY_TYPE_ICONS: Record<LedgerEntryType, typeof User> = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
};

const ENTRY_TYPE_LABELS: Record<LedgerEntryType, string> = {
  person: 'Person',
  organization: 'Organization',
  event: 'Event',
  place: 'Place',
  thing: 'Thing',
};

const NODE_RADIUS = 12;
const EDGE_COLOR = '#4A4A5A';
const EDGE_WIDTH = 1.5;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Transform entries and relations to D3 graph format
 */
function buildGraphData(
  entries: LedgerEntry[],
  relations: LedgerRelation[]
): { nodes: GraphNode[]; links: GraphLink[] } {
  const entryIds = new Set(entries.map((e) => e.id));

  const nodes: GraphNode[] = entries.map((entry) => ({
    id: entry.id,
    name: entry.name,
    type: entry.type,
  }));

  // Only include relations where both source and target are in the entry set
  const links: GraphLink[] = relations
    .filter((rel) => entryIds.has(rel.sourceId) && entryIds.has(rel.targetId))
    .map((rel) => ({
      source: rel.sourceId,
      target: rel.targetId,
      label: rel.sourceToTargetLabel,
    }));

  return { nodes, links };
}

/**
 * Truncate text to specified length with ellipsis
 */
function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 1) + '...';
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const CollectionGraphView: Component<CollectionGraphViewProps> = (props) => {
  let containerRef: HTMLDivElement | undefined;
  let svgRef: SVGSVGElement | undefined;
  let simulation: d3.Simulation<GraphNode, GraphLink> | undefined;

  const [tooltipData, setTooltipData] = createSignal<{
    x: number;
    y: number;
    name: string;
    type: LedgerEntryType;
  } | null>(null);

  // Compute graph data
  const graphData = createMemo(() => buildGraphData(props.entries, props.relations));

  // Check if we have meaningful data to display
  const hasData = createMemo(() => props.entries.length > 0);
  const hasRelations = createMemo(() => graphData().links.length > 0 || props.entries.length === 1);

  /**
   * Initialize D3 force simulation and SVG elements
   */
  function initializeGraph(): void {
    if (!svgRef || !containerRef) return;

    const { nodes, links } = graphData();

    if (nodes.length === 0) return;

    const width = containerRef.clientWidth;
    const height = containerRef.clientHeight;

    log.debug('Initializing graph', { nodes: nodes.length, links: links.length, width, height });

    // Clear existing content
    d3.select(svgRef).selectAll('*').remove();

    // Create SVG container with zoom group
    const svg = d3.select(svgRef).attr('width', width).attr('height', height);

    const g = svg.append('g').attr('class', 'zoom-group');

    // Setup zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([MIN_ZOOM, MAX_ZOOM])
      .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
        g.attr('transform', event.transform.toString());
      });

    svg.call(zoom);

    // Double-click to reset view
    svg.on('dblclick.zoom', () => {
      svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity);
    });

    // Create arrow marker for directed edges (optional, currently not used)
    svg
      .append('defs')
      .append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', NODE_RADIUS + 10)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .append('svg:path')
      .attr('d', 'M 0,-5 L 10 ,0 L 0,5')
      .attr('fill', EDGE_COLOR)
      .style('stroke', 'none');

    // Create force simulation
    simulation = d3
      .forceSimulation<GraphNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<GraphNode, GraphLink>(links)
          .id((d) => d.id)
          .distance(100)
      )
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide().radius(NODE_RADIUS + 20));

    // Create link elements
    const link = g
      .append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', EDGE_COLOR)
      .attr('stroke-width', EDGE_WIDTH)
      .attr('stroke-opacity', 0.6);

    // Create node group elements
    const node = g
      .append('g')
      .attr('class', 'nodes')
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(
        createDrag(simulation) as unknown as (
          selection: Selection<SVGGElement, GraphNode, SVGGElement, unknown>
        ) => void
      );

    // Add circles for nodes
    node
      .append('circle')
      .attr('r', NODE_RADIUS)
      .attr('fill', (d) => ENTRY_TYPE_COLORS[d.type])
      .attr('stroke', '#FFFFFF')
      .attr('stroke-width', 2)
      .style('transition', 'all 0.15s ease');

    // Add labels below nodes
    node
      .append('text')
      .text((d) => truncate(d.name, 15))
      .attr('text-anchor', 'middle')
      .attr('dy', NODE_RADIUS + 14)
      .attr('fill', tempoDesign.colors.foreground)
      .attr('font-size', tempoDesign.typography.sizes.xs)
      .attr('font-family', tempoDesign.typography.fontFamily)
      .style('pointer-events', 'none');

    // Capture onEntryClick to avoid reactivity warnings in D3 callbacks
    const handleEntryClick = props.onEntryClick;

    // Add interaction handlers
    node
      .on('click', (_event, d) => {
        handleEntryClick(d.id);
      })
      .on('mouseenter', function (event, d) {
        // Highlight node
        d3.select(this)
          .select('circle')
          .attr('stroke-width', 3)
          .attr('r', NODE_RADIUS + 2);

        // Show tooltip
        const rect = containerRef!.getBoundingClientRect();
        setTooltipData({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top - 40,
          name: d.name,
          type: d.type,
        });
      })
      .on('mouseleave', function () {
        // Reset node
        d3.select(this).select('circle').attr('stroke-width', 2).attr('r', NODE_RADIUS);

        // Hide tooltip
        setTooltipData(null);
      });

    // Update positions on tick
    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as GraphNode).x!)
        .attr('y1', (d) => (d.source as GraphNode).y!)
        .attr('x2', (d) => (d.target as GraphNode).x!)
        .attr('y2', (d) => (d.target as GraphNode).y!);

      node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });
  }

  /**
   * Create drag behavior for nodes
   */
  function createDrag(
    sim: d3.Simulation<GraphNode, GraphLink>
  ): DragBehavior<SVGGElement, GraphNode, GraphNode | SubjectPosition> {
    function dragstarted(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>) {
      if (!event.active) sim.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    }

    function dragged(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>) {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    }

    function dragended(event: d3.D3DragEvent<SVGGElement, GraphNode, GraphNode>) {
      if (!event.active) sim.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    }

    return d3
      .drag<SVGGElement, GraphNode>()
      .on('start', dragstarted)
      .on('drag', dragged)
      .on('end', dragended);
  }

  /**
   * Handle window resize
   */
  function handleResize(): void {
    if (simulation) {
      simulation.stop();
    }
    initializeGraph();
  }

  // Initialize on mount
  onMount(() => {
    initializeGraph();
    window.addEventListener('resize', handleResize);
  });

  // Cleanup on unmount
  onCleanup(() => {
    if (simulation) {
      simulation.stop();
    }
    window.removeEventListener('resize', handleResize);
  });

  return (
    <div
      ref={containerRef}
      data-onboarding-id="tempo-collection-graph"
      style={{
        width: '100%',
        height: '100%',
        'min-height': '400px',
        position: 'relative',
        background: tempoDesign.colors.background,
        'border-radius': tempoDesign.radius.lg,
        overflow: 'hidden',
      }}
    >
      {/* Empty state */}
      <Show when={!hasData()}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            gap: tempoDesign.spacing.md,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <circle cx="16" cy="16" r="6" stroke="currentColor" stroke-width="2" />
            <circle cx="32" cy="16" r="6" stroke="currentColor" stroke-width="2" />
            <circle cx="24" cy="32" r="6" stroke="currentColor" stroke-width="2" />
            <line x1="20" y1="20" x2="22" y2="28" stroke="currentColor" stroke-width="2" />
            <line x1="28" y1="20" x2="26" y2="28" stroke="currentColor" stroke-width="2" />
          </svg>
          <span style={{ 'font-size': tempoDesign.typography.sizes.sm }}>
            No entries in this collection
          </span>
        </div>
      </Show>

      {/* No relationships state */}
      <Show when={hasData() && !hasRelations()}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            gap: tempoDesign.spacing.md,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <circle cx="16" cy="16" r="6" stroke="currentColor" stroke-width="2" />
            <circle cx="32" cy="16" r="6" stroke="currentColor" stroke-width="2" />
            <circle cx="24" cy="32" r="6" stroke="currentColor" stroke-width="2" />
          </svg>
          <span style={{ 'font-size': tempoDesign.typography.sizes.sm }}>
            No relationships between entries
          </span>
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              'max-width': '250px',
              'text-align': 'center',
            }}
          >
            Link entries together to see them connected in the graph
          </span>
        </div>
      </Show>

      {/* SVG canvas */}
      <Show when={hasData() && hasRelations()}>
        <svg
          ref={svgRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
          }}
        />
      </Show>

      {/* Tooltip */}
      <Show when={tooltipData()}>
        {(data) => {
          const Icon = ENTRY_TYPE_ICONS[data().type];
          return (
            <div
              style={{
                position: 'absolute',
                left: `${data().x}px`,
                top: `${data().y}px`,
                transform: 'translateX(-50%)',
                padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.cardBorder}`,
                'border-radius': tempoDesign.radius.md,
                'box-shadow': tempoDesign.shadows.md,
                'pointer-events': 'none',
                'z-index': 100,
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.sm,
                'white-space': 'nowrap',
              }}
            >
              <Icon size={16} color={ENTRY_TYPE_COLORS[data().type]} weight="duotone" />
              <div>
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {data().name}
                </div>
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {ENTRY_TYPE_LABELS[data().type]}
                </div>
              </div>
            </div>
          );
        }}
      </Show>

      {/* Legend */}
      <Show when={hasData() && hasRelations()}>
        <div
          data-onboarding-id="tempo-collection-legend"
          style={{
            position: 'absolute',
            bottom: tempoDesign.spacing.lg,
            left: tempoDesign.spacing.lg,
            padding: tempoDesign.spacing.md,
            background: `${tempoDesign.colors.card}E6`,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.md,
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.xs,
          }}
        >
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': tempoDesign.spacing.xs,
            }}
          >
            Entry Types
          </div>
          <For each={Object.keys(ENTRY_TYPE_COLORS) as LedgerEntryType[]}>
            {(type) => {
              const Icon = ENTRY_TYPE_ICONS[type];
              return (
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                  }}
                >
                  <div
                    style={{
                      width: '12px',
                      height: '12px',
                      'border-radius': '50%',
                      background: ENTRY_TYPE_COLORS[type],
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                    }}
                  />
                  <Icon size={12} color={ENTRY_TYPE_COLORS[type]} weight="duotone" />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    {ENTRY_TYPE_LABELS[type]}
                  </span>
                </div>
              );
            }}
          </For>
        </div>
      </Show>

      {/* Zoom hint */}
      <Show when={hasData() && hasRelations()}>
        <div
          style={{
            position: 'absolute',
            bottom: tempoDesign.spacing.lg,
            right: tempoDesign.spacing.lg,
            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
            background: `${tempoDesign.colors.card}E6`,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.sm,
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Scroll to zoom, drag to pan, double-click to reset
        </div>
      </Show>
    </div>
  );
};

export default CollectionGraphView;
