// A plugin's accent colour (manifest ui.accent, #rrggbb) as the --xg-accent-* custom properties the
// design system draws navigation, buttons, links, focus and selection with (styles/design/_tokens).
// Shades are derived so that text stays readable whatever colour a plugin picks: white on the fill,
// the bright / soft shades on the dark dashboard background.

const BACKGROUND = [0x24, 0x2b, 0x2f]; // $xg-bg (graphite)
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

const parseHex = (hex) => {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!match) return null;
    const value = parseInt(match[1], 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

const mix = (rgb, target, amount) => rgb.map((c, i) => c + (target[i] - c) * amount);

const luminance = (rgb) => {
    const [r, g, b] = rgb.map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

/** Move `rgb` towards `target` in small steps until it reaches `ratio` against `against`. */
function until(rgb, target, against, ratio) {
    let colour = rgb;
    for (let step = 0; step < 20 && contrast(colour, against) < ratio; step += 1) colour = mix(colour, target, 0.08);
    return colour;
}

/** CSS custom properties for a scope coloured `hex`; {} for no / an invalid colour (stays green). */
export function accentStyle(hex) {
    const base = parseHex(hex);
    if (!base) return {};
    const fill = until(base, BLACK, WHITE, 4.5); // white text on it (primary buttons, active nav)
    const bright = until(base, WHITE, BACKGROUND, 4.5); // icons, lines, links on the dark background
    const soft = until(bright, WHITE, BACKGROUND, 7); // body-size text
    return {
        '--xg-accent': toHex(fill),
        '--xg-accent-hover': toHex(mix(fill, WHITE, 0.1)),
        '--xg-accent-bright': toHex(bright),
        '--xg-accent-soft': toHex(soft),
        '--xg-accent-rgb': bright.map(Math.round).join(', '),
    };
}
