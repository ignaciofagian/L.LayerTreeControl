/** @import {Layer, Map as LeafletMap, PathOptions} from 'leaflet' */
/** @import {LayerTreeProvider, TreeNode} from '../LayerTreeControl.js' */

/**
 * `{name, layer}` for one Leaflet layer, or `{name, children}` for a tree of them.
 * @typedef {object} LeafletLayerConfig
 * @property {string} name
 * @property {Layer} [layer]
 * @property {LegendConfig} [legend] Defaults to the WMS legend of WMS layers
 * @property {LeafletLayerConfig[]} [children]
 * @property {boolean} [checked] Start checked; a layer already on the map does by default
 * @property {boolean} [expanded] Start open
 */

/**
 * An image URL, a list of items, or one large image shown when the row is expanded. Each item has an image,
 * or a `style` with the Leaflet path options the layer is drawn with, to draw a swatch from.
 * @typedef {string | LegendItemConfig[] | {largeImageUrl: string}} LegendConfig
 */

/** @typedef {{imageUrl?: string, imageData?: string, style?: SwatchStyle, label?: string}} LegendItemConfig */

/**
 * A circle with `radius`, a line with `fill: false`, and a filled square otherwise.
 * @typedef {PathOptions & {radius?: number}} SwatchStyle
 */

/** @typedef {TreeNode & {layer?: Layer}} LeafletNode */

/** @type {LayerTreeProvider<LeafletLayerConfig, LeafletNode>} */
export const leafletProvider = {
  load: toNode,

  update(config, map, { shown, hidden }) {
    for (const { layer } of hidden) if (layer) map.removeLayer(layer);
    for (const { layer } of shown) if (layer) map.addLayer(layer);
  },
};

/**
 * @param {LeafletLayerConfig} config
 * @param {LeafletMap} map
 * @returns {LeafletNode}
 */
function toNode({ name, layer, legend, children, checked, expanded }, map) {
  if (children) {
    return { name, checked, expanded, children: children.map((child) => toNode(child, map)) };
  }
  return {
    name,
    layer,
    // A layer already on the map starts checked, as in Leaflet's layers control
    checked: checked ?? (!!layer && map.hasLayer(layer)),
    expanded,
    ...(legend ? legendFields(legend) : { legendImage: wmsLegendUrl(layer) }),
  };
}

/**
 * @param {LegendConfig} legend
 * @returns {Pick<TreeNode, 'legend' | 'legendImage'>}
 */
function legendFields(legend) {
  if (typeof legend === 'string') return { legend: [{ src: legend }] };
  if (!Array.isArray(legend)) return { legendImage: legend.largeImageUrl };
  return {
    legend: legend.map(({ imageUrl, imageData, style, label }) => ({
      src: style
        ? swatchUrl(style)
        : imageData
          ? `data:image/png;base64,${imageData}`
          : (imageUrl ?? ''),
      label,
    })),
  };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Draws a legend swatch with Leaflet's path defaults, so `{color}` alone looks like the default style.
 * @param {SwatchStyle} style
 */
function swatchUrl({
  stroke = true,
  color = '#3388ff',
  weight = 3,
  opacity = 1,
  dashArray,
  fill = true,
  fillColor = color,
  fillOpacity = 0.2,
  radius,
}) {
  const [tag, shape] =
    radius !== undefined
      ? ['circle', { cx: 8, cy: 8, r: 5 }]
      : fill
        ? ['rect', { x: 2, y: 2, width: 12, height: 12 }]
        : ['path', { d: 'M1 12 L6 6 L10 10 L15 4' }];
  const svg = svgElement('svg', { width: 16, height: 16, viewBox: '0 0 16 16' });
  svg.append(
    svgElement(tag, {
      ...shape,
      stroke: stroke ? color : 'none',
      'stroke-width': Math.min(weight, 4),
      'stroke-opacity': opacity,
      'stroke-dasharray': String(dashArray ?? 'none'),
      fill: fill ? (fillColor ?? color) : 'none',
      'fill-opacity': fillOpacity,
    })
  );
  return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
}

/**
 * @param {string} tag
 * @param {Record<string, string | number>} attributes
 */
function svgElement(tag, attributes) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  return el;
}

/** @param {Layer} [layer] */
function wmsLegendUrl(layer) {
  if (!layer || !('wmsParams' in layer)) return undefined;
  const { layers, version } = /** @type {{layers: string, version: string}} */ (layer.wmsParams);
  return legendGraphicUrl(layer, layers, version);
}

/**
 * The URL of a WMS GetLegendGraphic image, from the server of a WMS tile layer.
 * @param {Layer} layer
 * @param {string} name The WMS layer name
 * @param {string} version
 */
export function legendGraphicUrl(layer, name, version) {
  const params = { service: 'WMS', request: 'GetLegendGraphic', format: 'image/png', layer: name };
  return wmsRequestUrl(layer, { ...params, version });
}

/**
 * The URL of a request to the server of a WMS tile layer.
 * @param {Layer} layer
 * @param {Record<string, string>} params
 */
export function wmsRequestUrl(layer, params) {
  // TileLayer has no public getter for its URL, in 1.x or 2.0
  const url = new URL(
    /** @type {{_url: string}} */ (/** @type {unknown} */ (layer))._url,
    document.baseURI
  );
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.href;
}
