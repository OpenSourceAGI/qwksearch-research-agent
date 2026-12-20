/**
 * The `import.meta.glob` signatures the blog source uses.
 *
 * Declared locally rather than pulling in `vite/client`: the vinext app build
 * and Vitest are Vite-based, so the transform is always available.
 */
interface ImportMeta {
  glob(
    pattern: string,
    options: { query: '?raw'; import: 'default'; eager: true },
  ): Record<string, string>;

  glob<T>(pattern: string, options: { eager: true }): Record<string, T>;
}
