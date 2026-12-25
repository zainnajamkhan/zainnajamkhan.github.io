# zainnajamkhan.github.io

Personal site, built from 1,926 WebGL blocks: one per commit. No build step, no libraries. Double-click `index.html` and it works.

    index.html       all the content, readable without JavaScript or WebGL
    site.css         styles
    blocks.js        the 3D engine and the scroll logic
    blocks-data.js   baked shapes: the name and the eight app icons, 1,926 cells each
    screens/         App Store screenshots
    apps/            app icons
    og.jpg           share image
    seo/             the separate SEO page

## Editing

- Text lives in `index.html`. Each `<section data-f="...">` names the formation the blocks take there, defined in `build` in `blocks.js`.
- Colours per section are `WORLD` and `APPS` at the top of `blocks.js`.
- Commits per month are `COMMITS`. They must add up to `N` (1,926), and the last section relies on 1,927 = 41 x 47.
- With reduced motion switched on, blocks jump straight into place. Without WebGL, the page is plain text on colour.

After rebuilding the CV: `cp ../cv/out/default/cv.pdf ./cv.pdf`

## Publish

Pages serves `main` from the repo root, so merging to `main` publishes it.
