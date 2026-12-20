/**
 * Drop YAML frontmatter before `@mdx-js/loader` compiles a blog post.
 *
 * `next dev` is Turbopack, which cannot run `helpDocsMdxPlugin()`. The MDX
 * loader used there leaves the `---` block in the document, so the rendered
 * post started with `title:` / `authors:` lines. The vinext production build
 * still compiles the same files with `remark-frontmatter` and never hits this
 * loader.
 */
module.exports = function stripFrontmatterLoader(source) {
  if (typeof source !== 'string') return source;
  return source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '');
};
