import { LayerTreeControl } from '../src/LayerTreeControl.js';

// leaflet is external here and resolves to window.L, from 1.x's leaflet.js or 2.0's leaflet-global.js
const L = window.L;
L.LayerTreeControl = LayerTreeControl;

// 2.0 has no nested names or factories, so only 1.x pages get the names this plugin had before
if (L.version.startsWith('1.')) {
  L.Control.LayerTreeControl = LayerTreeControl;
  L.control.layerTreeControl = (layers, options) => new LayerTreeControl(layers, options);
}
