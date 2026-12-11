import { expect, it } from 'vitest';
import * as Leaflet from 'leaflet';
import { LayerTreeControl } from '../src/LayerTreeControl.js';

// Like a page that loaded 1.x's leaflet.js or 2.0's leaflet-global.js before the plugin's script build
window.L = { ...Leaflet };
await import('../build/global.js');

const isV1 = Leaflet.version.startsWith('1.');

it('adds LayerTreeControl to the global L', () => {
  expect(window.L.LayerTreeControl).toBe(LayerTreeControl);
});

it.runIf(isV1)('keeps the 1.x names on Leaflet 1.x', () => {
  expect(window.L.Control.LayerTreeControl).toBe(LayerTreeControl);
  expect(window.L.control.layerTreeControl([])).toBeInstanceOf(LayerTreeControl);
});

it.runIf(!isV1)('adds no 1.x names on Leaflet 2', () => {
  expect(window.L.Control.LayerTreeControl).toBeUndefined();
  expect(window.L.control).toBeUndefined();
});
