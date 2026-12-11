import js from '@eslint/js';
import baselineJs from 'eslint-plugin-baseline-js';
import globals from 'globals';

export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
    rules: { eqeqeq: ['error', 'smart'] },
  },
  {
    files: ['src/**/*.js', 'build/global.js'],
    plugins: { 'baseline-js': baselineJs },
    rules: {
      'baseline-js/use-baseline': [
        'error',
        {
          available: 2022, // same browser floor as Leaflet 2 (Safari 15.4+)
          includeWebApis: { preset: 'auto' },
          includeJsBuiltins: { preset: 'auto' },
        },
      ],
    },
  },
  {
    files: ['*.config.js', 'build/rolldown.config.js'],
    languageOptions: { globals: globals.node },
  },
];
