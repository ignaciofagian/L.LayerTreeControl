/** @import {Layer, Map as LeafletMap} from 'leaflet' */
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
 * An image URL, images with labels, or one large image shown when the row is expanded.
 * @typedef {string | {imageUrl?: string, imageData?: string, label?: string}[] | {largeImageUrl: string}} LegendConfig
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
    legend: legend.map(({ imageUrl, imageData, label }) => ({
      src: imageData ? `data:image/png;base64,${imageData}` : (imageUrl ?? ''),
      label,
    })),
  };
}

/** @param {Layer} [layer] */
function wmsLegendUrl(layer) {
  if (!layer || !('wmsParams' in layer)) return undefined;
  const { layers, version } = /** @type {{layers: string, version: string}} */ (layer.wmsParams);
  // TileLayer has no public getter for its URL, in 1.x or 2.0
  const url = new URL(
    /** @type {{_url: string}} */ (/** @type {unknown} */ (layer))._url,
    document.baseURI
  );
  const params = {
    service: 'WMS',
    request: 'GetLegendGraphic',
    format: 'image/png',
    layer: layers,
    version,
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.href;
}
