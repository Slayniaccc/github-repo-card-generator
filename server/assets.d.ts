/** esbuild inlines fonts as base64 (see scripts/build-vercel.js). */
declare module '*.woff2' {
  const base64: string;
  export default base64;
}
