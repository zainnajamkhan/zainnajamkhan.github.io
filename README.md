# zainnajamkhan.github.io

Personal site. One file, no build step, no dependencies.

## Publish

1. Create a GitHub repo named exactly `zainnajamkhan.github.io`
2. From this folder:

       git init
       git add .
       git commit -m "Portfolio site"
       git branch -M main
       git remote add origin https://github.com/zainnajamkhan/zainnajamkhan.github.io.git
       git push -u origin main

3. Repo Settings, Pages, Source: deploy from branch `main`, folder `/root`
4. Live at https://zainnajamkhan.github.io within a couple of minutes

## Editing

Everything lives in `index.html`. Content is plain HTML, no templating.
The commit history in the hero is the `DATA` array near the bottom of the file.

`cv.pdf` is the download target in the hero. Re-copy it after rebuilding the CV:

    cp ../cv/out/default/cv.pdf ./cv.pdf

## Custom domain, optional

Buy a domain, add a file named `CNAME` containing just the domain,
then point a CNAME record at `zainnajamkhan.github.io`.
