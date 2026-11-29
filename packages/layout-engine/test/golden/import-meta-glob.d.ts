// Vite's import.meta.glob, typed for the golden harness only (the package has no vite/client
// types: it targets plain ES2022 without DOM, ADR-0001).
interface ImportMeta {
  glob<T>(pattern: string, options: { eager: true; import: 'default' }): Record<string, T>;
}
