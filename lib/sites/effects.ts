import type { CSSProperties } from "react";

export const motions = ["none", "fade", "rise", "slide", "zoom", "reveal"] as const;
export const ranges = {
  duration: ["Duration", 100, 2400, 650, "ms"],
  delay: ["Start delay", 0, 1500, 0, "ms"],
  distance: ["Travel distance", 0, 100, 24, "px"],
  focusX: ["Image focus X", 0, 100, 50, "%"],
  focusY: ["Image focus Y", 0, 100, 50, "%"],
  brightness: ["Brightness", 25, 150, 100, "%"],
  saturation: ["Saturation", 0, 200, 100, "%"],
  shade: ["Overlay strength", 0, 100, 100, "%"],
  spacing: ["Section spacing", 30, 180, 100, "%"],
  headings: ["Heading size", 65, 135, 100, "%"],
  copy: ["Paragraph size", 80, 150, 100, "%"],
  width: ["Content width", 780, 1600, 1240, "px"],
} as const;

export type EffectKey = keyof typeof ranges;
export type Effects = Partial<Record<EffectKey, number>> & {
  motion?: typeof motions[number];
  easing?: "linear" | "ease-in-out" | "ease-out";
};

export function effectStyle(e: Effects): CSSProperties {
  return {
    "--motion-duration": `${e.duration ?? 650}ms`,
    "--motion-delay": `${e.delay ?? 0}ms`,
    "--motion-distance": `${e.distance ?? 24}px`,
    "--motion-ease": e.easing ?? "ease-out",
    "--photo-position": `${e.focusX ?? 50}% ${e.focusY ?? 50}%`,
    "--photo-filter": `brightness(${e.brightness ?? 100}%) saturate(${e.saturation ?? 100}%)`,
    "--shade": (e.shade ?? 100) / 100,
    "--space": (e.spacing ?? 100) / 100,
    "--heading-scale": (e.headings ?? 100) / 100,
    "--copy-scale": (e.copy ?? 100) / 100,
    "--t-max": `${e.width ?? 1240}px`,
  } as CSSProperties;
}
