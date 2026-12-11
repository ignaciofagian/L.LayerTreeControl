// Imports the package by name, so this checks the emitted declarations through the `types` export condition.
import { LayerGroup, LeafletMap, TileLayer, WMSTileLayer } from 'leaflet';
import { LayerTreeControl } from 'leaflet-layer-tree';
import type { LayerTreeControlOptions, LayerTreeProvider, TreeNode } from 'leaflet-layer-tree';

const map = new LeafletMap('map');
const options: LayerTreeControlOptions = {
  position: 'topleft',
  renderLegends: false,
  title: 'Capas',
};

// the built-in layer types, chaining like any control
const control = new LayerTreeControl(
  [
    { type: 'leaflet', name: 'Points', layer: new LayerGroup() },
    { type: 'leaflet', name: 'Parks', layer: new LayerGroup(), legend: 'parks.png' },
    {
      type: 'leaflet',
      name: 'Trails',
      layer: new LayerGroup(),
      legend: [{ label: 'Trail', style: { color: '#a52', fill: false, dashArray: [4, 2] } }],
    },
    {
      type: 'leaflet',
      name: 'Group',
      expanded: true,
      children: [
        {
          name: 'WMS',
          layer: new WMSTileLayer('https://example.com/wms', { layers: 'a' }),
          checked: true,
        },
      ],
    },
  ],
  options
).addTo(map);
control.addLayer({
  type: 'leaflet',
  name: 'Tiles',
  layer: new TileLayer('https://example.com/{z}/{x}/{y}.png'),
});
control.addLayer({
  type: 'wms',
  name: 'GeoServer group',
  layer: new WMSTileLayer('https://example.com/geoserver/wms', { layers: 'topp:group' }),
  expanded: true,
});

// options on an instance have the defaults filled in
const title: string = control.options.title;
const renderLegends: boolean = control.options.renderLegends;

// a custom provider gets its own config and node types
interface WmtsConfig {
  type: 'wmts';
  name: string;
  url: string;
}
const wmts: LayerTreeProvider<WmtsConfig, TreeNode & { url: string }> = {
  load: ({ name, url }) => ({ name, url }),
  update: (config, map, { shown, hidden }) => {
    const urls: string[] = shown.map((node) => node.url);
    map.attributionControl?.addAttribution(`${urls.length - hidden.length}`);
  },
};
LayerTreeControl.registerProvider('wmts', wmts);
new LayerTreeControl([{ type: 'wmts', name: 'Ortho', url: 'https://example.com/wmts' }]);

// @ts-expect-error renderLegends is a boolean
new LayerTreeControl([], { renderLegends: 'yes' });
// @ts-expect-error every entry needs a name
new LayerTreeControl([{ type: 'leaflet' }]);
// @ts-expect-error a provider needs update
LayerTreeControl.registerProvider('broken', { load: () => ({ name: 'x' }) });
const typo: LayerTreeProvider<WmtsConfig, TreeNode & { url: string }> = {
  ...wmts,
  // @ts-expect-error update gets the provider's own node type, which has no `uri`
  update: (c, m, { shown }) => shown[0].uri,
};
