import { leafletProvider } from './leaflet.js';

/** @import {Layer} from 'leaflet' */
/** @import {LayerTreeProvider, LegendItem, TreeNode} from '../LayerTreeControl.js' */

/**
 * The parts of an esri-leaflet DynamicMapLayer the tree uses.
 * @typedef {Layer & {
 *   service: {get(path: string, params: object, callback: (error: unknown, response: any) => void, context?: unknown): unknown},
 *   getLayers(): number[] | undefined,
 *   setLayers(ids: number[]): unknown,
 * }} DynamicMapLayer
 */

/**
 * @typedef {object} EsriDynamicLayerConfig
 * @property {string} name
 * @property {DynamicMapLayer} layer An esri-leaflet `L.esri.dynamicMapLayer`
 * @property {number[]} [visibleLayers] Ids of the sublayers that start checked and shown; defaults to the
 *   sublayers the layer already shows
 * @property {{id: number}[]} [subLayersList] Only list these sublayers
 * @property {boolean} [allVisible] Start with every sublayer checked
 * @property {boolean} [expanded] Start with the service's row open
 */

/**
 * @typedef {object} EsriFeatureLayerConfig
 * @property {string} name
 * @property {Layer} layer An esri-leaflet `L.esri.featureLayer`
 * @property {boolean} [checked] Start checked and shown, the default
 */

/** @typedef {{id: number, name: string, parentLayerId: number, subLayerIds: number[] | null}} Sublayer */
/** @typedef {{layerId: number, legend: {label?: string, imageData: string, contentType?: string}[]}} SublayerLegend */
/** @typedef {TreeNode & {id?: number}} EsriNode */

// A group's id in the layer's list shows all of its sublayers, so the tree lists the sublayers instead
/** @type {WeakMap<DynamicMapLayer, Set<number>>} */
const groupIds = new WeakMap();

/** @type {LayerTreeProvider<EsriDynamicLayerConfig, EsriNode>} */
export const esriDynamicProvider = {
  init: ({ layer }, map) => map.addLayer(layer),

  async load(config) {
    if (!config.layer.service) {
      throw new Error('LayerTreeControl: esriDynamic needs an esri-leaflet DynamicMapLayer');
    }
    const [legend, info] = await Promise.all([
      request(config.layer, '/legend'),
      request(config.layer, '/'),
    ]);
    /** @type {Sublayer[]} */
    const sublayers = info.layers ?? [];
    groupIds.set(
      config.layer,
      new Set(sublayers.filter((sub) => sub.subLayerIds).map((sub) => sub.id))
    );
    return buildTree(config, sublayers, legendsById(legend.layers ?? []));
  },

  update({ layer }, map, { shown, hidden }) {
    const groups = groupIds.get(layer) ?? new Set();
    const hiddenIds = new Set(hidden.map((node) => node.id));
    const shownIds = shown.map((node) => /** @type {number} */ (node.id));
    const kept = (layer.getLayers() ?? []).filter(
      (id) => !groups.has(id) && !hiddenIds.has(id) && !shownIds.includes(id)
    );
    layer.setLayers([...kept, ...shownIds]);
  },
};

/** @type {LayerTreeProvider<EsriFeatureLayerConfig, TreeNode & {layer: Layer}>} */
export const esriFeatureProvider = {
  load: ({ name, layer, checked = true }) => ({ name, layer, checked }),
  update: leafletProvider.update,
};

/**
 * esri-leaflet takes options like withCredentials from the request context, so pass the layer.
 * @param {DynamicMapLayer} layer
 * @param {string} path
 * @returns {Promise<any>}
 */
function request(layer, path) {
  return new Promise((resolve, reject) => {
    layer.service.get(
      path,
      {},
      (error, response) => (error ? reject(error) : resolve(response)),
      layer
    );
  });
}

/**
 * @param {SublayerLegend[]} layers
 * @returns {Map<number, LegendItem[]>}
 */
function legendsById(layers) {
  return new Map(
    layers.map(({ layerId, legend }) => [
      layerId,
      legend.map(({ label, imageData, contentType = 'image/png' }) => ({
        label,
        src: `data:${contentType};base64,${imageData}`,
      })),
    ])
  );
}

/**
 * @param {EsriDynamicLayerConfig} config
 * @param {Sublayer[]} sublayers
 * @param {Map<number, LegendItem[]>} legends
 * @returns {EsriNode}
 */
function buildTree(
  {
    name,
    layer,
    visibleLayers = layer.getLayers() ?? [],
    subLayersList,
    allVisible = false,
    expanded,
  },
  sublayers,
  legends
) {
  const allowed = subLayersList && new Set(subLayersList.map((sub) => sub.id));
  const byId = new Map(
    sublayers.filter((sub) => !allowed || allowed.has(sub.id)).map((sub) => [sub.id, sub])
  );
  const visible = new Set(visibleLayers);

  /**
   * @param {Sublayer} sub
   * @returns {EsriNode}
   */
  const toNode = (sub) => {
    const node = { id: sub.id, name: sub.name, checked: allVisible || visible.has(sub.id) };
    if (!sub.subLayerIds) return { ...node, legend: legends.get(sub.id) };
    const children = sub.subLayerIds
      .filter((id) => byId.has(id))
      .map((id) => toNode(/** @type {Sublayer} */ (byId.get(id))));
    return { ...node, children };
  };

  const top = [...byId.values()].filter((sub) => sub.parentLayerId === -1).map(toNode);
  // A service with a single layer is shown as one row
  return top.length === 1 && !top[0].children
    ? { ...top[0], name }
    : { name, expanded, children: top };
}
