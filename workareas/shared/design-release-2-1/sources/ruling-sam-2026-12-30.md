# Ruling, Sam, 30 December 2026: transporter and documents pages match main

Made in conversation on 30 December, confirming the outcome of a Slack thread on 15 December. In that thread:

- the designer, Neil McWhinnie, said his prototype transporter changes were experiments not meant for build. He has moved them into a separate flow and paused them.
- Rhys Sharrem said where approved transporters come from is still with policy: EU ones through TRACES, GB ones through the Welfare in Transit team, and Northern Ireland and private ones through the address book.

The ruling: the live animals and germinal products journeys match what live animals does on main. The prototype's transporter and documents changes are not built.

1. Transporter details goes back to main's list. The chosen transporter is no longer shown on its own with Change and Remove, and there is no "Selected transporter: <name>" line above the list.
2. Upload documents goes back to main's wording ("ITAHC", not "health certificate").
3. The "Delete this document?" page is removed. Remove deletes at once, as on main.
4. Keep the fix for deleting a document from a stale tab (it silently removed the document from the newer notification). It is a bug fix, not a design change.
5. "Add a transporter" through the address book is not built.
6. The germinal transporter list is a copy of main's live animals list and its add pages, under the germinal notification.
7. Any redesign comes later through the content tickets EUDPA-902 (Transporter details, blocked on Policy and the Welfare in Transit team) and EUDPA-903 (Upload documents), both with Neil.

Two more points, made in conversation later on 30 December:

8. Live animals number of animals goes back to main. The most a trader can enter is 2,147,483,647, as signed off on 11 November (SCN-COMMODITY-DETAILS-013-A and 013-B), and it is stored as a number, as on main.
   - Why: the higher limit (9,223,372,036,854,775,807, stored as digit text) came from inc-052, from the data dictionary precedence call (conflict c-376) during the distil, not from a person, and it changed a signed-off page. A higher limit can come later as its own ticket and sign-off.
9. The live animals transporter list goes back to main's matching and listing. This completes point 1. inc-304 left the following in place after inc-359 removed its screens, and they go back to main:
   - the saved transporter is matched by name, as on main, not by its address book record id
   - two transporters with the same name are listed as main lists them: only the newest
   - the scenarios added with that change (around SCN-TRANSPORTER-001-D and 001-E, 007-C, 013-D, 013-E and 013-G, 014-A and OB-TRANSPORTER-004) and the transporters service's behaviour change go back to main
   - Why: a draft saved before release has no record id, so it would reopen with "The one you chose is no longer available" and nothing ticked. The same-name mix-up should be its own ticket, fixed with old drafts in mind.
   - The germinal transporter list (point 6) copies the live list, so it follows the same matching.
   - The stale-tab document fix (point 4) stays.

One more point, made in conversation on 31 December:

10. Prototype catch-up's inc-307 (the address book's add-a-transporter pages, reached from the journey) and inc-308 (the address book's transporter pages taking the design's error messages and country select) are dropped.
   - Why: inc-307 builds on germinal's inc-306, dropped by points 5 and 7. inc-308 waits on inc-307 and assumes the address book pages are the one way to add a transporter, which points 5 and 7 rule out.
