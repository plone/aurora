/*
 * The skin tuner, a demo tool for the skins of the site's theme: Agave's, or
 * those of a theme on top of Agave. Only demo sites load it, through this
 * add-on; production sites don't.
 *
 * A floating panel to try each skin's main tokens: the base colours
 * (background, foreground, brand, and atmosphere where the skin has one) in
 * light and dark mode, and the fonts, base font size, line height, corner
 * radius and spacing unit. It lists the skins that the theme declares in
 * `config.settings.skins`, and starts each from the values the page has: it
 * reads them from the theme's CSS, so it shows, and keeps, the theme's own
 * values. It also switches the skin and the colour mode on <html>, and
 * follows them when something else switches them, such as a theme's own skin
 * picker. It overrides only the tokens you change, through an unlayered
 * <style> tag, so the theme's CSS stays the source of truth. The panel
 * starts closed. The fonts of its list are bundled in this add-on, in
 * `fonts/`, and declared in `styles/publicui.css`: none loads from a
 * third-party CDN.
 */
import config from '@plone/registry';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Skin = string;
type SkinOption = { name: Skin; title: string };
type Mode = 'light' | 'dark';
type Key = 'background' | 'foreground' | 'brand' | 'atmosphere';
type Pair = [light: string, dark: string];
type Palette = Partial<Record<Key, Pair>>;
type Overrides = Record<
  Skin,
  Partial<Record<Key, Partial<Record<Mode, string>>>>
>;
type TokenKey =
  'fontBody' | 'fontHeading' | 'fontSize' | 'lineHeight' | 'radius' | 'space';
type Tokens = Record<Skin, Partial<Record<TokenKey, string>>>;
// A skin's own values, read from the page
type SkinValues = { palette: Palette; tokens: Record<TokenKey, string> };

const KEYS: Key[] = ['background', 'foreground', 'brand', 'atmosphere'];
const MODES: Mode[] = ['light', 'dark'];

// Agave's skins, for a site whose theme declares none
const FALLBACK_SKINS: SkinOption[] = [
  { name: 'default', title: 'Default' },
  { name: 'nieve', title: 'Nieve' },
];

// The values to start from when the page has none of a token: Agave's
// default skin. The panel reads the real values from the page.
const FALLBACK_PALETTE: Record<Exclude<Key, 'atmosphere'>, Pair> = {
  background: ['#ffffff', '#0b1314'],
  foreground: ['#0f1a1c', '#e8f0ef'],
  brand: ['#1f6763', '#8fd0c6'],
};
const FALLBACK_TOKENS: Record<TokenKey, string> = {
  fontBody: 'Funnel',
  fontHeading: 'body',
  fontSize: '17.5',
  lineHeight: '1.6',
  radius: '14',
  space: '16',
};

// Agave's default skin builds its background from an atmosphere colour,
// which no token holds: this mirrors the colour of @plone/agave's
// styles/tokens.css
const ATMOSPHERE_DEFAULT: Pair = ['#99d0db', '#134a55'];

// Every family but the system ones is bundled in `fonts/`, declared in
// `styles/publicui.css`, so it shows even when not installed
const FONTS: { name: string; stack: string }[] = [
  { name: 'Funnel', stack: "'Funnel', system-ui, sans-serif" },
  {
    name: 'Figtree',
    stack: "'Figtree', 'Funnel', system-ui, sans-serif",
  },
  {
    name: 'Geist',
    stack: "'Geist', 'Funnel', system-ui, sans-serif",
  },
  {
    name: 'Inter',
    stack: "'Inter', 'Funnel', system-ui, sans-serif",
  },
  {
    name: 'Source Sans 3',
    stack: "'Source Sans 3', 'Funnel', system-ui, sans-serif",
  },
  {
    name: 'Playfair Display',
    stack: "'Playfair Display', Georgia, 'Times New Roman', serif",
  },
  {
    name: 'Source Serif 4',
    stack: "'Source Serif 4', Georgia, serif",
  },
  {
    name: 'Fraunces',
    stack: "'Fraunces', Georgia, serif",
  },
  {
    name: 'System UI',
    stack: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
  { name: 'Georgia', stack: "Georgia, 'Times New Roman', serif" },
];

const fontStack = (name: string) =>
  FONTS.find((f) => f.name === name)?.stack ??
  `'${name}', 'Funnel', sans-serif`;

// Range sliders; space is written as rem (16px = 1rem)
const RANGES: Record<
  'fontSize' | 'lineHeight' | 'radius' | 'space',
  { label: string; min: number; max: number; step: number; unit: string }
> = {
  fontSize: { label: 'Font size', min: 14, max: 22, step: 0.5, unit: 'px' },
  lineHeight: { label: 'Line height', min: 1.2, max: 2, step: 0.05, unit: '' },
  radius: { label: 'Radius', min: 0, max: 32, step: 1, unit: 'px' },
  space: { label: 'Spacing', min: 12, max: 24, step: 1, unit: 'px' },
};

const round = (n: number) => Math.round(n * 1000) / 1000;

// The block gaps grow with the font size, not with --space (content.css,
// "Spacing and layout values"); the spacing slider scales them by the same
// factor as --space
const HEADING_SIZES = ['3xl', '2xl', 'xl', 'lg', 'md'];
const blockSpacing = (f: number) =>
  [
    `--block-spacing: calc(var(--font-size) * ${round(1.3 * f)});`,
    ...HEADING_SIZES.map(
      (size, i) =>
        `--block-h${i + 1}-spacing-before: calc(var(--font-size-${size}) * ${round(1.5 * f)});`,
    ),
    `--block-h6-spacing-before: calc(var(--font-size) * ${round(1.5 * f)});`,
  ].join('\n');

// The four line heights of content.css, scaled together from the body's 1.6
const lineHeights = (v: number) => {
  const r = v / 1.6;
  return [
    `--line-height: ${round(v)};`,
    `--line-height-prose: ${round(1.7 * r)};`,
    `--line-height-snug: ${round(1.35 * r)};`,
    `--line-height-tight: ${round(1.1 * r)};`,
  ].join('\n');
};

const TOKEN_CSS: Record<TokenKey, (v: string) => string> = {
  fontBody: (v) => `--font-body: ${fontStack(v)};`,
  fontHeading: (v) =>
    `--font-heading: ${v === 'body' ? 'var(--font-body)' : fontStack(v)};`,
  fontSize: (v) => `--font-size: ${v}px;`,
  lineHeight: (v) => lineHeights(Number(v)),
  radius: (v) => `--radius: ${v}px;`,
  space: (v) => {
    const f = Number(v) / 16;
    return f === 1
      ? '--space: 1rem;'
      : `--space: ${round(f)}rem;\n${blockSpacing(f)}`;
  },
};

const STORAGE_KEY = 'agave-skin-tuner';

const rgba = (hex: string, pct: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${pct}%)`;
};
const ld = (light: string, dark: string) => `light-dark(${light}, ${dark})`;
const ldA = ([l, d]: Pair, lp: number, dp: number) =>
  ld(rgba(l, lp), rgba(d, dp));

// The tokens Agave's default skin builds from its atmosphere colour (kept in
// sync with @plone/agave's styles/tokens.css by hand)
const atmosphereCss = (a: Pair) => `
    --background-image:
      radial-gradient(130% 1300px at 25% -560px, ${ld(a[0], a[1])} 0%,
        ${ldA(a, 62, 52)} 40%, ${ldA(a, 36, 30)} 55%, ${ldA(a, 14, 12)} 70%,
        transparent 86%),
      radial-gradient(100% 680px at 50% calc(100% + 120px), ${ldA(a, 68, 68)} 0%,
        ${ldA(a, 34, 30)} 45%, transparent 80%);
    --callout-background: color-mix(in oklab, ${ld(a[0], a[1])} 24%, var(--background));
    --quote-image: radial-gradient(200% 180% at -25% -35%, ${ldA(a, 34, 34)} 0%,
      ${ldA(a, 21, 18)} 48%, transparent 86%);`;

// The skins the theme declares, or Agave's when it declares none
function readSkins(): SkinOption[] {
  const skins = config.settings?.skins?.filter(
    (s) => typeof s?.name === 'string' && /^[\w-]+$/.test(s.name),
  );
  return skins?.length
    ? skins.map((s) => ({ name: s.name, title: s.title || s.name }))
    : FALLBACK_SKINS;
}

// The first skin applies without `data-skin`; the others with their name
const selectorFor = (skin: Skin, skins: SkinOption[]) =>
  skin === skins[0].name
    ? `html:root:is(:not([data-skin]), [data-skin='${skin}']) :is(.app-slot, .content-area)`
    : `html:root[data-skin='${skin}'] :is(.app-slot, .content-area)`;

// The skin <html> shows: the first one without `data-skin`
const skinOf = (html: HTMLElement, skins: SkinOption[]) =>
  skins.find((s) => s.name === html.dataset.skin)?.name ?? skins[0].name;

const modeOf = (html: HTMLElement): Mode =>
  html.dataset.mode === 'dark' || html.classList.contains('dark')
    ? 'dark'
    : 'light';

// Any CSS colour the browser resolved, as #rrggbb for the colour inputs
let canvasContext: CanvasRenderingContext2D | null | undefined;
function toHex(colour: string) {
  if (/^#[0-9a-f]{6}$/i.test(colour)) return colour.toLowerCase();
  canvasContext ??= document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true });
  if (!canvasContext || !colour) return undefined;
  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = '#000000';
  canvasContext.fillStyle = colour;
  canvasContext.fillRect(0, 0, 1, 1);
  const [r, g, b] = canvasContext.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

// The first family of a font stack, without quotes
const firstFamily = (stack: string) =>
  stack
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '');

const fixed = (n: number) => String(round(n));

// The values of the skin on the page now, as the theme's CSS sets them: the
// tuner's own <style> is switched off while the browser resolves them
function readValues(): SkinValues | undefined {
  const slot = document.querySelector<HTMLElement>('.app-slot, .content-area');
  if (!slot) return undefined;
  const own = document.getElementById(STORAGE_KEY) as HTMLStyleElement | null;
  if (own?.sheet) own.sheet.disabled = true;
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;' +
    'font-size:var(--font-size);border-top-left-radius:var(--radius);' +
    'padding-top:var(--space)';
  slot.appendChild(probe);
  try {
    const styles = getComputedStyle(probe);
    const custom = (name: string) => styles.getPropertyValue(name).trim();
    const colour = (name: string, mode: Mode) => {
      probe.style.colorScheme = mode;
      probe.style.color = `var(${name})`;
      return toHex(getComputedStyle(probe).color);
    };
    const palette: Palette = {};
    for (const key of KEYS) {
      if (key === 'atmosphere') continue;
      const light = colour(`--${key}`, 'light');
      const dark = colour(`--${key}`, 'dark');
      if (light && dark) palette[key] = [light, dark];
    }
    // Agave's default skin's page atmosphere, which the panel can change:
    // where the skin keeps it, the background is built from its colour
    if (custom('--background-image').includes(ATMOSPHERE_DEFAULT[0])) {
      palette.atmosphere = ATMOSPHERE_DEFAULT;
    }
    const body = custom('--font-body');
    const heading = custom('--font-heading');
    const px = (value: string) => parseFloat(value);
    const tokens = { ...FALLBACK_TOKENS };
    if (body) tokens.fontBody = firstFamily(body);
    if (heading) {
      tokens.fontHeading = heading === body ? 'body' : firstFamily(heading);
    }
    const size = px(styles.fontSize);
    if (custom('--font-size') && size) tokens.fontSize = fixed(size);
    const lineHeight = parseFloat(custom('--line-height'));
    if (lineHeight) tokens.lineHeight = fixed(lineHeight);
    const radius = px(styles.borderTopLeftRadius);
    if (custom('--radius') && !Number.isNaN(radius)) {
      tokens.radius = fixed(radius);
    }
    const space = px(styles.paddingTop);
    if (custom('--space') && space) tokens.space = fixed(space);
    return { palette, tokens };
  } finally {
    probe.remove();
    if (own?.sheet) own.sheet.disabled = false;
  }
}

const FALLBACK_VALUES: SkinValues = {
  palette: FALLBACK_PALETTE,
  tokens: FALLBACK_TOKENS,
};

// The colours a skin uses: Atmosphere only where the skin has one
const keysFor = (values: SkinValues) => KEYS.filter((k) => values.palette[k]);

const value = (
  o: Overrides,
  values: SkinValues,
  skin: Skin,
  key: Key,
  mode: Mode,
) =>
  o[skin]?.[key]?.[mode] ??
  values.palette[key]?.[mode === 'light' ? 0 : 1] ??
  '#000000';

const pair = (o: Overrides, values: SkinValues, skin: Skin, key: Key): Pair => [
  value(o, values, skin, key, 'light'),
  value(o, values, skin, key, 'dark'),
];

const token = (t: Tokens, values: SkinValues, skin: Skin, key: TokenKey) =>
  t[skin]?.[key] ?? values.tokens[key];

// The CSS of the changed tokens. A changed colour holds both of its modes,
// so it needs no other value; an older saved change that holds one mode
// takes the other from what the panel read, or from Agave's.
function buildCss(
  o: Overrides,
  t: Tokens,
  skins: SkinOption[],
  read: Record<Skin, SkinValues>,
) {
  return skins
    .map(({ name: skin }) => {
      const values = read[skin] ?? FALLBACK_VALUES;
      const colours = KEYS.filter((k) => o[skin]?.[k]).map((k) => {
        const p = pair(o, values, skin, k);
        return k === 'atmosphere'
          ? atmosphereCss(p)
          : `--${k}: ${ld(p[0], p[1])};`;
      });
      const others = (Object.keys(t[skin] ?? {}) as TokenKey[]).map((k) =>
        TOKEN_CSS[k](token(t, values, skin, k)),
      );
      const decls = [...colours, ...others];
      return decls.length
        ? `${selectorFor(skin, skins)} {${decls.join('\n')}}`
        : '';
    })
    .join('\n');
}

function load(): {
  overrides?: Overrides;
  tokens?: Tokens;
  skin?: Skin;
  mode?: Mode;
} | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function headElement<T extends HTMLElement>(id: string, tag: string) {
  let el = document.getElementById(id) as T | null;
  if (!el) {
    el = document.createElement(tag) as T;
    el.id = id;
    document.head.appendChild(el);
  }
  return el;
}

const SkinTuner = () => {
  const [skins] = useState(readSkins);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [skin, setSkin] = useState<Skin>(skins[0].name);
  const [mode, setMode] = useState<Mode>('light');
  const [overrides, setOverrides] = useState<Overrides>({});
  const [tokens, setTokens] = useState<Tokens>({});
  // Each skin's own values, read from the page the first time it shows
  const [read, setRead] = useState<Record<Skin, SkinValues>>({});
  const [copied, setCopied] = useState(false);

  // Start from what <html> says, then from what was saved
  useEffect(() => {
    const html = document.documentElement;
    const saved = load();
    const listed = (s?: Skin) => skins.some((o) => o.name === s);
    setSkin(
      html.dataset.skin && listed(html.dataset.skin)
        ? html.dataset.skin
        : listed(saved?.skin)
          ? saved!.skin!
          : skinOf(html, skins),
    );
    setMode(saved?.mode ?? modeOf(html));
    if (saved?.overrides) setOverrides(saved.overrides);
    if (saved?.tokens) setTokens(saved.tokens);
    setMounted(true);
  }, [skins]);

  // Follow the skin and the mode when something else switches them, such as
  // a theme's own skin picker
  useEffect(() => {
    if (!mounted) return;
    const html = document.documentElement;
    const observer = new MutationObserver(() => {
      setSkin(skinOf(html, skins));
      setMode(modeOf(html));
    });
    observer.observe(html, {
      attributes: true,
      attributeFilter: ['data-skin', 'data-mode', 'class'],
    });
    return () => observer.disconnect();
  }, [mounted, skins]);

  useEffect(() => {
    if (!mounted) return;
    const html = document.documentElement;
    if (skin === skins[0].name) delete html.dataset.skin;
    else if (html.dataset.skin !== skin) html.dataset.skin = skin;
    if (mode === 'dark') {
      if (html.dataset.mode !== 'dark') html.dataset.mode = 'dark';
    } else delete html.dataset.mode;

    const values = read[skin] ?? readValues();
    if (values && !read[skin]) {
      setRead((r) => ({ ...r, [skin]: values }));
      return;
    }

    headElement<HTMLStyleElement>(STORAGE_KEY, 'style').textContent = buildCss(
      overrides,
      tokens,
      skins,
      read,
    );

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ overrides, tokens, skin, mode }),
      );
    } catch {
      // storage unavailable: the tool still works for this page view
    }
  }, [mounted, skins, skin, mode, overrides, tokens, read]);

  if (!mounted) return null;

  const values = read[skin] ?? FALLBACK_VALUES;
  const title = skins.find((s) => s.name === skin)?.title ?? skin;

  // A changed colour keeps the value of the other mode, so its CSS holds the
  // theme's value there, not a guess
  const set = (key: Key, hex: string) =>
    setOverrides((o) => {
      const [light, dark] = pair(o, values, skin, key);
      return {
        ...o,
        [skin]: { ...o[skin], [key]: { light, dark, [mode]: hex } },
      };
    });

  const setToken = (key: TokenKey, v: string) =>
    setTokens((t) => {
      const next = { ...t[skin] };
      if (v === values.tokens[key]) delete next[key];
      else next[key] = v;
      return { ...t, [skin]: next };
    });

  const resetSkin = () => {
    setOverrides((o) => ({ ...o, [skin]: {} }));
    setTokens((t) => ({ ...t, [skin]: {} }));
  };

  const copy = async () => {
    const colours = keysFor(values).map((k) => {
      const [l, d] = pair(overrides, values, skin, k);
      return k === 'atmosphere'
        ? `/* atmosphere: light-dark(${l}, ${d}) */`
        : `--${k}: light-dark(${l}, ${d});`;
    });
    const others = (Object.keys(TOKEN_CSS) as TokenKey[]).map((k) =>
      TOKEN_CSS[k](token(tokens, values, skin, k)),
    );
    try {
      await navigator.clipboard.writeText(
        `/* ${title} */\n${[...colours, ...others].join('\n')}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // clipboard blocked: values stay visible in the panel
    }
  };

  const changedCount =
    keysFor(values).filter((k) => overrides[skin]?.[k]).length +
    Object.keys(tokens[skin] ?? {}).length;

  const fontSelect = (key: 'fontBody' | 'fontHeading', label: string) => {
    const current = token(tokens, values, skin, key);
    // The theme's own font, when the list doesn't have it
    const theme = values.tokens[key];
    const extra = [theme, current].filter(
      (name, i, all) =>
        name !== 'body' &&
        !FONTS.some((f) => f.name === name) &&
        all.indexOf(name) === i,
    );
    return (
      <label className="ast-row ast-token">
        <span className="ast-name">
          {label}
          {tokens[skin]?.[key] !== undefined && ' •'}
        </span>
        <select value={current} onChange={(e) => setToken(key, e.target.value)}>
          {key === 'fontHeading' && <option value="body">Same as body</option>}
          {extra.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          {FONTS.map((f) => (
            <option key={f.name} value={f.name}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return createPortal(
    <div className="agave-skin-tuner" data-open={open}>
      <style>{PANEL_CSS}</style>
      <div className="ast-head">
        <strong>Skin tuner</strong>
        <button type="button" onClick={() => setOpen((v) => !v)}>
          {open ? '–' : '+'}
        </button>
      </div>
      {open && (
        <>
          <Segmented
            options={skins.map((s) => ({ value: s.name, label: s.title }))}
            value={skin}
            onChange={setSkin}
          />
          <Segmented
            options={MODES.map((m) => ({ value: m, label: m }))}
            value={mode}
            onChange={(v) => setMode(v as Mode)}
          />
          {keysFor(values).map((key) => {
            const hex = value(overrides, values, skin, key, mode);
            const changed = overrides[skin]?.[key] !== undefined;
            return (
              <label key={key} className="ast-row">
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => set(key, e.target.value)}
                />
                <span className="ast-name">
                  {key}
                  {changed && ' •'}
                </span>
                <input
                  className="ast-hex"
                  defaultValue={hex}
                  key={hex}
                  spellCheck={false}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (/^#[0-9a-f]{6}$/i.test(v)) set(key, v.toLowerCase());
                    else e.target.value = hex;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
              </label>
            );
          })}
          <hr />
          {fontSelect('fontBody', 'Body font')}
          {fontSelect('fontHeading', 'Heading font')}
          {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((key) => {
            const r = RANGES[key];
            const v = token(tokens, values, skin, key);
            return (
              <label key={key} className="ast-row ast-range">
                <span className="ast-name">
                  {r.label}
                  {tokens[skin]?.[key] !== undefined && ' •'}
                </span>
                <input
                  type="range"
                  min={r.min}
                  max={r.max}
                  step={r.step}
                  value={v}
                  onChange={(e) => setToken(key, e.target.value)}
                />
                <span className="ast-value">
                  {v}
                  {r.unit}
                </span>
              </label>
            );
          })}
          <div className="ast-actions">
            <button type="button" onClick={copy}>
              {copied ? 'Copied' : 'Copy values'}
            </button>
            <button type="button" onClick={resetSkin} disabled={!changedCount}>
              Reset {title}
            </button>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
};

const Segmented = ({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) => (
  <div className="ast-seg" role="group">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
);

// Fixed neutral colours and sizes so the panel doesn't follow the skin it's
// tuning
const PANEL_CSS = `
.agave-skin-tuner {
  position: fixed; left: 66px; bottom: 16px; z-index: 2147483000;
  width: 252px; max-height: calc(100vh - 32px); overflow-y: auto;
  padding: 10px; display: grid; gap: 8px; box-sizing: border-box;
  background: rgb(24 24 27 / 92%); color: #f4f4f5;
  border: 1px solid rgb(255 255 255 / 12%); border-radius: 10px;
  box-shadow: 0 10px 30px rgb(0 0 0 / 35%);
  backdrop-filter: blur(10px);
  font: 12px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif;
  letter-spacing: normal; text-align: start;
  color-scheme: dark;
}
.agave-skin-tuner[data-open='false'] { width: auto; }
.agave-skin-tuner button, .agave-skin-tuner select {
  font: inherit; color: inherit; cursor: pointer;
  background: rgb(255 255 255 / 8%); border: 1px solid rgb(255 255 255 / 12%);
  border-radius: 6px; padding: 4px 8px;
}
.agave-skin-tuner select { padding: 3px 4px; min-width: 0; width: 100%; }
.agave-skin-tuner button:disabled { opacity: 0.4; cursor: default; }
.agave-skin-tuner hr { width: 100%; margin: 2px 0; border: 0; border-top: 1px solid rgb(255 255 255 / 12%); }
.agave-skin-tuner .ast-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.agave-skin-tuner .ast-head button { padding: 0 8px; line-height: 20px; }
.agave-skin-tuner .ast-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px;
  padding: 2px; background: rgb(255 255 255 / 6%); border-radius: 7px; }
.agave-skin-tuner .ast-seg button { border-color: transparent; background: transparent; text-transform: capitalize; }
.agave-skin-tuner .ast-seg button[aria-pressed='true'] { background: #f4f4f5; color: #18181b; }
.agave-skin-tuner .ast-row { display: grid; grid-template-columns: 28px 1fr 72px; align-items: center; gap: 8px; }
.agave-skin-tuner .ast-token { grid-template-columns: 1fr 128px; }
.agave-skin-tuner .ast-range { grid-template-columns: 76px 1fr 44px; }
.agave-skin-tuner input[type='color'] { width: 28px; height: 22px; padding: 0; border: 0; background: none; cursor: pointer; }
.agave-skin-tuner input[type='range'] { width: 100%; min-width: 0; margin: 0; accent-color: #f4f4f5; }
.agave-skin-tuner .ast-name { text-transform: capitalize; }
.agave-skin-tuner .ast-value { font: 11px ui-monospace, 'SF Mono', Menlo, monospace; text-align: end; }
.agave-skin-tuner .ast-hex { font: 11px ui-monospace, 'SF Mono', Menlo, monospace; color: inherit;
  width: 100%; box-sizing: border-box; padding: 3px 5px; border-radius: 5px;
  background: rgb(0 0 0 / 30%); border: 1px solid rgb(255 255 255 / 12%); }
.agave-skin-tuner .ast-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
`;

export default SkinTuner;
