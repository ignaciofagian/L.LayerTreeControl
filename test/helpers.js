import * as L from 'leaflet';
import { LayerTreeControl } from '../src/LayerTreeControl.js';
import '../src/LayerTreeControl.css';

export { L, LayerTreeControl };

const LeafletMap = L.LeafletMap ?? L.Map;
const WMSTileLayer = L.WMSTileLayer ?? L.TileLayer.WMS;

export function createMap() {
  const container = document.createElement('div');
  container.style.cssText = 'width: 400px; height: 300px';
  document.body.append(container);
  const map = new LeafletMap(container).setView([0, 0], 2);
  return { map, container };
}

export const createControl = (layers, options) => new LayerTreeControl(layers, options);

export const createWmsLayer = (url, options) => new WMSTileLayer(url, options);

// Tree rows render in promise callbacks, so give them a turn to reach the DOM.
export const flush = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

export const labels = (control) =>
  [...control.getContainer().querySelectorAll('.tree-label')].map((label) => label.textContent);

export function row(control, name) {
  const headers = control.getContainer().querySelectorAll('.leaf-header, .node-header');
  const header = [...headers].find((el) => el.querySelector('.tree-label')?.textContent === name);
  if (!header) throw new Error(`No tree row named "${name}"`);
  return header;
}

export const isChecked = (header) => header.querySelector('.check-box').checked;
export const toggle = (header) => header.querySelector('.check-box').click();
export const toggleExpand = (header) => header.querySelector('.tree-icon').click();
export const childrenOf = (header) => header.parentElement.querySelector(':scope > .tree-children');
export const isHidden = (el) => el.classList.contains('hidden');

// Stands in for esri-leaflet's DynamicMapLayer: a map layer that shows the sublayer ids given to setLayers.
class FakeDynamicMapLayer extends L.Layer {
  constructor(options) {
    super();
    L.Util.setOptions(this, options);
    this._visibleIds = options.layers ?? [];
  }

  onAdd() {}

  onRemove() {}

  getLayers() {
    return this._visibleIds.slice();
  }

  setLayers(ids) {
    this._visibleIds = ids;
  }
}

// Answers the ArcGIS REST `/` and `/legend` requests the way esri-leaflet's service does.
export function createEsriLayer({ info, legend, delay = 0, ...options }) {
  const service = {
    get(path, params, callback) {
      const response = path === '/legend' ? legend : info;
      setTimeout(() => callback(undefined, structuredClone(response)), delay);
    },
  };
  const layer = new FakeDynamicMapLayer({ url: 'https://arcgis.invalid/MapServer', ...options });
  layer.service = service;
  return layer;
}
