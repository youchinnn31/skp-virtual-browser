//declare const CanvasKitInit: typeof import("canvaskit-wasm").default;
type PatchedCanvasKit = import("canvaskit-wasm").CanvasKit & {
  SetPictureFonts(fonts: Uint8Array[]): void;
};

declare function CanvasKitInit(
  options?: import("canvaskit-wasm").CanvasKitInitOptions,
): Promise<PatchedCanvasKit>;
