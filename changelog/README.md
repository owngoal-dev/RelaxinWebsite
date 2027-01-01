# Changelog

One markdown file per release, added manually. The website reads this directory
at build time and renders it on the `Changelog` screen, so publishing an entry
is just committing a file here.

- File name: the release version, e.g. `1.2.0.md`. Anything not named
  `MAJOR.MINOR.PATCH.md` is ignored, so `README.md` and `TEMPLATE.md` stay out
  of the rendered list. Betas are not published to the website and get no entry.
- Copy `TEMPLATE.md` to start a new entry.

Only two things are parsed, so keep them intact:

- `Released: YYYY-MM-DD` — shown next to the version.
- Lines starting with `- ` — shown as the notes, in file order.

Entries are sorted by version, newest first. Write notes as plain sentences;
the page renders them in a terminal, so markdown inside a note (backticks,
links, bold) is shown literally.

Notes are for the people running the jailbreak, not for the people who wrote
it. Each one is a single short sentence about what someone would have noticed
on the device, starting with "Fixed" for a fix, e.g. "Fixed apps quitting
unexpectedly when starting a helper process." Keep internal names — daemons, source files, functions, commit
subjects — out of the note; say what they do instead. Changes nobody outside
the project can observe, such as build tooling or release scripts, get no note
at all.
