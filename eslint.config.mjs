// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['**/node_modules/', '**/cdk.out/', 'coverage/', 'reports/']),

  js.configs.recommended,

  // Type-aware rules: these use the TypeScript compiler to catch bugs plain
  // syntax rules can't, e.g. un-awaited promises, `any` leaking out of
  // JSON.parse or an SDK response, conditions that are always true.
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,

  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        // Finds the nearest tsconfig.json for each file automatically.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // Config files aren't part of any tsconfig, so lint them without types.
  {
    files: ['**/*.mjs', '**/*.mts'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
