/** Metro bundles audio files as assets and hands back their numeric asset id. */
declare module '*.wav' {
  const asset: number;
  export default asset;
}
