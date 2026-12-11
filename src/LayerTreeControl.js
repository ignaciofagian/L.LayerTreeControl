import * as L from 'leaflet';
import { leafletProvider } from './providers/leaflet.js';
import { esriDynamicProvider, esriFeatureProvider } from './providers/esri.js';
import { wmsProvider } from './providers/wms.js';

/** @import {LeafletLayerConfig} from './providers/leaflet.js' */
/** @import {EsriDynamicLayerConfig, EsriFeatureLayerConfig} from './providers/esri.js' */
/** @import {WmsLayerConfig} from './providers/wms.js' */

/**
 * @typedef {object} LayerTreeControlProps
 * @property {boolean} renderLegends Show the legends of the layers.
 * @property {string} title Accessible label of the layer list; translate it like Leaflet's LayersControl title.
 */

/** @typedef {L.ControlOptions & Partial<LayerTreeControlProps>} LayerTreeControlOptions */

/**
 * An entry of the control's `layers`: `type` picks the provider that reads the rest.
 * @typedef {({type: 'leaflet'} & LeafletLayerConfig)
 *   | ({type: 'wms'} & WmsLayerConfig)
 *   | ({type: 'esriDynamic'} & EsriDynamicLayerConfig)
 *   | ({type: 'esriFeature'} & EsriFeatureLayerConfig)
 *   | {type: string, name: string, [key: string]: unknown}} LayerConfig
 */

/** @typedef {{src: string, label?: string}} LegendItem */

/**
 * A row of the tree, built by a provider from a `layers` entry. A group has `children`.
 * A layer may have `legend` items (inline when there's one, an expandable list otherwise)
 * or a `legendImage` shown when the row is expanded. Providers can add the fields they need.
 * @typedef {object} TreeNode
 * @property {string} name
 * @property {boolean} [checked] Start checked, as if clicked: the control shows its layers
 * @property {boolean} [expanded] Start open
 * @property {TreeNode[]} [children]
 * @property {LegendItem[]} [legend]
 * @property {string} [legendImage]
 */

/**
 * Turns one `layers` entry into a tree, and shows or hides its layers.
 * @template [Config=any]
 * @template {TreeNode} [Node=TreeNode]
 * @typedef {object} LayerTreeProvider
 * @property {(config: Config, map: L.Map) => Node | Promise<Node>} load
 *   Builds the tree; `map` tells which layers are already showing.
 * @property {(config: Config, map: L.Map, changes: {shown: Node[], hidden: Node[]}) => void} update
 *   Called when a checkbox changes, with the layers that became visible and the rows that stopped being visible.
 * @property {(config: Config, map: L.Map) => void} [init] Called when the entry is added to a map
 */

/**
 * @typedef {object} TreeItem
 * @property {TreeNode} node
 * @property {TreeItem} [parent]
 * @property {HTMLElement} el
 * @property {HTMLInputElement} input
 * @property {boolean} checked
 * @property {TreeItem[]} children
 * @property {(expanded: boolean) => void} [setExpanded] Only on rows with something to expand
 */

/** @typedef {LayerTreeProvider<any, any>} AnyProvider Registered providers each take their own config and nodes */
/** @typedef {{config: LayerConfig, provider: AnyProvider}} Entry */

/** @type {Map<string, AnyProvider>} */
const providers = new Map();
let lastId = 0;

/** @extends {L.Control<LayerTreeControlOptions & LayerTreeControlProps>} */
export class LayerTreeControl extends L.Control {
  /** @type {LayerConfig[]} */
  _layers;
  /** @type {HTMLFieldSetElement} */
  _list;

  /**
   * Adds support for `layers` entries of the given `type`.
   * @template Config
   * @template {TreeNode} Node
   * @param {string} type
   * @param {LayerTreeProvider<Config, Node>} provider
   */
  static registerProvider(type, provider) {
    providers.set(type, provider);
  }

  /**
   * @param {LayerConfig[]} [layers] The entries of the tree, in order
   * @param {LayerTreeControlOptions} [options]
   */
  constructor(layers = [], options) {
    super(options);
    this._layers = [...layers];
  }

  /** @param {L.Map} map */
  onAdd(map) {
    // Leaflet's layers control classes give the panel the same frame as Leaflet's own widgets, per version
    const container = L.DomUtil.create(
      'div',
      'layer-tree-control leaflet-control-layers leaflet-control-layers-expanded'
    );
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);
    this._list = L.DomUtil.create('fieldset', 'layer-tree-list', container);
    this._list.setAttribute('aria-label', this.options.title);
    for (const config of this._layers) this._addEntry(config, map);
    return container;
  }

  /**
   * Adds an entry at the end of the tree.
   * @param {LayerConfig} config
   * @returns {this}
   */
  addLayer(config) {
    this._layers.push(config);
    if (this._map) this._addEntry(config, this._map);
    return this;
  }

  /**
   * @param {LayerConfig} config
   * @param {L.Map} map
   */
  _addEntry(config, map) {
    const provider = providers.get(config.type);
    if (!provider) throw new Error(`LayerTreeControl: unknown layer type "${config.type}"`);

    // Claim the row now, so trees that load asynchronously keep the configured order
    const slot = L.DomUtil.create('div', '', this._list);
    const entry = { config, provider };
    provider.init?.(config, map);
    Promise.resolve(provider.load(config, map)).then((node) => {
      this._showStartState(this._renderNode(node, slot, 1, entry), entry);
    });
  }

  /**
   * Rows that start checked follow the same rules as a click, and their layers are shown.
   * @param {TreeItem} root
   * @param {Entry} entry
   */
  _showStartState(root, entry) {
    // Deepest rows first, so a layer checks its groups before a group checks whether anything inside is chosen
    const checked = [root, ...descendants(root)].filter((item) => item.checked).reverse();
    for (const item of checked) turnOn(item);
    const shown = [...visibleItems(root)].filter((i) => !i.node.children).map((i) => i.node);
    if (shown.length) entry.provider.update(entry.config, this._map, { shown, hidden: [] });
  }

  /**
   * @param {TreeNode} node
   * @param {HTMLElement} parentEl
   * @param {number} level Depth of the row, from 1
   * @param {Entry} entry
   * @param {TreeItem} [parent]
   * @returns {TreeItem}
   */
  _renderNode(node, parentEl, level, entry, parent) {
    const isGroup = Array.isArray(node.children);
    const legend = this.options.renderLegends ? (node.legend ?? []) : [];
    const legendImage = this.options.renderLegends ? node.legendImage : undefined;
    const expandable = isGroup || !!legendImage || legend.length > 1;

    const el = L.DomUtil.create('div', isGroup ? 'tree-node' : 'tree-layer', parentEl);
    const header = L.DomUtil.create('div', isGroup ? 'node-header' : 'leaf-header', el);
    addSpaces(header, level);

    // Disclosure chevron before the checkbox, as in QGIS and ArcGIS; other rows keep its column empty
    const toggle = expandable
      ? L.DomUtil.create('button', 'tree-icon', header)
      : L.DomUtil.create('span', 'tree-icon-space', header);

    const checkLabel = L.DomUtil.create('label', 'tree-check', header);
    const input = L.DomUtil.create('input', 'check-box', checkLabel);
    input.type = 'checkbox';
    input.id = `layer-tree-${++lastId}`;
    input.checked = !!node.checked;
    input.setAttribute('aria-label', node.name);

    if (legend.length === 1)
      addLegendItem(legend[0], L.DomUtil.create('div', 'tree-legend-sm', header));

    const label = L.DomUtil.create('label', 'tree-label', header);
    L.DomUtil.create('span', '', label).textContent = node.name;
    // Expandable rows expand from their name; plain layers toggle from it
    if (!expandable) label.htmlFor = input.id;

    /** @type {TreeItem} */
    const item = { node, parent, el, input, checked: false, children: [] };
    setChecked(item, input.checked);
    input.addEventListener('change', () => this._onToggle(item, entry));
    if (!expandable) return item;

    const childrenEl = L.DomUtil.create('div', 'tree-children hidden', el);
    setAttributes(childrenEl, {
      id: `${input.id}-children`,
      role: 'group',
      'aria-label': node.name,
    });
    setAttributes(toggle, {
      type: 'button',
      'aria-label': node.name,
      'aria-expanded': 'false',
      'aria-controls': childrenEl.id,
    });
    item.setExpanded = (expanded) => setExpanded(toggle, childrenEl, expanded);
    if (node.expanded) item.setExpanded(true);
    header.addEventListener('click', (e) => {
      const target = /** @type {Element} */ (e.target);
      if (!target.closest('.tree-check')) {
        setExpanded(toggle, childrenEl, childrenEl.classList.contains('hidden'));
      }
    });

    if (node.children) {
      item.children = node.children.map((child) =>
        this._renderNode(child, childrenEl, level + 1, entry, item)
      );
    } else if (legendImage) {
      const row = L.DomUtil.create('div', 'legend', childrenEl);
      addSpaces(row, level + 1);
      const img = L.DomUtil.create('img', 'image', L.DomUtil.create('div', 'legend-image', row));
      img.src = legendImage;
      img.alt = node.name;
    } else {
      const list = L.DomUtil.create('div', 'legend-list', childrenEl);
      for (const legendItem of legend)
        addLegendItem(legendItem, list, { showLabel: true, level: level + 1 });
    }
    return item;
  }

  /**
   * @param {TreeItem} item
   * @param {Entry} entry
   */
  _onToggle(item, entry) {
    const root = rootOf(item);
    const before = visibleItems(root);
    if (item.input.checked) turnOn(item);
    else setChecked(item, false);
    // The row turned on opens and the row turned off closes; the others keep how they were
    item.setExpanded?.(item.checked);
    const after = visibleItems(root);

    entry.provider.update(entry.config, this._map, {
      shown: [...after].filter((i) => !before.has(i) && !i.node.children).map((i) => i.node),
      hidden: [...before].filter((i) => !after.has(i)).map((i) => i.node),
    });
  }
}

/** @param {TreeItem} item */
function rootOf(item) {
  while (item.parent) item = item.parent;
  return item;
}

/**
 * A row is visible when it and all of its groups are checked.
 * @param {TreeItem} item
 * @param {Set<TreeItem>} [visible]
 */
function visibleItems(item, visible = new Set()) {
  if (!item.checked) return visible;
  visible.add(item);
  for (const child of item.children) visibleItems(child, visible);
  return visible;
}

/**
 * Rows inside a group that is off keep their own state, so turning the group on again restores them.
 * @param {TreeItem} item
 * @param {boolean} checked
 */
function setChecked(item, checked) {
  item.checked = item.input.checked = checked;
  item.el.classList.toggle('unchecked', !checked);
}

/**
 * Checks a row so that it shows: its groups turn on too, and a group with nothing chosen inside
 * turns all of its layers on, so checking it always shows something.
 * @param {TreeItem} item
 */
function turnOn(item) {
  setChecked(item, true);
  for (let group = item.parent; group; group = group.parent) setChecked(group, true);
  if (item.children.length && !hasVisibleLayer(item)) {
    for (const descendant of descendants(item)) setChecked(descendant, true);
  }
}

/** @param {TreeItem} item */
function hasVisibleLayer(item) {
  return [...visibleItems(item)].some((visible) => !visible.node.children);
}

/**
 * @param {TreeItem} item
 * @returns {TreeItem[]}
 */
function descendants(item) {
  return item.children.flatMap((child) => [child, ...descendants(child)]);
}

/**
 * @param {Element} toggle
 * @param {Element} childrenEl
 * @param {boolean} expanded
 */
function setExpanded(toggle, childrenEl, expanded) {
  childrenEl.classList.toggle('hidden', !expanded);
  toggle.setAttribute('aria-expanded', String(expanded));
}

/**
 * @param {Element} el
 * @param {Record<string, string>} attributes
 */
function setAttributes(el, attributes) {
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
}

/**
 * @param {HTMLElement} el
 * @param {number} level
 */
function addSpaces(el, level) {
  for (let i = 1; i < level; i++) L.DomUtil.create('div', 'space', el);
}

/**
 * @param {LegendItem} legendItem
 * @param {HTMLElement} parentEl
 * @param {{showLabel?: boolean, level?: number}} [options]
 */
function addLegendItem({ src, label }, parentEl, { showLabel = false, level = 0 } = {}) {
  const row = L.DomUtil.create('div', 'legend', parentEl);
  addSpaces(row, level);
  const img = L.DomUtil.create('img', 'legend-img', row);
  img.src = src;
  // A label shown as text next to the image already names it
  img.alt = showLabel ? '' : (label ?? '');
  if (showLabel) L.DomUtil.create('span', 'legend-label', row).textContent = label ?? '';
}

// 1.x keeps defaults on the prototype, so give this class its own copy before merging into it
if (L.version.startsWith('1.')) {
  LayerTreeControl.prototype.options = Object.create(L.Control.prototype.options);
}
LayerTreeControl.mergeOptions({ position: 'topright', renderLegends: true, title: 'Layers' });

LayerTreeControl.registerProvider('leaflet', leafletProvider);
LayerTreeControl.registerProvider('wms', wmsProvider);
LayerTreeControl.registerProvider('esriDynamic', esriDynamicProvider);
LayerTreeControl.registerProvider('esriFeature', esriFeatureProvider);
