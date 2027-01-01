import { FEES_SVG } from '@/lib/logo-svgs';

/*
  One logo everywhere: the Aseda "A" mark in brand orange with the "Aseda fees"
  wordmark. It is the existing brand artwork with its colours bound to theme
  tokens so the wordmark stays readable in dark mode.
*/
function svgInner(svg: string): string {
  const start = svg.indexOf('>') + 1;
  const end = svg.lastIndexOf('</svg>');
  return svg.slice(start, end).trim();
}

const LOGO_INNER = svgInner(FEES_SVG)
  .replace(/fill="#E15A1E"/g, 'fill="var(--brand)"')
  .replace(/stroke="#E15A1E"/g, 'stroke="var(--brand)"')
  .replace('<g class="word ink"', '<g class="word ink" fill="var(--ink)"');

/** Full lockup (mark + "Aseda fees"), cropped above the tagline. */
export function BrandLogo({ className = 'h-8 w-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="36 36 1146 226"
      className={className}
      role="img"
      aria-label="Aseda Fees"
      preserveAspectRatio="xMinYMid meet"
      dangerouslySetInnerHTML={{ __html: LOGO_INNER }}
    />
  );
}

/** The orange Aseda "A" mark on its own, for tight spaces. */
export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="36 32 278 232"
      className={className}
      role="img"
      aria-label="Aseda Fees"
      preserveAspectRatio="xMidYMid meet"
      dangerouslySetInnerHTML={{ __html: LOGO_INNER }}
    />
  );
}
