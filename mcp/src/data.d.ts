// build/mcp/data.txt and the site's favicon.svg are bundled as strings, the PNG icon as bytes
// (wrangler.jsonc's rules).
declare module '*.txt' {
  const text: string;
  export default text;
}

declare module '*.svg' {
  const text: string;
  export default text;
}

declare module '*.png' {
  const bytes: ArrayBuffer;
  export default bytes;
}
