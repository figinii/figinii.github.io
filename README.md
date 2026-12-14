# figinii.github.io

Two parts:

- `site/`: the homepage at <https://figinii.github.io/>, a profile plus a "Projects" grid of
  stickers (`{{< sticker >}}` shortcodes in `site/index.qmd`, PNGs in `site/stickers/`). Render with `quarto render` from `site/`. Pushes to `main` publish it to
  the `gh-pages` branch through `.github/workflows/publish.yml`.
- `template/`: the project-post template and the `figinii` Quarto extension. Each project repo
  uses it in a `post/` folder and publishes to `https://figinii.github.io/<repo>/`. See
  [template/README.md](template/README.md).

`site/_extensions/figinii` is a symlink to `template/_extensions/figinii`, so the homepage and
the posts share one extension.
