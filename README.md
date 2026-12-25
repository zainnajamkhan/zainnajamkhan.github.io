# zainnajamkhan.github.io

Personal site, built from 3,491 WebGL blocks: one per commit. No build step, no libraries. Double-click `index.html` and it works.

    index.html       all the content, readable without JavaScript or WebGL
    site.css         styles
    blocks.js        the 3D engine and the scroll logic
    blocks-data.js   baked shapes: the name and the eight app icons, 3,491 cells each
    screens/         App Store screenshots
    apps/            app icons
    og.jpg           share image
    seo/             the SEO page: 2,000 sheets of paper, on a sibling of the same engine (seo.js, seo.css); shares site.css and fonts/

## Editing

- Text lives in `index.html`. Each `<section data-f="...">` names the formation the blocks take there, defined in `build` in `blocks.js`.
- Colours per section are `WORLD` and `APPS` at the top of `blocks.js`.
- Commits per month and app are `MONTHS`, and must add up to `N` (3,491). Changing `N` means re-baking `blocks-data.js`.
- With reduced motion switched on, blocks jump straight into place. Without WebGL, the page is plain text on colour.

After rebuilding the CV: `cp ../cv/out/default/default.pdf ./cv.pdf`
SEO CV: `cp ../cv/out/portfolio/portfolio-seo.pdf ./seo/cv.pdf`

## Publish

Pages serves `main` from the repo root, so merging to `main` publishes it.
