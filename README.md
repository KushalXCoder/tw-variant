<div align="center">

<img src="./assets/logo.svg" width="120" alt="tw-variant logo" />

# tw-variant

<p>
  A TypeScript utility for grouping Tailwind variant prefixes.<br/>
  Avoid repeating <code>hover:</code>, <code>focus:</code>, <code>dark:</code> prefixes.
</p>

<p>
  <img src="https://img.shields.io/npm/v/tw-variant?style=for-the-badge" />
  <img src="https://img.shields.io/npm/dm/tw-variant?style=for-the-badge" />
  <img src="https://img.shields.io/npm/l/tw-variant?style=for-the-badge" />
</p>

Visit the NPM package here - https://www.npmjs.com/package/tw-variant
</br>
Docs - https://tw-variant-docs.vercel.app/

<p>
  Web docs coming soon, till then refer the README below : )
</p>

</div>

---

<img width="1279" height="401" alt="image" src="https://github.com/user-attachments/assets/5938c0dc-7be5-4051-bae5-e5673766d27c" />

---

## Getting Started

### 1. Install

```sh
npm install tw-variant
```

`tw-variant` works with Tailwind CSS v4+ and provides a small runtime helper plus an extractor that makes expanded classes visible to Tailwind.

## Configure

Add the generated class file as a Tailwind source in your main CSS file. The path is relative to that CSS file:

```css
@source "./.tw-variant-generated.txt";
```

Choose one extractor setup:

### Next.js

```ts
import { withTwVariant } from 'tw-variant/next';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {};
export default withTwVariant(nextConfig, { dirs: ['src', 'app'] });
```

The `dirs` option is optional; by default, the plugin watches the project. It extracts on startup and when matching files change.

### Vite

```ts
import { defineConfig } from 'vite';
import { twVariant } from 'tw-variant/vite';

export default defineConfig({
  plugins: [twVariant({ dirs: ['src', 'app'] })],
});
```

The `dirs` option is optional. The plugin extracts at build start and updates the generated file when matching files change. It works with Vite-based setups such as React, Vue, Svelte, Solid, Nuxt, SvelteKit, and Astro.

### Other setups

Run the extractor before a production build:

```sh
npx tw-variant-extract
```

For development, run it in watch mode in a separate terminal:

```sh
npx tw-variant-extract --watch
```

You can pass comma-separated directories with `--dirs=src,app`. Add `.tw-variant-generated.txt` to `.gitignore`; the extractor recreates it.

## Use

```ts
import { tv } from 'tw-variant';

const buttonStyles = tv({
  base: 'rounded px-4 py-2 font-medium',
  hover: 'bg-blue-600 shadow-lg',
  focus: 'ring-2 ring-offset-2',
  groupHover: 'opacity-90',
  dark: {
    hover: 'bg-gray-800',
  },
});
```

`tv()` returns a class string. `base` classes are unprefixed; other keys apply that Tailwind variant to each class. Nest objects to chain variants (`dark:hover:`). Use camelCase for hyphenated keys, such as `groupHover` or `focusVisible`. A class that already starts with the exact variant prefix is left unchanged.

Static configs can be reused locally or imported by name from relative files, and local object spreads are supported:

```ts
// button-styles.ts
export const buttonStyles = {
  base: 'rounded px-4 py-2',
  hover: 'bg-blue-600',
};

// Button.tsx
import { tv } from 'tw-variant';
import { buttonStyles } from './button-styles';

const classes = tv(buttonStyles);
```

For conditional classes, compose `tv()` with a utility such as `clsx`. For conflict resolution, use `tailwind-merge` separately; `tv()` does not remove conflicting utilities.

```tsx
className={clsx(
  tv({ base: 'rounded px-4 py-2', hover: 'bg-blue-600' }),
  isDisabled && 'cursor-not-allowed opacity-50',
  customClass,
)}
```

### TypeScript and editor support

`VariantMap` is exported for reusable typed configs:

```ts
import { tv, type VariantMap } from 'tw-variant';

export const cardStyles: VariantMap = {
  hover: 'shadow-xl -translate-y-1',
  dark: { hover: 'border-gray-700' },
};

export const cardClasses = tv(cardStyles);
```

For Tailwind CSS IntelliSense in `tv()` strings, add this to VS Code settings:

```json
{
  "tailwindCSS.experimental.classRegex": [
    ["tv\\(([^)]*)\\)", "\"([^\"]*)\"|'([^']*)'|`([^`]*)`"]
  ]
}
```

## Troubleshoot

**Classes are missing from the output.** Confirm the `@source` path is relative to your CSS file and that the extractor is running from the project root. The extractor reads static strings in `tv()` configs, including nested objects, local spreads, and named configs imported from relative files. It does not resolve package imports or evaluate dynamic expressions; unsupported values are skipped with a warning.

```ts
// Supported: complete class names are present as strings
tv({ hover: 'bg-blue-500', dark: { hover: 'bg-gray-900' } });

// Not extractable: runtime values and partial class names
tv({ hover: isActive ? 'bg-blue-500' : 'bg-red-500' });
`bg-${color}-500`;
```

For conditional choices, keep each complete class string in source and compose it with `clsx`:

```ts
clsx(isActive ? 'bg-blue-500' : 'bg-red-500');
```

**The generated file is absent or stale.** Next.js and Vite integrations create/update it automatically. In other setups, run `npx tw-variant-extract` before building and use `--watch` during development.

**Autocomplete is missing.** Check the Tailwind CSS IntelliSense `classRegex` setting above and reload VS Code.

## Scope

## What This Library Doesn't Do
- Handle conditional classes (use `clsx` for that)
- Resolve class conflicts (use `tailwind-merge` if needed)
- Validate class names (Tailwind doesn't either)
- Replace `cn()` — it's additive only
