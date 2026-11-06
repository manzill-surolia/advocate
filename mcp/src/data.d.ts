// build/mcp/data.txt is bundled as a string (wrangler's default rule for .txt).
declare module '*.txt' {
  const text: string;
  export default text;
}
