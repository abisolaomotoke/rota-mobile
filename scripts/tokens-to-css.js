#!/usr/bin/env node

/**
 * Converts design-tokens.tokens.json (Figma Design Tokens export) into CSS custom properties.
 *
 * Color system notes:
 * - Tier 1 (Primitives): `primitive colors` key colors and tonal palettes (0-100), normalized
 *   from 8-digit hex (#rrggbbaa) to #rrggbb when opaque.
 * - Tier 2 (Semantic M3 roles): `color roles` grouped Material 3 roles reference primitives via
 *   `{...}` aliases and are emitted as `var(--color-primitive-...)` references by default.
 * - Variant & Brand themes: `color roles` also contains a secondary blue palette (`*2`) and
 *   partial flat copies of the Rota palette (`* rota`, plus an unprefixed `error container`
 *   matching `color roles rota.error container`). The complete Rota palette lives in
 *   `color roles rota`, which is emitted both as `--color-rota-*` variables in `:root` and as a
 *   `[data-theme="rota"]` semantic override block.
 *
 * Usage:
 *   node scripts/tokens-to-css.js [--input <path>] [--output <path>] [--inline] [--stdout]
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_INPUT = path.resolve(process.cwd(), 'design-tokens.tokens.json');
const DEFAULT_OUTPUT = path.resolve(process.cwd(), 'src/tokens.css');

const ROTA_ROLE_ALIASES = {
  'primary color': 'primary',
  'seconday color': 'secondary',
  'on sec': 'on-secondary',
  'sec container': 'secondary-container',
  'on sec container': 'on-secondary-container',
};

const ROTA_DUPLICATE_FLAT_ROLES = new Map([
  ['primary color rota', 'primary'],
  ['primary container color rota', 'primary-container'],
  ['on primary container rota', 'on-primary-container'],
  ['secondary color rota', 'secondary'],
  ['secondary container rota', 'secondary-container'],
  ['on sec container rota', 'on-secondary-container'],
  ['tertiary color rota', 'tertiary'],
  ['tertiary container rota', 'tertiary-container'],
  ['on tertiary container rota', 'on-tertiary-container'],
  ['on surface rota', 'on-surface'],
  ['surface variant rota', 'surface-variant'],
  ['on surface variant rota', 'on-surface-variant'],
  ['inverse surface rota', 'inverse-surface'],
  ['inverse on surface rota', 'inverse-on-surface'],
  ['surface tint rota', 'surface-tint'],
  ['error rota', 'error'],
  ['error container', 'error-container'],
  ['on error container rota', 'on-error-container'],
]);

const V2_ROLE_NAMES = {
  color: 'base',
  'primary color2': 'primary',
  'primary container 2': 'primary-container',
  'on primary container 2': 'on-primary-container',
  'secondary color2': 'secondary',
  'secondary container 2': 'secondary-container',
  'on secondary container 2': 'on-secondary-container',
  'tertiary color2': 'tertiary',
  'tertiary container 2': 'tertiary-container',
  'on tertiary container 2': 'on-tertiary-container',
};

/**
 * Read the required value for a CLI flag or throw a clear error.
 * @param {string[]} argv
 * @param {number} index
 * @param {string} flag
 * @returns {string}
 */
function requireArgValue(argv, index, flag) {
  const val = argv[index + 1];
  if (!val || val.startsWith('-')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return val;
}

/**
 * Parse CLI flags.
 * @param {string[]} argv
 */
function parseArgs(argv) {
  const options = {
    input: DEFAULT_INPUT,
    output: DEFAULT_OUTPUT,
    inline: false,
    stdout: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--input' || arg === '-i') {
      options.input = path.resolve(process.cwd(), requireArgValue(argv, i, arg));
      i++;
    } else if (arg === '--output' || arg === '-o') {
      options.output = path.resolve(process.cwd(), requireArgValue(argv, i, arg));
      i++;
    } else if (arg === '--inline') {
      options.inline = true;
    } else if (arg === '--stdout') {
      options.stdout = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Usage: node scripts/tokens-to-css.js [options]',
          '',
          'Options:',
          '  -i, --input <path>   Input JSON token file (default: design-tokens.tokens.json)',
          '  -o, --output <path>  Output CSS file (default: src/tokens.css)',
          '  --inline             Resolve token aliases to literal values instead of var(...)',
          '  --stdout             Print generated CSS to stdout instead of writing a file',
          '  -h, --help           Show this help message',
        ].join('\n')
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

/**
 * Convert arbitrary token names (including camelCase, extra spaces, or trailing digits like `medium2`)
 * into clean kebab-case.
 * @param {string} raw
 * @returns {string}
 */
function toKebabCase(raw) {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])(\d+)/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

/**
 * Normalize 8-digit hex colors (#rrggbbaa) to #rrggbb when fully opaque, preserving lowercase hex.
 * @param {string} color
 * @returns {string}
 */
function formatColor(color) {
  if (typeof color !== 'string') {
    throw new Error(`Expected color string, got ${typeof color}`);
  }
  const trimmed = color.trim().toLowerCase();
  if (/^#[0-9a-f]{8}$/.test(trimmed) && trimmed.endsWith('ff')) {
    return trimmed.slice(0, 7);
  }
  return trimmed;
}

/**
 * Format a numeric pixel dimension for CSS (`0` stays unitless `0`).
 * @param {number} value
 * @returns {string}
 */
function formatDimension(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Expected numeric dimension, got ${value}`);
  }
  return value === 0 ? '0' : `${value}px`;
}

/**
 * Format a Figma custom-shadow value as a CSS box-shadow string.
 * @param {{ shadowType: string, radius: number, color: string, offsetX: number, offsetY: number, spread: number }} shadow
 * @returns {string}
 */
function formatShadow(shadow) {
  const parts = [
    formatDimension(shadow.offsetX),
    formatDimension(shadow.offsetY),
    formatDimension(shadow.radius),
    formatDimension(shadow.spread),
    formatColor(shadow.color),
  ];
  if (shadow.shadowType === 'innerShadow') {
    parts.unshift('inset');
  }
  return parts.join(' ');
}

/**
 * Check whether an object node is a leaf design token.
 * @param {unknown} node
 * @returns {boolean}
 */
function isTokenNode(node) {
  return Boolean(node && typeof node === 'object' && 'type' in node && 'value' in node);
}

/**
 * Convert an arbitrary token value to CSS, resolving `{...}` references if present.
 * @param {{ type: string, value: unknown }} token
 * @param {Map<string, { cssVar: string, rawCssValue: string }>} primitiveIndex
 * @param {boolean} inline
 * @returns {string}
 */
function formatTokenValue(token, primitiveIndex, inline) {
  if (typeof token.value === 'string') {
    const aliasMatch = token.value.match(/^\{(.+)\}$/);
    if (aliasMatch) {
      const refPath = aliasMatch[1];
      const target = primitiveIndex.get(refPath);
      if (!target) {
        throw new Error(`Unresolved token alias: ${token.value}`);
      }
      return inline ? target.rawCssValue : `var(${target.cssVar})`;
    }
  }

  switch (token.type) {
    case 'color':
      return formatColor(token.value);
    case 'dimension':
      return formatDimension(token.value);
    case 'number':
      return String(token.value);
    case 'string':
      return /\s/.test(token.value) ? `'${token.value}'` : String(token.value);
    case 'custom-shadow':
      return formatShadow(token.value);
    default:
      throw new Error(`Unsupported token type: ${token.type}`);
  }
}

/**
 * Format CSS declarations with duplicate-variable detection.
 * @param {Array<[string, string]>} entries
 * @param {Set<string>} seenVars
 * @returns {string[]}
 */
function emitEntries(entries, seenVars) {
  return entries.map(([name, value]) => {
    if (seenVars.has(name)) {
      throw new Error(`Duplicate CSS variable name generated: ${name}`);
    }
    seenVars.add(name);
    return `  ${name}: ${value};`;
  });
}

/**
 * Process `primitive colors` into sorted CSS variable entries and populate the alias index.
 * @param {Record<string, any>} primitiveColors
 * @returns {{ keyColors: Array<[string, string]>, palettes: Array<{ title: string, entries: Array<[string, string]> }>, index: Map<string, { cssVar: string, rawCssValue: string }> }}
 */
function processPrimitiveColors(primitiveColors) {
  const index = new Map();
  const keyColors = [];
  const palettes = [];

  for (const [groupName, groupTokens] of Object.entries(primitiveColors || {})) {
    const normalizedGroup = groupName.trim().replace(/\s+/g, ' ');

    if (normalizedGroup === 'key colors group') {
      for (const [tokenName, token] of Object.entries(groupTokens)) {
        const shortName = toKebabCase(tokenName.replace(/\bkey color\b|\bcolor\b/gi, ''));
        const cssVar = `--color-primitive-key-${shortName}`;
        const rawCssValue = formatColor(token.value);
        index.set(`primitive colors.${groupName}.${tokenName}`, { cssVar, rawCssValue });
        keyColors.push([cssVar, rawCssValue]);
      }
      continue;
    }

    const family = toKebabCase(normalizedGroup.replace(/\bcolor pal+et+e\b/i, ''));
    const items = Object.entries(groupTokens).map(([tokenName, token]) => {
      const normalizedToken = tokenName.trim().replace(/\s+/g, ' ');
      const toneMatch = normalizedToken.match(/(\d+)$/);
      const tone = toneMatch ? Number(toneMatch[1]) : Number.MAX_SAFE_INTEGER;
      const cssVar = `--color-primitive-${family}-${toneMatch ? toneMatch[1] : toKebabCase(normalizedToken)}`;
      const rawCssValue = formatColor(token.value);
      index.set(`primitive colors.${groupName}.${tokenName}`, { cssVar, rawCssValue });
      return { tone, cssVar, rawCssValue };
    });

    items.sort((a, b) => a.tone - b.tone);
    palettes.push({
      title: `${family} tonal palette`,
      entries: items.map(({ cssVar, rawCssValue }) => [cssVar, rawCssValue]),
    });
  }

  return { keyColors, palettes, index };
}

/**
 * Normalize a token key from `color roles rota` into a standard M3 role name.
 * @param {string} rawKey
 * @returns {string}
 */
function normalizeRotaRoleName(rawKey) {
  const collapsed = rawKey.trim().replace(/\s+/g, ' ').toLowerCase();
  return ROTA_ROLE_ALIASES[collapsed] || toKebabCase(collapsed);
}

/**
 * Process `color roles` and `color roles rota`.
 * @param {Record<string, any>} colorRoles
 * @param {Record<string, any>} colorRolesRota
 * @param {Map<string, { cssVar: string, rawCssValue: string }>} primitiveIndex
 * @param {boolean} inline
 */
function processColorRoles(colorRoles, colorRolesRota, primitiveIndex, inline) {
  const semanticRoles = [];
  const v2Roles = [];
  const rotaRoles = [];
  const rotaValueByRole = new Map();

  for (const [key, token] of Object.entries(colorRolesRota || {})) {
    if (!isTokenNode(token)) continue;
    const role = normalizeRotaRoleName(key);
    const value = formatColor(token.value);
    rotaValueByRole.set(role, value);
    rotaRoles.push([`--color-rota-${role}`, value]);
  }

  for (const [key, entry] of Object.entries(colorRoles || {})) {
    if (isTokenNode(entry)) {
      const collapsed = key.trim().replace(/\s+/g, ' ').toLowerCase();
      if (collapsed in V2_ROLE_NAMES) {
        v2Roles.push([`--color-v2-${V2_ROLE_NAMES[collapsed]}`, formatColor(entry.value)]);
        continue;
      }

      const mappedRotaRole = ROTA_DUPLICATE_FLAT_ROLES.get(collapsed);
      if (mappedRotaRole) {
        const flatValue = formatColor(entry.value);
        const canonicalValue = rotaValueByRole.get(mappedRotaRole);
        if (!canonicalValue) {
          rotaValueByRole.set(mappedRotaRole, flatValue);
          rotaRoles.push([`--color-rota-${mappedRotaRole}`, flatValue]);
        } else if (canonicalValue !== flatValue) {
          throw new Error(
            `Conflicting Rota color value for "${key}": ${flatValue} vs ${canonicalValue}`
          );
        }
        continue;
      }

      v2Roles.push([`--color-alt-${toKebabCase(collapsed)}`, formatColor(entry.value)]);
      continue;
    }

    for (const [roleName, roleToken] of Object.entries(entry)) {
      if (!isTokenNode(roleToken)) continue;
      semanticRoles.push([
        `--color-${toKebabCase(roleName)}`,
        formatTokenValue(roleToken, primitiveIndex, inline),
      ]);
    }
  }

  const rotaThemeOverrides = rotaRoles.map(([rotaVar, rawValue]) => {
    const baseVar = rotaVar.replace(/^--color-rota-/, '--color-');
    return [baseVar, inline ? rawValue : `var(${rotaVar})`];
  });

  return { semanticRoles, v2Roles, rotaRoles, rotaThemeOverrides };
}

/**
 * Process `spacing` tokens.
 * @param {Record<string, any>} spacing
 * @returns {Array<[string, string]>}
 */
function processSpacing(spacing) {
  return Object.entries(spacing || {}).map(([name, token]) => {
    const normalized = name.trim().replace(/\s+/g, ' ').toLowerCase();
    let short = normalized.replace(/\b(spacing|sacing)\b/g, '').trim();
    if (short === 'no') short = 'none';
    return [`--spacing-${toKebabCase(short)}`, formatDimension(token.value)];
  });
}

/**
 * Process `effect` tokens.
 * @param {Record<string, any>} effects
 * @returns {Array<[string, string]>}
 */
function processEffects(effects) {
  return Object.entries(effects || {}).map(([name, token]) => {
    const short = name.trim().replace(/\bshadow\b/gi, '').trim();
    return [`--shadow-${toKebabCase(short)}`, formatShadow(token.value)];
  });
}

/**
 * Process `typography` tokens.
 * @param {Record<string, any>} typography
 * @param {Map<string, { cssVar: string, rawCssValue: string }>} primitiveIndex
 * @param {boolean} inline
 * @returns {Array<[string, string]>}
 */
function processTypography(typography, primitiveIndex, inline) {
  const entries = [];
  for (const [styleName, props] of Object.entries(typography || {})) {
    const styleSlug = toKebabCase(styleName);
    for (const [propName, token] of Object.entries(props)) {
      if (!isTokenNode(token)) continue;
      entries.push([
        `--typography-${styleSlug}-${toKebabCase(propName)}`,
        formatTokenValue(token, primitiveIndex, inline),
      ]);
    }
  }
  return entries;
}

/**
 * Generate the full CSS stylesheet from the parsed token JSON.
 * @param {Record<string, any>} tokens
 * @param {{ inline?: boolean }} [opts]
 * @returns {string}
 */
function generateCss(tokens, opts = {}) {
  const inline = Boolean(opts.inline);
  const rootSeen = new Set();
  const rotaSeen = new Set();

  const primitives = processPrimitiveColors(tokens['primitive colors']);
  const roles = processColorRoles(
    tokens['color roles'],
    tokens['color roles rota'],
    primitives.index,
    inline
  );
  const spacingEntries = processSpacing(tokens.spacing);
  const shadowEntries = processEffects(tokens.effect);
  const typographyEntries = processTypography(tokens.typography, primitives.index, inline);

  const lines = [
    '/**',
    ' * Auto-generated from design-tokens.tokens.json by scripts/tokens-to-css.js.',
    ' * Do not edit manually; re-run the generator script after token updates.',
    ' */',
    '',
    ':root {',
    '  /* Color System — Primitive Key Colors */',
    ...emitEntries(primitives.keyColors, rootSeen),
  ];

  for (const palette of primitives.palettes) {
    lines.push('', `  /* Color System — Primitive ${palette.title} */`);
    lines.push(...emitEntries(palette.entries, rootSeen));
  }

  lines.push(
    '',
    '  /* Color System — Semantic Color Roles (Material Design 3 Default) */',
    ...emitEntries(roles.semanticRoles, rootSeen),
    '',
    '  /* Color System — Rota Brand Color Roles */',
    ...emitEntries(roles.rotaRoles, rootSeen),
    '',
    '  /* Color System — Variant 2 Accent Roles */',
    ...emitEntries(roles.v2Roles, rootSeen),
    '',
    '  /* Spacing */',
    ...emitEntries(spacingEntries, rootSeen),
    '',
    '  /* Shadows & Effects */',
    ...emitEntries(shadowEntries, rootSeen),
    '',
    '  /* Typography */',
    ...emitEntries(typographyEntries, rootSeen),
    '}',
    '',
    '/* Rota Brand Theme Override */',
    '[data-theme="rota"] {',
    ...emitEntries(roles.rotaThemeOverrides, rotaSeen),
    '}',
    ''
  );

  return lines.join('\n');
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const raw = fs.readFileSync(options.input, 'utf8');
  const tokens = JSON.parse(raw);
  const css = generateCss(tokens, { inline: options.inline });

  if (options.stdout) {
    process.stdout.write(css);
    return;
  }

  fs.mkdirSync(path.dirname(options.output), { recursive: true });
  fs.writeFileSync(options.output, css, 'utf8');
  console.log(`Generated CSS variables at ${path.relative(process.cwd(), options.output)}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  formatColor,
  formatDimension,
  formatShadow,
  generateCss,
  toKebabCase,
};
