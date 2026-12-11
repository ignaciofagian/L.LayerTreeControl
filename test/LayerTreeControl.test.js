import { afterEach, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import 'leaflet/dist/leaflet.css';
import {
  L,
  LayerTreeControl,
  childrenOf,
  createControl,
  createEsriLayer,
  createMap,
  createWmsLayer,
  flush,
  isChecked,
  isHidden,
  labels,
  row,
  toggle,
  toggleExpand,
} from './helpers.js';

let map, container;

beforeEach(() => {
  ({ map, container } = createMap());
});

afterEach(() => {
  map.remove();
  container.remove();
  vi.restoreAllMocks();
});

async function addControl(layers, options) {
  const control = createControl(layers, options).addTo(map);
  await flush();
  return control;
}

const transportTree = (layers = {}) => ({
  type: 'leaflet',
  name: 'Transport',
  children: [
    {
      name: 'Roads',
      children: [
        { name: 'Highways', layer: layers.highways ?? new L.LayerGroup() },
        { name: 'Streets', layer: layers.streets ?? new L.LayerGroup() },
      ],
    },
    { name: 'Rails', layer: layers.rails ?? new L.LayerGroup() },
  ],
});

const censusInfo = {
  layers: [
    { id: 0, name: 'Cities', parentLayerId: -1, subLayerIds: null },
    { id: 1, name: 'Transport', parentLayerId: -1, subLayerIds: [2, 3] },
    { id: 2, name: 'Roads', parentLayerId: 1, subLayerIds: null },
    { id: 3, name: 'Rails', parentLayerId: 1, subLayerIds: null },
  ],
};

const swatch = (label) => ({ label, contentType: 'image/png', imageData: 'iVBORw0KGgo=' });

// The shape inside an SVG data URL drawn for a legend swatch
const swatchShape = (src) =>
  new DOMParser().parseFromString(decodeURIComponent(src.split(',')[1]), 'image/svg+xml')
    .documentElement.firstElementChild;

const censusLegend = {
  layers: [
    { layerId: 0, legend: [swatch('City')] },
    { layerId: 2, legend: [swatch('Highway'), swatch('Street')] },
    { layerId: 3, legend: [swatch('Rail')] },
  ],
};

it('runs on the Leaflet version of the test project', () => {
  expect(L.version.startsWith(inject('leafletVersion'))).toBe(true);
});

it('has its own default options without changing the Control defaults', () => {
  expect(createControl([]).options).toMatchObject({ position: 'topright', renderLegends: true });
  expect(new L.Control().options.renderLegends).toBeUndefined();
});

describe('rendering', () => {
  it('renders one unchecked row per layer, in configuration order', async () => {
    const control = await addControl([
      { type: 'leaflet', name: 'Points', layer: new L.LayerGroup() },
      { type: 'leaflet', name: 'Lines', layer: new L.LayerGroup() },
    ]);

    expect(labels(control)).toEqual(['Points', 'Lines']);
    expect(isChecked(row(control, 'Points'))).toBe(false);
    expect(isChecked(row(control, 'Lines'))).toBe(false);
  });

  it('renders custom trees collapsed and expands them from the toggle icon', async () => {
    const control = await addControl([transportTree()]);
    const roads = row(control, 'Roads');
    const toggleButton = roads.querySelector('button.tree-icon');

    expect(labels(control)).toEqual(['Transport', 'Roads', 'Highways', 'Streets', 'Rails']);
    expect(isHidden(childrenOf(roads))).toBe(true);
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');

    toggleExpand(roads);
    expect(isHidden(childrenOf(roads))).toBe(false);
    expect(toggleButton.getAttribute('aria-expanded')).toBe('true');

    toggleExpand(roads);
    expect(isHidden(childrenOf(roads))).toBe(true);
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
  });

  it("has the same frame as Leaflet's own layers control", async () => {
    const control = await addControl([transportTree()]);
    const LayersControl = L.LayersControl ?? L.Control.Layers;
    const native = new LayersControl({}, {}, { collapsed: false }).addTo(map);
    const frame = (el) => {
      const style = getComputedStyle(el);
      return [
        'border',
        'borderRadius',
        'boxShadow',
        'backgroundColor',
        'color',
        'padding',
        'font',
      ].map((property) => style[property]);
    };

    expect(frame(control.getContainer())).toEqual(frame(native.getContainer()));
  });

  it('names each checkbox and expand button after its row', async () => {
    const control = await addControl([transportTree()]);
    const roads = row(control, 'Roads');

    expect(roads.querySelector('.check-box').getAttribute('aria-label')).toBe('Roads');
    expect(roads.querySelector('button.tree-icon').getAttribute('aria-label')).toBe('Roads');
  });

  it('opens a group when it is checked and closes it when unchecked', async () => {
    const control = await addControl([transportTree()]);
    const transport = row(control, 'Transport');
    const expanded = () =>
      transport.querySelector('button.tree-icon').getAttribute('aria-expanded');

    toggle(transport);
    expect(isHidden(childrenOf(transport))).toBe(false);
    expect(expanded()).toBe('true');

    toggle(transport);
    expect(isHidden(childrenOf(transport))).toBe(true);
    expect(expanded()).toBe('false');
  });

  it('only opens the row that was checked, not the groups inside it', async () => {
    const control = await addControl([transportTree()]);

    toggle(row(control, 'Transport'));

    expect(isHidden(childrenOf(row(control, 'Roads')))).toBe(true);
  });

  it('dims the rows of a group that is off', async () => {
    const control = await addControl([transportTree()]);
    const transportItem = row(control, 'Transport').parentElement;

    expect(transportItem.classList.contains('unchecked')).toBe(true);
    toggle(row(control, 'Transport'));
    expect(transportItem.classList.contains('unchecked')).toBe(false);
  });

  it('appends layers added after the control is on the map', async () => {
    const control = await addControl([
      { type: 'leaflet', name: 'Points', layer: new L.LayerGroup() },
    ]);

    control.addLayer({ type: 'leaflet', name: 'Lines', layer: new L.LayerGroup() });
    await flush();

    expect(labels(control)).toEqual(['Points', 'Lines']);
  });

  it('renders layer names as text, not HTML', async () => {
    const control = await addControl([
      { type: 'leaflet', name: '<b>Points</b>', layer: new L.LayerGroup() },
    ]);
    const label = control.getContainer().querySelector('.tree-label');

    expect(label.textContent).toBe('<b>Points</b>');
    expect(label.querySelector('b')).toBeNull();
  });
});

describe('leaflet layers', () => {
  it('adds a layer to the map when checked and removes it when unchecked', async () => {
    const points = new L.LayerGroup();
    const control = await addControl([{ type: 'leaflet', name: 'Points', layer: points }]);

    toggle(row(control, 'Points'));
    expect(isChecked(row(control, 'Points'))).toBe(true);
    expect(map.hasLayer(points)).toBe(true);

    toggle(row(control, 'Points'));
    expect(isChecked(row(control, 'Points'))).toBe(false);
    expect(map.hasLayer(points)).toBe(false);
  });

  it('toggles a layer when its name is clicked', async () => {
    const points = new L.LayerGroup();
    const control = await addControl([{ type: 'leaflet', name: 'Points', layer: points }]);

    row(control, 'Points').querySelector('.tree-label').click();

    expect(isChecked(row(control, 'Points'))).toBe(true);
    expect(map.hasLayer(points)).toBe(true);
  });

  it('adds the layer of a checked leaf inside a custom tree', async () => {
    const highways = new L.LayerGroup();
    const control = await addControl([transportTree({ highways })]);

    toggle(row(control, 'Highways'));

    expect(map.hasLayer(highways)).toBe(true);
  });

  it('checks the parent groups of a checked leaf', async () => {
    const control = await addControl([transportTree()]);

    toggle(row(control, 'Highways'));

    expect(isChecked(row(control, 'Roads'))).toBe(true);
    expect(isChecked(row(control, 'Transport'))).toBe(true);
  });

  it('hides the checked layers of an unchecked group and restores them when checked again', async () => {
    const highways = new L.LayerGroup();
    const streets = new L.LayerGroup();
    const control = await addControl([transportTree({ highways, streets })]);

    toggle(row(control, 'Highways'));
    toggle(row(control, 'Transport'));
    expect(map.hasLayer(highways)).toBe(false);
    expect(isChecked(row(control, 'Highways'))).toBe(true);

    toggle(row(control, 'Transport'));
    expect(map.hasLayer(highways)).toBe(true);
    expect(map.hasLayer(streets)).toBe(false);
  });
});

describe('starting state', () => {
  it('checks the layers that are already on the map', async () => {
    const points = new L.LayerGroup().addTo(map);
    const control = await addControl([{ type: 'leaflet', name: 'Points', layer: points }]);

    expect(isChecked(row(control, 'Points'))).toBe(true);
    expect(map.hasLayer(points)).toBe(true);
  });

  it('checks the groups of a layer that starts on the map', async () => {
    const highways = new L.LayerGroup().addTo(map);
    const control = await addControl([transportTree({ highways })]);

    expect(['Transport', 'Roads', 'Highways'].map((name) => isChecked(row(control, name)))).toEqual(
      [true, true, true]
    );
    expect(isChecked(row(control, 'Streets'))).toBe(false);
  });

  it('shows the layers of rows with checked: true', async () => {
    const rails = new L.LayerGroup();
    const control = await addControl([
      {
        type: 'leaflet',
        name: 'Transport',
        children: [{ name: 'Rails', layer: rails, checked: true }],
      },
    ]);

    expect(map.hasLayer(rails)).toBe(true);
    expect(isChecked(row(control, 'Transport'))).toBe(true);
  });

  it('shows every layer of a group that starts checked with none chosen', async () => {
    const layers = {
      highways: new L.LayerGroup(),
      streets: new L.LayerGroup(),
      rails: new L.LayerGroup(),
    };
    await addControl([{ ...transportTree(layers), checked: true }]);

    expect(Object.values(layers).map((layer) => map.hasLayer(layer))).toEqual([true, true, true]);
  });

  it('keeps a group that starts checked to the layers chosen inside it', async () => {
    const layers = { highways: new L.LayerGroup().addTo(map), streets: new L.LayerGroup() };
    await addControl([{ ...transportTree(layers), checked: true }]);

    expect(map.hasLayer(layers.streets)).toBe(false);
  });

  it('opens rows with expanded: true and leaves the others closed', async () => {
    const config = transportTree();
    config.expanded = true;
    const control = await addControl([config]);

    expect(isHidden(childrenOf(row(control, 'Transport')))).toBe(false);
    expect(row(control, 'Transport').querySelector('button').getAttribute('aria-expanded')).toBe(
      'true'
    );
    expect(isHidden(childrenOf(row(control, 'Roads')))).toBe(true);
  });

  it('can start a feature layer unchecked', async () => {
    const parcels = createEsriLayer({});
    const control = await addControl([
      { type: 'esriFeature', name: 'Parcels', layer: parcels, checked: false },
    ]);

    expect(isChecked(row(control, 'Parcels'))).toBe(false);
    expect(map.hasLayer(parcels)).toBe(false);
  });
});

describe('checking groups', () => {
  it('shows every layer of a group checked with none chosen', async () => {
    const layers = {
      highways: new L.LayerGroup(),
      streets: new L.LayerGroup(),
      rails: new L.LayerGroup(),
    };
    const control = await addControl([transportTree(layers)]);

    toggle(row(control, 'Transport'));

    expect(Object.values(layers).map((layer) => map.hasLayer(layer))).toEqual([true, true, true]);
    expect(
      ['Roads', 'Highways', 'Streets', 'Rails'].map((name) => isChecked(row(control, name)))
    ).toEqual([true, true, true, true]);
  });

  it('keeps the layers chosen inside a group instead of checking them all', async () => {
    const layers = {
      highways: new L.LayerGroup(),
      streets: new L.LayerGroup(),
      rails: new L.LayerGroup(),
    };
    const control = await addControl([transportTree(layers)]);

    toggle(row(control, 'Rails'));
    toggle(row(control, 'Transport'));
    toggle(row(control, 'Transport'));

    expect(Object.values(layers).map((layer) => map.hasLayer(layer))).toEqual([false, false, true]);
  });

  it('shows every layer when a group is checked whose chosen layers sit in a group that is off', async () => {
    const layers = {
      highways: new L.LayerGroup(),
      streets: new L.LayerGroup(),
      rails: new L.LayerGroup(),
    };
    const control = await addControl([transportTree(layers)]);

    toggle(row(control, 'Highways'));
    toggle(row(control, 'Roads'));
    toggle(row(control, 'Transport'));
    toggle(row(control, 'Transport'));

    // Only Highways was chosen, but its Roads group is off, so turning Transport on would show nothing
    expect(Object.values(layers).map((layer) => map.hasLayer(layer))).toEqual([true, true, true]);
  });
});

describe('legends', () => {
  const legendUrl = (control, name) =>
    new URL(childrenOf(row(control, name)).querySelector('img').src);

  it('requests a WMS GetLegendGraphic image for WMS layers', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', { layers: 'roads' });
    const control = await addControl([{ type: 'leaflet', name: 'Roads', layer: roads }]);
    const url = legendUrl(control, 'Roads');

    expect(url.origin + url.pathname).toBe('https://wms.invalid/service');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      service: 'WMS',
      request: 'GetLegendGraphic',
      format: 'image/png',
      layer: 'roads',
    });
  });

  it('sends the layer WMS version in the legend request', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', {
      layers: 'roads',
      version: '1.3.0',
    });
    const control = await addControl([{ type: 'leaflet', name: 'Roads', layer: roads }]);

    expect(legendUrl(control, 'Roads').searchParams.get('version')).toBe('1.3.0');
  });

  it('shows a WMS legend when its layer row is expanded', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', { layers: 'roads' });
    const control = await addControl([{ type: 'leaflet', name: 'Roads', layer: roads }]);
    const header = row(control, 'Roads');

    expect(isHidden(childrenOf(header))).toBe(true);
    toggleExpand(header);
    expect(isHidden(childrenOf(header))).toBe(false);
  });

  it('opens the legend of a layer when it is checked and closes it when unchecked', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', { layers: 'roads' });
    const control = await addControl([{ type: 'leaflet', name: 'Roads', layer: roads }]);
    const header = row(control, 'Roads');

    toggle(header);
    expect(isHidden(childrenOf(header))).toBe(false);

    toggle(header);
    expect(isHidden(childrenOf(header))).toBe(true);
  });

  it('shows a custom legend image next to a layer', async () => {
    const control = await addControl([
      {
        type: 'leaflet',
        name: 'Parks',
        layer: new L.LayerGroup(),
        legend: 'https://img.invalid/parks.png',
      },
    ]);
    const img = row(control, 'Parks').querySelector('.tree-legend-sm img');

    expect(img.src).toBe('https://img.invalid/parks.png');
  });

  it('draws legend swatches from Leaflet path styles', async () => {
    const control = await addControl([
      {
        type: 'leaflet',
        name: 'Survey',
        layer: new L.GeoJSON(),
        legend: [
          { label: 'Parks', style: { color: '#2a2', fillOpacity: 0.4 } },
          { label: 'Trails', style: { color: '#a52', fill: false, dashArray: '4 2' } },
          { label: 'Wells', style: { color: '#22a', radius: 6 } },
        ],
      },
    ]);
    const [park, trail, well] = [...childrenOf(row(control, 'Survey')).querySelectorAll('img')].map(
      (img) => swatchShape(img.src)
    );

    expect([park.tagName, trail.tagName, well.tagName]).toEqual(['rect', 'path', 'circle']);
    expect([park.getAttribute('fill'), park.getAttribute('fill-opacity')]).toEqual(['#2a2', '0.4']);
    expect([trail.getAttribute('fill'), trail.getAttribute('stroke-dasharray')]).toEqual([
      'none',
      '4 2',
    ]);
    expect(well.getAttribute('stroke')).toBe('#22a');
  });

  it('keeps style values out of the swatch markup', async () => {
    const color = '"/><script>alert(1)</script>';
    const control = await addControl([
      { type: 'leaflet', name: 'Parks', layer: new L.LayerGroup(), legend: [{ style: { color } }] },
    ]);
    const shape = swatchShape(row(control, 'Parks').querySelector('.tree-legend-sm img').src);

    expect(shape.ownerDocument.querySelector('script')).toBeNull();
    expect(shape.getAttribute('stroke')).toBe(color);
  });

  it('renders no legends when renderLegends is false', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', { layers: 'roads' });
    const control = await addControl([{ type: 'leaflet', name: 'Roads', layer: roads }], {
      renderLegends: false,
    });

    expect(control.getContainer().querySelector('img')).toBeNull();
  });
});

describe('ArcGIS dynamic layers', () => {
  async function addCensus(config = {}, layerOptions = {}) {
    const layer = createEsriLayer({ info: censusInfo, legend: censusLegend, ...layerOptions });
    const control = await addControl([{ type: 'esriDynamic', name: 'Census', layer, ...config }]);
    await vi.waitFor(() => row(control, 'Cities'));
    return { control, layer };
  }

  it('adds the service layer to the map and renders its sublayers', async () => {
    const { control, layer } = await addCensus();

    expect(map.hasLayer(layer)).toBe(true);
    expect(labels(control)).toEqual(['Census', 'Cities', 'Transport', 'Roads', 'Rails']);
  });

  it('makes a checked sublayer visible and checks its parents', async () => {
    const { control, layer } = await addCensus();

    toggle(row(control, 'Rails'));

    expect(layer.getLayers()).toEqual([3]);
    expect(isChecked(row(control, 'Transport'))).toBe(true);
    expect(isChecked(row(control, 'Census'))).toBe(true);
  });

  it('hides the sublayers of an unchecked group and restores them when checked again', async () => {
    const { control, layer } = await addCensus();

    toggle(row(control, 'Rails'));
    toggle(row(control, 'Transport'));
    expect(layer.getLayers()).toEqual([]);

    toggle(row(control, 'Transport'));
    expect(layer.getLayers()).toEqual([3]);
  });

  it('shows every sublayer when the service is checked with none chosen', async () => {
    const { control, layer } = await addCensus();

    toggle(row(control, 'Census'));

    expect(layer.getLayers()).toEqual([0, 2, 3]);
  });

  it('starts with the visibleLayers checked and shown', async () => {
    const { control, layer } = await addCensus({ visibleLayers: [0] });

    expect(isChecked(row(control, 'Cities'))).toBe(true);
    expect(isChecked(row(control, 'Census'))).toBe(true);
    expect(isChecked(row(control, 'Rails'))).toBe(false);
    expect(layer.getLayers()).toEqual([0]);
  });

  it('checks the sublayers the service layer already shows', async () => {
    const { control, layer } = await addCensus({}, { layers: [3] });

    expect(['Census', 'Transport', 'Rails'].map((name) => isChecked(row(control, name)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(isChecked(row(control, 'Roads'))).toBe(false);
    expect(layer.getLayers()).toEqual([3]);
  });

  it('lists the sublayers of a group the service layer shows by its id', async () => {
    const { control, layer } = await addCensus({}, { layers: [1] });

    expect(isChecked(row(control, 'Roads'))).toBe(true);
    expect(isChecked(row(control, 'Rails'))).toBe(true);
    expect(layer.getLayers()).toEqual([2, 3]);

    toggle(row(control, 'Roads'));
    expect(layer.getLayers()).toEqual([3]);
  });

  it('opens the service row with expanded', async () => {
    const { control } = await addCensus({ expanded: true });

    expect(isHidden(childrenOf(row(control, 'Census')))).toBe(false);
  });

  it('shows the service legend swatches', async () => {
    const { control } = await addCensus();
    const roadLabels = [...childrenOf(row(control, 'Roads')).querySelectorAll('.legend-label')];

    expect(row(control, 'Cities').querySelector('.tree-legend-sm img').src).toContain(
      'iVBORw0KGgo='
    );
    expect(roadLabels.map((label) => label.textContent)).toEqual(['Highway', 'Street']);
  });

  it('keeps the configured layer order while service metadata loads', async () => {
    const layer = createEsriLayer({ info: censusInfo, legend: censusLegend, delay: 30 });
    const control = await addControl([
      { type: 'esriDynamic', name: 'Census', layer },
      { type: 'leaflet', name: 'Points', layer: new L.LayerGroup() },
    ]);
    expect(labels(control)).toEqual(['Points']);

    await vi.waitFor(() => row(control, 'Cities'));
    expect(labels(control)).toEqual(['Census', 'Cities', 'Transport', 'Roads', 'Rails', 'Points']);
  });

  it('renders sublayers that have no legend', async () => {
    const info = structuredClone(censusInfo);
    info.layers.push({ id: 4, name: 'Imagery', parentLayerId: -1, subLayerIds: null });
    const layer = createEsriLayer({ info, legend: censusLegend });
    const control = await addControl([{ type: 'esriDynamic', name: 'Census', layer }]);

    await vi.waitFor(() => row(control, 'Imagery'));
  });

  it('only lists the sublayers in subLayersList', async () => {
    const { control } = await addCensus({ subLayersList: [{ id: 0 }, { id: 1 }, { id: 3 }] });

    expect(labels(control)).toEqual(['Census', 'Cities', 'Transport', 'Rails']);
  });
});

describe('WMS services', () => {
  const capabilities = ({ version = '1.1.1', namespace = '' } = {}) => `<?xml version="1.0"?>
    <WMS_Capabilities version="${version}" ${namespace} xmlns:xlink="http://www.w3.org/1999/xlink">
      <Capability>
        <Layer>
          <Title>Server</Title>
          <Layer>
            <Name>transport</Name>
            <Title>Transport</Title>
            <Layer>
              <Name>roads</Name>
              <Title>Roads</Title>
              <Style><Name>default</Name><LegendURL><OnlineResource xlink:href="https://wms.invalid/legend/roads.png"/></LegendURL></Style>
            </Layer>
            <Layer><Name>rails</Name><Title>Rails</Title></Layer>
          </Layer>
          <Layer><Name>cities</Name><Title>Cities</Title></Layer>
        </Layer>
      </Capability>
    </WMS_Capabilities>`;

  async function addService(layers, { response = capabilities(), onMap = false, version } = {}) {
    const fetchSpy = vi.spyOn(window, 'fetch').mockResolvedValue(new Response(response));
    const layer = createWmsLayer('https://wms.invalid/service', {
      layers,
      ...(version && { version }),
    });
    if (onMap) layer.addTo(map);
    const control = await addControl([{ type: 'wms', name: 'Transport (WMS)', layer }]);
    await vi.waitFor(() => row(control, 'Transport (WMS)'));
    return { control, layer, fetchSpy };
  }

  it('builds the tree of a layer group from GetCapabilities', async () => {
    const { control, fetchSpy } = await addService('transport');
    const url = new URL(fetchSpy.mock.calls[0][0]);

    expect(labels(control)).toEqual(['Transport (WMS)', 'Roads', 'Rails']);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      service: 'WMS',
      request: 'GetCapabilities',
      version: '1.1.1',
    });
  });

  it('lists every layer the WMS layer requests', async () => {
    const { control } = await addService('transport,cities');

    expect(labels(control)).toEqual(['Transport (WMS)', 'Transport', 'Roads', 'Rails', 'Cities']);
  });

  it("uses each layer's LegendURL, and GetLegendGraphic without one", async () => {
    const { control } = await addService('transport');
    const rails = new URL(childrenOf(row(control, 'Rails')).querySelector('img').src);

    expect(childrenOf(row(control, 'Roads')).querySelector('img').src).toBe(
      'https://wms.invalid/legend/roads.png'
    );
    expect(Object.fromEntries(rails.searchParams)).toMatchObject({
      request: 'GetLegendGraphic',
      layer: 'rails',
    });
  });

  it('requests only the checked layers, in the order of the service', async () => {
    const { control, layer } = await addService('transport');

    toggle(row(control, 'Rails'));
    expect(layer.wmsParams.layers).toBe('rails');
    expect(map.hasLayer(layer)).toBe(true);

    toggle(row(control, 'Roads'));
    expect(layer.wmsParams.layers).toBe('roads,rails');

    toggle(row(control, 'Transport (WMS)'));
    expect(map.hasLayer(layer)).toBe(false);
  });

  it('starts with every layer checked when the group layer is on the map', async () => {
    const { control, layer } = await addService('transport', { onMap: true });

    expect(isChecked(row(control, 'Roads'))).toBe(true);
    expect(isChecked(row(control, 'Rails'))).toBe(true);
    expect(layer.wmsParams.layers).toBe('roads,rails');
  });

  it('reads WMS 1.3.0 capabilities, with their namespace', async () => {
    const response = capabilities({
      version: '1.3.0',
      namespace: 'xmlns="http://www.opengis.net/wms"',
    });
    const { control, fetchSpy } = await addService('transport', { response, version: '1.3.0' });

    expect(labels(control)).toEqual(['Transport (WMS)', 'Roads', 'Rails']);
    expect(new URL(fetchSpy.mock.calls[0][0]).searchParams.get('version')).toBe('1.3.0');
  });

  it('shows the layer as one row when GetCapabilities fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(window, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const layer = createWmsLayer('https://wms.invalid/service', { layers: 'transport' });
    const control = await addControl([{ type: 'wms', name: 'Transport (WMS)', layer }]);
    await vi.waitFor(() => row(control, 'Transport (WMS)'));

    expect(labels(control)).toEqual(['Transport (WMS)']);
    toggle(row(control, 'Transport (WMS)'));
    expect(map.hasLayer(layer)).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });
});

describe('ArcGIS feature layers', () => {
  it('shows the layer as one checked row that toggles it', async () => {
    const parcels = createEsriLayer({});
    const control = await addControl([{ type: 'esriFeature', name: 'Parcels', layer: parcels }]);

    expect(map.hasLayer(parcels)).toBe(true);
    expect(isChecked(row(control, 'Parcels'))).toBe(true);

    toggle(row(control, 'Parcels'));
    expect(map.hasLayer(parcels)).toBe(false);
  });
});

describe('accessibility', () => {
  it('labels the layer list with the title option', async () => {
    const control = await addControl([transportTree()]);
    const translated = await addControl([transportTree()], { title: 'Capas' });

    expect(control.getContainer().querySelector('fieldset').getAttribute('aria-label')).toBe(
      'Layers'
    );
    expect(translated.getContainer().querySelector('fieldset').getAttribute('aria-label')).toBe(
      'Capas'
    );
  });

  it('links each expand button to the group of rows it shows', async () => {
    const control = await addControl([transportTree()]);
    const roads = row(control, 'Roads');
    const controlsId = roads.querySelector('button.tree-icon').getAttribute('aria-controls');

    expect(document.getElementById(controlsId)).toBe(childrenOf(roads));
    expect(childrenOf(roads).getAttribute('role')).toBe('group');
  });

  it('expands and collapses a group from the keyboard', async () => {
    const control = await addControl([transportTree()]);
    const transport = row(control, 'Transport');

    transport.querySelector('button.tree-icon').focus();
    await userEvent.keyboard('{Enter}');
    expect(isHidden(childrenOf(transport))).toBe(false);

    await userEvent.keyboard(' ');
    expect(isHidden(childrenOf(transport))).toBe(true);
  });

  it('toggles a layer from the keyboard', async () => {
    const points = new L.LayerGroup();
    const control = await addControl([{ type: 'leaflet', name: 'Points', layer: points }]);

    row(control, 'Points').querySelector('.check-box').focus();
    await userEvent.keyboard(' ');

    expect(map.hasLayer(points)).toBe(true);
  });

  it('gives legend images text alternatives without repeating visible labels', async () => {
    const roads = createWmsLayer('https://wms.invalid/service', { layers: 'roads' });
    const census = createEsriLayer({ info: censusInfo, legend: censusLegend });
    const control = await addControl([
      { type: 'leaflet', name: 'Roads WMS', layer: roads },
      { type: 'esriDynamic', name: 'Census', layer: census },
    ]);
    await vi.waitFor(() => row(control, 'Cities'));
    const listed = [...childrenOf(row(control, 'Roads')).querySelectorAll('img')];

    expect(childrenOf(row(control, 'Roads WMS')).querySelector('img').alt).toBe('Roads WMS');
    expect(row(control, 'Cities').querySelector('.tree-legend-sm img').alt).toBe('City');
    expect(listed.map((img) => img.alt)).toEqual(['', '']);
  });
});

describe('providers', () => {
  it('renders and updates layer types from registered providers', async () => {
    const updates = [];
    LayerTreeControl.registerProvider('test', {
      load: ({ name }) => ({ name, children: [{ name: 'Child' }] }),
      update: (config, map, changes) => updates.push(changes),
    });
    const control = await addControl([{ type: 'test', name: 'Custom' }]);

    toggle(row(control, 'Child'));

    expect(labels(control)).toEqual(['Custom', 'Child']);
    expect(updates).toEqual([{ shown: [{ name: 'Child' }], hidden: [] }]);
  });

  it('throws for layer types without a provider', () => {
    expect(() => createControl([{ type: 'unknown', name: 'X' }]).addTo(map)).toThrow('"unknown"');
  });
});
