# L.LayerTreeControl

[![npm version](https://img.shields.io/npm/v/leaflet-layer-tree.svg)](https://www.npmjs.com/package/leaflet-layer-tree)
[![license](https://img.shields.io/github/license/ignaciofagian/L.LayerTreeControl.svg)](LICENSE)
[![Leaflet 1.9 and 2.0](https://img.shields.io/badge/Leaflet-1.9%20%7C%202.0-199900)](https://leafletjs.com/)

A Leaflet control that groups your layers in a tree with their legends: plain Leaflet layers, WMS services and
ArcGIS map services, in nested groups you can turn on and off.

![The layer tree over a world map, with WMS boundaries and cities, their legends, and nested groups](screenshot.png)

**Demos:** [Leaflet 2](https://ignaciofagian.github.io/L.LayerTreeControl/example/) ·
[Leaflet 1.9](https://ignaciofagian.github.io/L.LayerTreeControl/example/v1.html) ·
[script tag and ArcGIS](https://ignaciofagian.github.io/L.LayerTreeControl/example/global.html)

## Features

- Nested groups of any depth, opened and closed with a chevron as in QGIS and ArcGIS Pro
- Legends: WMS `GetLegendGraphic` images out of the box, ArcGIS legend swatches, or your own images
- ArcGIS map services: the service's sublayers become a tree that sets which sublayers the map draws
- Looks like Leaflet's own layers control, and works with the keyboard and screen readers
- One release for Leaflet 1.9 and 2.0, as an ES module or a plain script
- Your own layer types through providers, and TypeScript types

## Requirements

- Leaflet 1.9 or 2.0
- [esri-leaflet](https://github.com/Esri/esri-leaflet) 3 for ArcGIS layers. It supports Leaflet 1.x only for now,
  so ArcGIS layers need Leaflet 1.9.
- [Baseline 2022](https://web.dev/baseline) browsers, the same as Leaflet 2: Safari 15.4+ and current Chrome, Edge
  and Firefox

## Install

### With a bundler

```bash
npm install leaflet leaflet-layer-tree
```

```js
import { LayerTreeControl } from 'leaflet-layer-tree';
import 'leaflet-layer-tree/LayerTreeControl.css';
```

### As a module from a CDN

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@2.0.0-beta.6/dist/leaflet.css" />
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/leaflet-layer-tree@2/src/LayerTreeControl.css"
/>
<script type="importmap">
  {
    "imports": {
      "leaflet": "https://cdn.jsdelivr.net/npm/leaflet@2.0.0-beta.6/dist/leaflet.js",
      "leaflet-layer-tree": "https://cdn.jsdelivr.net/npm/leaflet-layer-tree@2/dist/leaflet-layer-tree.js"
    }
  }
</script>
<script type="module">
  import { LayerTreeControl } from 'leaflet-layer-tree';
</script>
```

With Leaflet 1.9, map `leaflet` to `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet-src.esm.js`.

### With a script tag

Load the plugin's script build after Leaflet's global script, 1.9's `leaflet.js` or 2.0's `leaflet-global.js`. It
adds `L.LayerTreeControl`.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" />
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/leaflet-layer-tree@2/src/LayerTreeControl.css"
/>
<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/npm/leaflet-layer-tree@2/dist/leaflet-layer-tree-global.js"></script>
```

## Usage

```js
import { LeafletMap, TileLayer, WMSTileLayer } from 'leaflet';
import { LayerTreeControl } from 'leaflet-layer-tree';

const map = new LeafletMap('map').setView([20, 0], 2);
new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const wms = (layers) =>
  new WMSTileLayer('https://demo.mapserver.org/cgi-bin/wms', {
    layers,
    format: 'image/png',
    transparent: true,
  });

new LayerTreeControl([
  {
    type: 'leaflet',
    name: 'Boundaries',
    children: [
      { name: 'Continents', layer: wms('continents') },
      { name: 'Countries', layer: wms('country_bounds') },
    ],
  },
  { type: 'leaflet', name: 'Cities', layer: wms('cities') },
]).addTo(map);
```

On Leaflet 1.9 the same code works with `L.Map`, `L.TileLayer` and `L.TileLayer.WMS`. ArcGIS map services use an
esri-leaflet layer:

```js
new L.LayerTreeControl([
  {
    type: 'esriDynamic',
    name: 'USA',
    layer: L.esri.dynamicMapLayer({
      url: 'https://sampleserver6.arcgisonline.com/arcgis/rest/services/USA/MapServer',
      layers: [],
    }),
  },
]).addTo(map);
```

## How the tree works

- Checking a row shows its layers and opens it; unchecking hides them and closes it.
- Opening or closing a row with its chevron never changes the map. Clicking the name of a row that opens, a group or
  a layer with a legend, opens or closes it; clicking the name of any other layer toggles it.
- Checking a layer also checks the groups above it, because a layer only shows while its groups are on.
- Unchecking a group keeps the layers chosen inside it, so checking it again brings them back. If none were chosen,
  checking the group turns all of its layers on.
- While a group is off, its rows show dimmed when you open it.
- A layer that's already on the map when the control is added starts checked, as in Leaflet's layers control. Rows
  with `checked: true` start checked too, and the control shows their layers. Either way the rules above apply: the
  groups above a checked row start checked, and a group that starts checked with nothing chosen turns all of its
  layers on.
- Rows start closed, except those with `expanded: true`.

## API

### `new LayerTreeControl(layers, options)`

`layers` is the list of [entries](#layer-entries) of the tree, in order.

| Option          | Type    | Default      | Description                                                                              |
| --------------- | ------- | ------------ | ---------------------------------------------------------------------------------------- |
| `position`      | String  | `'topright'` | Position of the control, as for any Leaflet control.                                     |
| `renderLegends` | Boolean | `true`       | Show the legends of the layers.                                                          |
| `title`         | String  | `'Layers'`   | Accessible label of the layer list. Translate it, as you would Leaflet's layers control. |

| Method                                              | Returns | Description                                 |
| --------------------------------------------------- | ------- | ------------------------------------------- |
| `addLayer(entry)`                                   | `this`  | Adds an entry at the end of the tree.       |
| `LayerTreeControl.registerProvider(type, provider)` |         | Adds a [layer type](#your-own-layer-types). |

The control also has the methods of any Leaflet control, such as `addTo`, `remove` and `setPosition`.

### Layer entries

Each entry has a `type`, which says how to read it, and a `name`.

**`type: 'leaflet'`**, for any Leaflet layer or a group of them:

| Field      | Description                                                                                                                                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layer`    | A Leaflet layer.                                                                                                                                                                                                                                                |
| `children` | The rows of a group, as `{name, layer}` or `{name, children}`, instead of a `layer`.                                                                                                                                                                            |
| `legend`   | An image URL, a list of items, or `{largeImageUrl}`. An item is `{imageUrl, label}`, `{imageData, label}` (base64 PNG), or `{style, label}` to draw a swatch from Leaflet path options. WMS layers get their legend from `GetLegendGraphic` unless you set one. |
| `checked`  | Start checked and shown. Layers already on the map start checked without it.                                                                                                                                                                                    |
| `expanded` | Start open.                                                                                                                                                                                                                                                     |

The rows in `children` take the same fields.

Vector layers such as GeoJSON can describe their legend with the same path options they're drawn with. The
swatch is a filled square, a line with `fill: false`, or a circle with `radius`, using Leaflet's defaults for
anything left out:

```js
const parks = { color: '#2a2', fillOpacity: 0.4 };
const trails = { color: '#a52', fill: false, dashArray: '4 2' };

new LayerTreeControl([
  {
    type: 'leaflet',
    name: 'Outdoors',
    children: [
      {
        name: 'Parks',
        layer: new GeoJSON(parksData, { style: parks }),
        legend: [{ style: parks }],
      },
      {
        name: 'Trails',
        layer: new GeoJSON(trailsData, { style: trails }),
        legend: [{ style: trails }],
      },
    ],
  },
]).addTo(map);
```

A style function that depends on each feature can't be read back, so list its classes as legend items, each with
its `style` and `label`.

**`type: 'wms'`**, for a layer group on a WMS server such as GeoServer, MapServer or QGIS Server. The control reads
the server's `GetCapabilities` and lists the group's layers, with the legend each one publishes:

```js
new LayerTreeControl([
  {
    type: 'wms',
    name: 'Transport',
    layer: new WMSTileLayer('https://example.com/geoserver/wms', {
      layers: 'roads:transport',
      format: 'image/png',
      transparent: true,
    }),
  },
]).addTo(map);
```

| Field      | Description                                                                                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layer`    | A WMS tile layer whose `layers` names a layer group, or several layers. Checking rows sets its `layers` to the checked ones, in the server's order, so the map still requests one image. |
| `checked`  | Start checked and shown. A layer already on the map starts with all of its layers checked.                                                                                               |
| `expanded` | Start with the layer's row open.                                                                                                                                                         |

The server must allow requests from your page's origin (CORS) for the control to read its capabilities. If it
can't, the layer shows as a single row.

**`type: 'esriDynamic'`**, for an ArcGIS map service, with esri-leaflet on Leaflet 1.9:

| Field           | Description                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| `layer`         | An `L.esri.dynamicMapLayer`. The control adds it to the map, and checking sublayers calls `setLayers`.             |
| `visibleLayers` | Ids of the sublayers that start checked and shown. Defaults to the sublayers the layer shows, its `layers` option. |
| `subLayersList` | Only list these sublayers, as `[{id}]`.                                                                            |
| `allVisible`    | Start with every sublayer checked.                                                                                 |
| `expanded`      | Start with the service's row open.                                                                                 |

**`type: 'esriFeature'`**, for an `L.esri.featureLayer` in `layer`: one row that adds the layer to the map and
removes it. It starts checked unless you set `checked: false`.

### Your own layer types

A provider turns an entry into a tree of rows and shows or hides its layers. This one loads a GeoJSON file:

```js
import { GeoJSON } from 'leaflet';

LayerTreeControl.registerProvider('geojson', {
  async load({ name, url }) {
    const data = await (await fetch(url)).json();
    return { name, layer: new GeoJSON(data) };
  },
  update(entry, map, { shown, hidden }) {
    for (const node of hidden) if (node.layer) map.removeLayer(node.layer);
    for (const node of shown) map.addLayer(node.layer);
  },
});

new LayerTreeControl([{ type: 'geojson', name: 'Parks', url: 'parks.geojson' }]).addTo(map);
```

- `load(entry, map)` returns the row, or a promise of it: `{name, checked?, expanded?, children?, legend?,
legendImage?}`, where `legend` is a list of `{src, label?}` and `legendImage` an image URL. Add any fields your
  provider needs, like `layer` above. `map` tells which layers are already showing, to start their rows checked.
- `update(entry, map, {shown, hidden})` runs when a checkbox changes. `shown` has the layers that became visible,
  and `hidden` the rows that stopped being visible, groups included. It also runs once after `load`, to show the rows
  that start checked.
- `init(entry, map)`, optional, runs when the entry is added to a map.

With TypeScript, `LayerTreeProvider<Entry, Node>` types the entry and the rows of a provider.

## Accessibility

- The tree is a fieldset labeled by the `title` option. Each checkbox and expand button is named after its row, and
  expand buttons tell screen readers whether they're open.
- It works from the keyboard: Tab moves through the checkboxes and expand buttons, Space turns a row on or off, and
  Enter or Space on an expand button opens or closes the row.
- Checkboxes are native, so focus rings and Windows high contrast mode work as everywhere else.

## Migrating from 1.x

- With script tags, load `dist/leaflet-layer-tree-global.js` and `src/LayerTreeControl.css` instead of
  `src/L.LayerTreeControl.js` and `src/L.LayerTreeControl.css`. On Leaflet 1.x, `L.Control.LayerTreeControl` and
  `L.control.layerTreeControl()` still work; `L.LayerTreeControl` works with both versions.
- Leaflet 1.9 or newer and Baseline 2022 browsers are required.
- Checking a group opens it, and turns its layers on when none were chosen. Checking a layer opens its legend.
  `esriFeature` layers start checked and can be turned off.
- The panel has the frame of Leaflet's layers control. Checkboxes are native, without `.check-mark`, and the expand
  icon is a `button.tree-icon`, without the plus and minus images.

See the [changelog](CHANGELOG.md) for everything that changed.

## Questions

Ask in [Discussions](https://github.com/ignaciofagian/L.LayerTreeControl/discussions). For bugs, open an
[issue](https://github.com/ignaciofagian/L.LayerTreeControl/issues).

## Development

```bash
npm install
npx playwright install chromium   # once, for the browser tests
npm test                          # lint, type tests, and browser tests on Leaflet 1.9 and 2.0
npm run build                     # dist/ and the type declarations
```

To try the demos, serve the repository root, for example with `python -m http.server`, and open `example/`.
`index.html` and `v1.html` load the source in `../src`; `global.html` loads the published script build from jsDelivr.

## License

[MIT](LICENSE) © Ignacio Fagian
