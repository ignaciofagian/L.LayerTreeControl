# L.LayerTreeControl

[![CI](https://github.com/ignaciofagian/L.LayerTreeControl/actions/workflows/ci.yml/badge.svg)](https://github.com/ignaciofagian/L.LayerTreeControl/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/leaflet-layer-tree.svg)](https://www.npmjs.com/package/leaflet-layer-tree)
[![license](https://img.shields.io/github/license/ignaciofagian/L.LayerTreeControl.svg)](LICENSE)
[![Leaflet](https://img.shields.io/badge/leaflet-%E2%89%A51.0-green)](https://leafletjs.com/)

A Leaflet plugin to group Leaflet, WMS and ArcGIS layers in a **nested tree** with per-layer legends.

![Screenshot](screenshot.png)

**[Live demo →](https://ignaciofagian.github.io/L.LayerTreeControl/example)**

## Features

- Nested tree with group / leaf nodes, expand & collapse
- Per-layer WMS `GetLegendGraphic` legends out of the box
- ArcGIS Dynamic Map Service support via `esri-leaflet`
- Custom tree definition for any Leaflet `TileLayer` / `WMSLayer`
- No framework dependency — plain Leaflet plugin

## Install

```bash
npm install leaflet-layer-tree
```

Or via CDN:

```html
<link rel="stylesheet" href="https://unpkg.com/leaflet-layer-tree/src/L.LayerTreeControl.css" />
<script src="https://unpkg.com/leaflet-layer-tree/src/L.LayerTreeControl.js"></script>
```

**Peer dependencies:** `leaflet >= 1.0`. ArcGIS layers additionally require [`esri-leaflet`](https://github.com/Esri/esri-leaflet).

## Usage

```javascript
var esriSampleUsa = L.esri.dynamicMapLayer({
  url: 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer',
  opacity: 0.7,
  layers: [],
});

var wmsGlobalPopulation = L.tileLayer.wms('https://sedac.ciesin.columbia.edu/geoserver/wms?', {
  layers: 'gpw-v3:gpw-v3-population-density_2000',
  transparent: true,
  format: 'image/png',
});

var layers = [
  { type: 'esriDynamic', name: 'Sample USA (esri)', layer: esriSampleUsa },
  {
    type: 'leaflet',
    name: 'Custom tree',
    children: [
      {
        name: 'Level 1',
        children: [{ name: 'Global Population', layer: wmsGlobalPopulation }],
      },
    ],
  },
];

var layerTreeCtrl = new L.Control.LayerTreeControl(layers, { position: 'topright' });
map.addControl(layerTreeCtrl);
```

## API

### `new L.Control.LayerTreeControl(layers, options)`

#### Options

| Option          | Type    | Default      | Description                                        |
| --------------- | ------- | ------------ | -------------------------------------------------- |
| `position`      | string  | `'topright'` | Standard Leaflet control position.                 |
| `renderLegends` | boolean | `true`       | Show per-layer legend images next to checkboxes.   |

#### Layer object

Each entry in `layers` has a `type`:

**`esriDynamic`** — ArcGIS Dynamic Map Service (via `esri-leaflet`)

```js
{
  type: 'esriDynamic',
  name: 'My service',
  layer: L.esri.dynamicMapLayer({ url, opacity, layers: [] }),
  visibleLayers: [0, 2],   // optional, initially visible sublayer ids
  subLayersList: [...],    // optional, restrict which sublayers are shown
  allVisible: false        // optional, enable all sublayers on load
}
```

**`leaflet`** — any Leaflet `TileLayer`, WMS layer, or a custom subtree

```js
{
  type: 'leaflet',
  name: 'My group',
  // Either a single layer:
  layer: aLeafletLayer,
  // Or a subtree:
  children: [
    { name: 'Child A', layer: aLeafletLayer, legend: '/path/to/legend.png' },
    { name: 'Child B', children: [...] }
  ]
}
```

**`esriFeature`** — ArcGIS Feature Service *(experimental, read-only; `updateActiveLayers` is not implemented yet)*

### Methods

- `addLayer(layerObj)` — add a layer group at runtime.
- Standard Leaflet control methods: `addTo(map)`, `remove()`, `getContainer()`.

## Development

```bash
npm install
npm run lint           # eslint on src/
npm run format         # format with prettier
npm run format:check   # check without writing
```

## Contributing

PRs welcome. Please open an issue first for non-trivial changes.

## License

[MIT](LICENSE) © Ignacio Fagian
