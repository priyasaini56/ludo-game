import { useCSSVariable } from 'uniwind';

/** A color token defined in src/theme/theme.css, e.g. `--color-primary`. */
export type ColorToken = `--color-${string}`;

const MISSING_COLOR = 'transparent';

function toColor(value: string | number | undefined): string {
  return typeof value === 'string' ? value : MISSING_COLOR;
}

/** Resolves a theme color for props that cannot take a className (SVG fills, icon colors). */
export function useColorToken(token: ColorToken): string {
  return toColor(useCSSVariable(token));
}

export function useColorTokens(tokens: readonly ColorToken[]): string[] {
  return useCSSVariable([...tokens]).map(toColor);
}
