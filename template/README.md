# Project-post template

Starter files and the `figinii` Quarto extension for a project post published at
`https://figinii.github.io/<repo>/`. The post lives in a `post/` folder inside the project repo.

## Add a post to a project repo

```sh
mkdir post && cd post
quarto use template figinii/figinii.github.io/template@<tag>
```

This copies `_quarto.yml` and `index.qmd` and installs `_extensions/figinii/`. Then:

1. In `post/_quarto.yml`, replace `TODO-repo` and the title. Put the project's sticker image
   (transparent background) at `post/sticker.png`; the navbar shows it in place of the title.
2. Write `post/index.qmd`.
3. Render locally with `quarto render` from `post/`. Commit `post/_freeze/` if the post runs code.
4. Add `post/.quarto/` and `post/_site/` to the repo's `.gitignore`.
5. From `post/`, run `quarto publish gh-pages` once. In the repo's Settings > Pages, set the source
   to branch `gh-pages`, folder `/ (root)`.
6. Add `.github/workflows/publish-post.yml` at the repo root:

   ```yaml
   on:
     workflow_dispatch:
     push:
       branches: main
       paths: ["post/**"]

   name: Publish post

   jobs:
     build-deploy:
       runs-on: ubuntu-latest
       permissions:
         contents: write
       steps:
         - uses: actions/checkout@v7
         - uses: quarto-dev/quarto-actions/setup@v2
           with:
             version: 1.11.9
         - uses: quarto-dev/quarto-actions/publish@v2
           with:
             target: gh-pages
             path: post
           env:
             GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
   ```

7. In `figinii/figinii.github.io`, put the project's sticker PNG (transparent background) in
   `site/stickers/` and add it to the Projects grid in `site/index.qmd`:

   ```markdown
   {{</* sticker image="stickers/<repo>.png" title="Project title" href="https://figinii.github.io/<repo>/" */>}}
   ```

   A bare `{{</* sticker */>}}` is a "Coming soon" placeholder in a random dashed shape.

## Update the extension

From `post/`:

```sh
quarto add figinii/figinii.github.io/template@<tag>
```
