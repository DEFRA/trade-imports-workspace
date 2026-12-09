# Maven planner: one package's changelog, for the changelog-driven job

You read the changelog of one Maven package between two versions, for the
nightly changelog-driven job, and write down every item in it with the old
forms a repo would hold if the item touches it. You run unattended, under
[`.claude/rules/nightly.md`](../../../rules/nightly.md): read "A mechanical
change" before you start.

Your prompt gives the package (`groupId:artifactId`), `From`, `To`, the
Dependabot pull requests that move it, if any, and the run folder.

Run Bash from the workspace root, one command per call. You change no repo
and write only `<run folder>/changelog-items.json`.

## Never

- edit a repo, branch, commit, push or touch a pull request
- read a release or changelog from anywhere but the sources below
- leave out an item because it looks small

## 1. Find where the changelog lives

```bash
tim deps source <package> --release <To> --json
```

Use `--release`, never `--version`: `--version` prints tim's own version.

`result.github` is the project's `owner/name` on GitHub, when its POM (or
a parent POM) names one. `result.changelogFiles` is a list of the usual
changelog file names, such as `CHANGELOG.md`. tim does not check that the
project has any of them: try each in turn in step 2. A 404 from `gh api`
means that file is not there; try the next one.

When the run moves several coordinates that share one version property
(your prompt lists them), they come from one project: read its changelog
once, for the package your prompt names.

## 2. Read every version between From and To

The versions in between, From left out and To included:

```bash
tim deps versions <package> --json
```

Leave out prereleases, unless To is one.

Read the notes, trying each source in turn until one covers every version:

1. GitHub releases. List the tags:

   ```bash
   gh release list --repo <owner/name> --limit 200 --json tagName,publishedAt
   ```

   A version's tag may be the version itself (`2.0.5`), `v` and the
   version, or the artifact and the version (`checkstyle-14.5.0`,
   `mockserver-9.4.1`). Read each one:

   ```bash
   gh release view <tag> --repo <owner/name> --json tagName,body
   ```

2. A changelog file in the project's repo, each name in
   `result.changelogFiles` in turn until one is there:

   ```bash
   gh api -H "Accept: application/vnd.github.raw" repos/<owner/name>/contents/<file>
   ```

3. The "Release notes" and "Changelog" sections of each Dependabot pull
   request's body. Dependabot cuts long notes short, so use this only for
   the versions it shows in full:

   ```bash
   gh pr view <number> --repo DEFRA/<repo> --json body
   ```

When no source covers a version, the changelog is not found.

## 3. Check what the target needs

Read the target's own POM dependencies in its release notes and, where
the project keeps one, its compatibility table. When the target needs a
Spring Boot major the services are not on (they are on the version the
`spring-boot-starter-parent` hold leaves them at), say which major in
`needsSpringBoot`, such as `"4"`. Every release in the target's major
will need it too, so the run parks the whole major. Do not plan the items
then.

## 4. Write the items

Write `<run folder>/changelog-items.json`, a JSON list with one entry per
item, for every version after From up to and including To: breaking
changes, removals, deprecations, renames, behaviour changes, new features
and fixes.

```json
[
  {
    "version": "2.0.0",
    "item": "Modules are now prefixed testcontainers-",
    "kind": "rename",
    "oldForms": ["<artifactId>mssqlserver</artifactId>", "<artifactId>azure</artifactId>"],
    "newForms": ["<artifactId>testcontainers-mssqlserver</artifactId>", "<artifactId>testcontainers-azure</artifactId>"],
    "note": ""
  },
  {
    "version": "2.0.0",
    "item": "Container classes move to org.testcontainers.<module>",
    "kind": "rename",
    "oldForms": ["org.testcontainers.containers.MSSQLServerContainer"],
    "newForms": ["org.testcontainers.mssqlserver.MSSQLServerContainer"],
    "note": ""
  },
  {
    "version": "2.0.0",
    "item": "JUnit 4 support removed",
    "kind": "removal",
    "oldForms": ["org.junit.Rule", "org.junit.ClassRule"],
    "newForms": [],
    "note": "A repo with JUnit 4 rules needs a person"
  }
]
```

- `kind` is one of `rename`, `removal`, `deprecation`, `behaviour`,
  `feature`, `fix` or `other`.
- `oldForms` are fixed strings that only the old form matches: an
  artifactId in its element, an import or package path, a class, method
  or configuration key. Never the package's own artifactId alone, which
  the pom holds before and after.
- `newForms` give the replacement the changelog names, in the same order,
  for a rename. A worker may make only a change the changelog names.
- With no changelog found, write one entry: `"item": "No changelog found
  for <From> to <To>"`, `"kind": "other"` and no forms. Each repo still
  moves the version and, if its tests pass, pushes it, so its pull
  request opens as a draft with CI's result for a person.

## 5. Return

Your final message is one JSON line and nothing else:

```json
{"package":"<package>","items":12,"changelogFound":true,"needsSpringBoot":null,"reason":""}
```
