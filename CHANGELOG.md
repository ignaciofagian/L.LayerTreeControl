# Changelog

## 2.0.0

Supports Leaflet 1.9 and 2.0 from one release, following Leaflet's plugin guide.

### Breaking changes

- The plugin is an ES module, `import {LayerTreeControl} from 'leaflet-layer-tree'`, with a script build,
  `dist/leaflet-layer-tree-global.js`, that adds `L.LayerTreeControl` to the global `L`. On Leaflet 1.x the script
  build also keeps `L.Control.LayerTreeControl` and `L.control.layerTreeControl()`. Script tags that loaded
  `src/L.LayerTreeControl.js` need the new file.
- The stylesheet is `src/LayerTreeControl.css`, or `leaflet-layer-tree/LayerTreeControl.css` with a bundler, and
  uses no images.
- Requires Leaflet 1.9 or newer, and Baseline 2022 browsers.
- Checking a group opens it, and turns all of its layers on when none were chosen inside it (#2). Unchecking it closes
  it. Checking a layer with a legend opens the legend.
- The panel has the frame of Leaflet's layers control, checkboxes are native, and the expand icon is a button.

### New

- Custom layer types, with `LayerTreeControl.registerProvider()`.
- `title` option, the accessible label of the layer list.
- Keyboard and screen reader support.
- TypeScript types.
- Rows inside a group that is off show dimmed.
- `esriFeature` layers can be turned on and off.

### Fixes

- Layers inside custom trees never showed when checked (#9).
- WMS legends now send the layer's WMS `version` (#11).
- Layer names are inserted as text instead of HTML.
- An ArcGIS sublayer without a legend no longer stops the tree from rendering.
- `subLayersList` no longer breaks the tree when it leaves out the child of a group.
- Toggling an ArcGIS service with a single sublayer no longer sends an invalid sublayer id.
- ArcGIS layers created without a `layers` option no longer throw on the first toggle.
- Checking a layer whose groups were off also shows the other layers checked in those groups.
- Clicking a layer's name toggles it.
- ArcGIS legend images use their own image type instead of JPEG.
- The `layers` array given to the control is no longer modified.

## 1.0.0

First release.
