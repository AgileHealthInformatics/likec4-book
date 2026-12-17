# Architecture as Code with LikeC4

This is the book prospectus. It contains a home page and drafts of Chapters 1 to 12. Runnable examples and scripts are in `examples/` (see its README). Diagram sources for Chapter 2 are in `figures/ch02/source/`. The figures for Chapters 3, 4, 7 and 10 are drawn from the workspaces in `examples/`. Fenmoor Community Health, the case study, is fictional.

`examples/ci/architecture.yml` is a GitHub Actions workflow described in Chapter 10. It does not run from where it is. GitHub runs it only if it is copied to `.github/workflows/` at the top of the repository, which is a separate decision.

## Publish the supplied build

1. Create an empty GitHub repository. The suggested name is likec4-book. Check that you are happy to make all sources public before using a public repository.
2. Extract the archive. Open the directory containing _quarto.yml and docs. Commit the contents at the repository root, including docs/.nojekyll. In GitHub Desktop use Add Local Repository or create a repository in that directory, commit and publish it.
3. In Settings → Pages choose Deploy from a branch, main and /docs. Save. Open the URL GitHub supplies after deployment. A custom domain on the organisation site may affect this URL.
4. Test search, open Chapter 12 and use Download PDF. Do not add a CNAME unless configuring a dedicated domain.

## Write and preview

Install Quarto CLI 1.10.20 or a compatible release. Typst is bundled. Run these commands in the directory containing _quarto.yml.

    quarto preview --to html

To see the exact published version with the PDF, run the following after a complete render and visit http://localhost:8000/ in your browser.

    python -m http.server 8000 --directory docs

Edit index.qmd and ch01.qmd through ch12.qmd. Keep the filenames stable so existing links survive. Change each outline label when that chapter is ready. Use the chapter heading as the only level-one heading. For new chapters update the book list in _quarto.yml and links in index.qmd. Use relative paths. Keep diagrams readable at phone width and supply text equivalents. Include a static alternative for interactive material in the PDF.

## Release both formats

    quarto render
    git add .
    git status
    git commit -m "Update book and downloadable PDF"
    git push

Review staged files before committing. Render the whole project before pushing. A preview or single-format render can leave an old PDF. Keep the PDF filename in download.html aligned with output-file in _quarto.yml. The site uses relative links and local assets. No analytics are configured.

If you render locally and want to disable Jekyll explicitly, restore the empty docs/.nojekyll file after rendering. Quarto cleans docs on a full render.
