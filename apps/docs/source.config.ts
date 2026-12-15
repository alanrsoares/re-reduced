import { rehypeCodeDefaultOptions } from 'fumadocs-core/mdx-plugins';
import { defineConfig } from 'fumadocs-mdx/config';
import { transformerTwoslash } from 'fumadocs-twoslash';
import { twoslashCompilerOptions } from './lib/twoslash';

export default defineConfig({
  mdxOptions: {
    // `transformerTwoslash` compiles every ```ts twoslash fence against the real
    // @re-reduced source (lib/twoslash.ts paths), so a doc snippet that no longer
    // type-checks fails the build instead of going stale.
    rehypeCodeOptions: {
      ...rehypeCodeDefaultOptions,
      transformers: [
        ...(rehypeCodeDefaultOptions.transformers ?? []),
        transformerTwoslash({
          twoslashOptions: { compilerOptions: twoslashCompilerOptions },
        }),
      ],
    },
  },
});
