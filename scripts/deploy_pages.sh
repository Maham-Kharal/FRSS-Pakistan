#!/usr/bin/env bash
# Builds the website with the demo data and publishes it to the gh-pages branch
# -> https://hafsasuke11.github.io/frss-pakistan/
# Run from the frontend folder:  bash scripts/deploy_pages.sh
set -e
export MSYS_NO_PATHCONV=1          # Git Bash on Windows: keep "/frss-pakistan/" as it is
PAGES_BASE=/frss-pakistan/ VITE_USE_MOCK=true npm run build
cp dist/index.html dist/404.html   # single-page app: deep links like /maps still load the site
touch dist/.nojekyll
URL=$(git remote get-url origin)
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -q -m "Publish website $(date +%Y-%m-%d)"
git push -q -f "$URL" gh-pages
rm -rf .git
echo "Published: https://hafsasuke11.github.io/frss-pakistan/"
