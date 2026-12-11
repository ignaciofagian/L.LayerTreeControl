import { defineConfig } from 'rolldown';
import pkg from '../package.json' with { type: 'json' };

const banner = `/* @preserve
 * ${pkg.name} ${pkg.version}, ${pkg.description}. ${pkg.homepage}
 * (c) ${pkg.author}, ${pkg.license} license
 */`;

const output = { postBanner: banner, minify: true, comments: false, sourcemap: true };

// Keep the minifier from emitting syntax newer than the sources may use
const transform = { target: 'es2022' };

export default defineConfig([
  {
    input: './src/LayerTreeControl.js',
    external: ['leaflet'],
    transform,
    output: { ...output, file: './dist/leaflet-layer-tree.js' },
  },
  {
    input: './build/global.js',
    external: ['leaflet'],
    transform,
    output: {
      ...output,
      file: './dist/leaflet-layer-tree-global.js',
      format: 'iife',
      globals: { leaflet: 'L' },
    },
  },
]);
