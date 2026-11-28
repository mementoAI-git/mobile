/**
 * SwiftUI colours from @expo/ui take hex (#RRGGBB or #RRGGBBAA); the app's tokens are
 * often rgba(). Converts rgba()/rgb() to #RRGGBBAA and passes hex through.
 */
export function toSwiftColor(color: string): string {
  const match = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(color.trim());
  if (!match) return color;
  const hex = (value: number) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0');
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  return `#${hex(Number(match[1]))}${hex(Number(match[2]))}${hex(Number(match[3]))}${hex(alpha * 255)}`.toUpperCase();
}
