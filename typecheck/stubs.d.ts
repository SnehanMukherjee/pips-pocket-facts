/**
 * OFFLINE TYPECHECK STUBS — not part of the real build.
 *
 * This sandbox has no network access, so the real `react`, `remotion`, `zod`
 * and `@remotion/*` packages cannot be installed. These minimal ambient
 * declarations let `tsc` validate that OUR code is internally consistent
 * (prop shapes, JSX usage, imports, hook signatures) without the packages.
 *
 * In a normal environment you install the real packages and use the strict
 * `tsconfig.json`; this file and `tsconfig.offline.json` are never needed.
 */

declare namespace JSX {
  interface Element {}
  interface ElementClass {}
  interface IntrinsicElements {
    [elemName: string]: any;
  }
  interface IntrinsicAttributes {
    key?: string | number;
  }
}

declare namespace React {
  type ReactNode = any;
  type Key = string | number;
  interface FC<P = {}> {
    (props: P & { children?: ReactNode }): JSX.Element | null;
  }
}

declare module "react" {
  export import ReactNode = React.ReactNode;
  export import FC = React.FC;
  const React_: {
    Fragment: any;
    createElement: (...args: any[]) => any;
  };
  export default React_;
}

declare module "react/jsx-runtime" {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}

declare module "remotion" {
  export const AbsoluteFill: React.FC<{ style?: any; children?: React.ReactNode }>;
  export const Sequence: React.FC<{
    from?: number;
    durationInFrames?: number;
    name?: string;
    children?: React.ReactNode;
  }>;
  export const Audio: React.FC<{ src: string; volume?: number }>;
  export const Img: React.FC<{ src: string; style?: any }>;
  export const Composition: React.FC<any>;
  export function useCurrentFrame(): number;
  export function useVideoConfig(): {
    fps: number;
    width: number;
    height: number;
    durationInFrames: number;
  };
  export function interpolate(
    input: number,
    inputRange: number[],
    outputRange: number[],
    options?: {
      extrapolateLeft?: "clamp" | "extend";
      extrapolateRight?: "clamp" | "extend";
    },
  ): number;
  export function spring(opts: {
    frame: number;
    fps: number;
    config?: { damping?: number; mass?: number; stiffness?: number };
  }): number;
  export function staticFile(path: string): string;
  export function registerRoot(component: React.FC): void;
}

declare module "@remotion/cli/config" {
  export const Config: {
    setVideoImageFormat(f: string): void;
    setOverwriteOutput(b: boolean): void;
    setConcurrency(n: number | null): void;
  };
}

declare module "@remotion/google-fonts/Nunito" {
  export function loadFont(
    style: string,
    opts: { weights: string[]; subsets: string[] },
  ): { fontFamily: string };
}

/**
 * Minimal zod stub. It cannot reproduce real `z.infer` inference, so the
 * episode types resolve to `any` under the offline check. This is a known
 * limitation of offline typechecking, not a problem in the source; the real
 * `zod` package provides full inference.
 */
declare module "zod" {
  interface ZodType {
    optional(): ZodType;
    default(v: any): ZodType;
    min(n: number): ZodType;
    parse(v: unknown): any;
  }
  export namespace z {
    type infer<_T> = any;
  }
  export const z: {
    object(shape: Record<string, ZodType>): ZodType;
    array(item: ZodType): ZodType;
    string(): ZodType;
    number(): ZodType;
    enum(values: readonly string[]): ZodType;
  };
}
