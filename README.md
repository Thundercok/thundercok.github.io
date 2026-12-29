# thundercok.github.io

Source of [thundercok.github.io](https://thundercok.github.io): projects, engineering notes and a CV.

GitHub Pages serves the `main` branch as plain files. The pages are written by a small Express app and committed next to the source, so rebuild them after every content change.

## Change something

You need Node.js 20.19 or newer (22.12 or newer on the 22 line). Older versions cannot load `marked`.

```bash
npm install --no-package-lock
npm run dev            # http://localhost:3000
npm run build:static   # rewrites the committed pages
npm test               # fails if the committed pages are out of date
```

Commit the source and the rebuilt pages together.

## Where things are

| Path | Contents |
|---|---|
| `data/projects.js` | The project list. Cards, project pages and search all read it |
| `notes/*.md` | Engineering notes, with front matter |
| `server.js` | Page templates, including the CV and the about page |
| `lib/schematics.js` | The line drawing for each project |
| `scripts/build-static.js` | Writes the static pages |
| `.static-files` | The list of generated files. Do not edit those by hand |

## License

See [LICENSE](LICENSE).
