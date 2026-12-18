export type Corner = "tl" | "tr" | "bl" | "br";

export interface NotchSpec {
  corner: Corner;
  width: number;
  height: number;
  radius: number;
  inner?: number;
}

function round(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

export function shapePath(
  w: number,
  h: number,
  radius: number,
  notch?: NotchSpec
): string {
  const R = Math.min(radius, w / 2, h / 2);
  if (!notch) {
    return `M${R} 0H${w - R}A${R} ${R} 0 0 1 ${w} ${R}V${h - R}A${R} ${R} 0 0 1 ${w - R} ${h}H${R}A${R} ${R} 0 0 1 0 ${h - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z`;
  }
  const nw = Math.min(notch.width, w - R - notch.radius);
  const nh = Math.min(notch.height, h - R - notch.radius);
  const r = Math.min(notch.radius, nw / 2, nh / 2);
  const ri = Math.min(notch.inner ?? notch.radius, nw - r, nh - r);
  const flipX = notch.corner === "tl" || notch.corner === "bl";
  const flipY = notch.corner === "bl" || notch.corner === "br";
  const sweepFlip = flipX !== flipY;
  const X = (x: number): number => (flipX ? w - x : x);
  const Y = (y: number): number => (flipY ? h - y : y);
  const P = (x: number, y: number): string => `${round(X(x))} ${round(Y(y))}`;
  const A = (rad: number, sweep: 0 | 1, x: number, y: number): string =>
    `A${round(rad)} ${round(rad)} 0 0 ${sweepFlip ? 1 - sweep : sweep} ${P(x, y)}`;
  return [
    `M${P(R, 0)}`,
    `L${P(w - nw - r, 0)}`,
    A(r, 1, w - nw, r),
    `L${P(w - nw, nh - ri)}`,
    A(ri, 0, w - nw + ri, nh),
    `L${P(w - r, nh)}`,
    A(r, 1, w, nh + r),
    `L${P(w, h - R)}`,
    A(R, 1, w - R, h),
    `L${P(R, h)}`,
    A(R, 1, 0, h - R),
    `L${P(0, R)}`,
    A(R, 1, R, 0),
    "Z",
  ].join("");
}
