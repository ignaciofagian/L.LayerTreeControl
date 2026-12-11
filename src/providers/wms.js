import { leafletProvider, legendGraphicUrl, wmsRequestUrl } from './leaflet.js';

/** @import {Layer} from 'leaflet' */
/** @import {LayerTreeProvider, TreeNode} from '../LayerTreeControl.js' */

/**
 * The parts of a Leaflet WMS tile layer the tree uses.
 * @typedef {Layer & {
 *   wmsParams: {layers: string, version: string},
 *   setParams(params: {layers: string}): unknown,
 * }} WmsTileLayer
 */

/**
 * @typedef {object} WmsLayerConfig
 * @property {string} name
 * @property {WmsTileLayer} layer A WMS tile layer whose `layers` names a layer group, or several layers
 * @property {boolean} [checked] Start checked and shown; a layer already on the map does by default
 * @property {boolean} [expanded] Start with the layer's row open
 */

/** @typedef {TreeNode & {id?: string, layer?: Layer}} WmsNode */

/**
 * What the tree needs from a layer's capabilities: the draw order of its layers, and which names are groups,
 * since a group's name in the request draws all of its layers.
 * @type {WeakMap<WmsTileLayer, {order: Map<string, number>, groups: Set<string>}>}
 */
const services = new WeakMap();

/**
 * A Leaflet WMS tile layer, as a tree of the layer groups it requests, read from the server's GetCapabilities.
 * Checking rows sets the layer's `layers` parameter, so the map keeps requesting a single image.
 * @type {LayerTreeProvider<WmsLayerConfig, WmsNode>}
 */
export const wmsProvider = {
  async load({ name, layer, checked, expanded }, map) {
    // A layer already on the map shows its whole group, so its row starts checked
    const start = { checked: checked ?? map.hasLayer(layer), expanded };
    try {
      const root = await loadTree(layer);
      return { ...root, ...start, name };
    } catch (error) {
      console.warn(`LayerTreeControl: showing "${name}" as one row, without its sublayers`, error);
      return {
        name,
        layer,
        ...start,
        legendImage: legendGraphicUrl(layer, layer.wmsParams.layers, layer.wmsParams.version),
      };
    }
  },

  update(config, map, changes) {
    const service = services.get(config.layer);
    // Without its capabilities, the layer is a single row
    if (!service) return leafletProvider.update(config, map, changes);

    const { layer } = config;
    const hidden = new Set(changes.hidden.map((node) => node.id));
    const kept = layer.wmsParams.layers
      .split(',')
      .filter((id) => id && !service.groups.has(id) && !hidden.has(id));
    const shown = changes.shown.map((node) => /** @type {string} */ (node.id));
    const names = [...new Set([...kept, ...shown])].sort(
      (a, b) => (service.order.get(a) ?? -1) - (service.order.get(b) ?? -1)
    );
    if (names.length) {
      layer.setParams({ layers: names.join(',') });
      map.addLayer(layer);
    } else {
      map.removeLayer(layer);
    }
  },
};

/**
 * @param {WmsTileLayer} layer
 * @returns {Promise<WmsNode>}
 */
async function loadTree(layer) {
  const { layers, version } = layer.wmsParams;
  const params = { service: 'WMS', request: 'GetCapabilities', version };
  const response = await fetch(wmsRequestUrl(layer, params));
  if (!response.ok) throw new Error(`GetCapabilities answered ${response.status}`);
  const capabilities = new DOMParser().parseFromString(await response.text(), 'text/xml');

  const service = { order: new Map(), groups: new Set() };
  /**
   * @param {Element} el A capabilities Layer element
   * @returns {WmsNode | undefined}
   */
  const toNode = (el) => {
    const id = childText(el, 'Name');
    const name = childText(el, 'Title') || id || '';
    const children = childElements(el, 'Layer')
      .map(toNode)
      .filter((node) => node !== undefined);
    if (children.length) {
      if (id) service.groups.add(id);
      return { name, children };
    }
    // Only named layers can be requested
    if (!id) return undefined;
    service.order.set(id, service.order.size);
    return { id, name, legendImage: legendUrl(el) ?? legendGraphicUrl(layer, id, version) };
  };

  const requested = layers.split(',').filter(Boolean);
  const elements = [...capabilities.getElementsByTagNameNS('*', 'Layer')];
  const nodes = requested
    .map((id) => elements.find((el) => childText(el, 'Name') === id))
    .map((el) => el && toNode(el))
    .filter((node) => node !== undefined);
  if (!nodes.length) throw new Error(`"${layers}" isn't in the GetCapabilities`);

  services.set(layer, service);
  return nodes.length === 1 ? nodes[0] : { name: '', children: nodes };
}

// Children by local name, so WMS 1.1.1 and the namespaced 1.3.0 both work
/**
 * @param {Element} el
 * @param {string} name
 */
function childElements(el, name) {
  return [...el.children].filter((child) => child.localName === name);
}

/**
 * @param {Element} el
 * @param {string} name
 */
function childText(el, name) {
  return childElements(el, name)[0]?.textContent?.trim();
}

/**
 * The image a layer's first style links to as its legend.
 * @param {Element} el
 */
function legendUrl(el) {
  const [style] = childElements(el, 'Style');
  const [legend] = style ? childElements(style, 'LegendURL') : [];
  const [resource] = legend ? childElements(legend, 'OnlineResource') : [];
  return resource?.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? undefined;
}
