# Code review — EUDPA-808

**Reviewed at:** `3559b4a7`
**Reviewer:** @amieljemei

This PR was reviewed with the rest of EUDPA-808. The full workspace review, with the ticket's verdict and acceptance criteria, is on #406: https://github.com/DEFRA/trade-imports-workspace/pull/406#issuecomment-7584913812

Three findings come from this PR's files, all Major and open:

### #37 `tim/src/build/duplication.js:92` (structure)

`PACKAGE_AND_IMPORT_STATEMENT_PATTERNS` (lines 92-96) sits at module scope, is not exported and is read only by `jscpdArgs` (line 102). The house rule keeps a literal used by one function inside that function.

**Must:** the package and import patterns live inside `jscpdArgs`, the one function that reads them. **One way:** move the array into `jscpdArgs` as a local const and join it there.

### #38 `tim/src/build/duplication.js:101` (structure)

The new `--ignore-pattern` changes what `tim build duplication` counts, and the command's `--help` says so (`tim/src/commands/build/duplication.js:99`), but `tim/README.md`'s "tim build duplication" section (around line 1590) does not mention that package and import statements are skipped. The README is not in this PR.

**Must:** `tim/README.md` states that package and import statements are not counted, matching `--help`. **One way:** add the `--help` sentence "Package and import statements are not counted: two files that share only those are not a copy." after the jscpd sentence.

### #39 `tim/src/build/duplication.test.js:109` (coverage-gap)

The Java package/import ignore pattern is proven only by an absence: "does not report Java test files that share only their package and import lines" asserts `clones` is `[]`, so a Java pattern that swallowed the whole file would pass it too. No test reports a clone in a `*Test.java` or `*IT.java` file at all. The behaviour holds today (a Java pair with a copied 12-line body is reported); it is unproven.

**Must:** a test proves two Java test files sharing their package and import lines and a copied block are still reported, with the clone starting after the imports. **One way:** add a Java fixture beside `testFileWithSetUp` in `test-support/copied-set-up.js` and assert `clonePairs` names both files at that block's first line.

