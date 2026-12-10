/** Metro bundles audio and image files as assets and hands back their numeric asset id. */
declare module '*.wav' {
  const asset: number;
  export default asset;
}

declare module '*.png' {
  const asset: number;
  export default asset;
}
