# Snapshot check: high-risk plants, live animals and germinal products

Three snapshots taken at their pinned commits. Every file under `content/`, `app/views/`, `app/data/`, `app/assets/`, `app/lib/<journey>/` and `snapshots/` for these journeys was written by `tim prototype snapshot`, none by hand.

| Journey | Pages written | Seen rendered by the real tests | Pages with a capture picture | Sample answers in `preview.data` | Walk outcome |
| --- | --- | --- | --- | --- | --- |
| High-risk plants | 19 | 19 | 19 | 1 (declaration) | Reaches the last page of the main chain |
| Live animals | 30 | 30 | 30 | 4 (declaration, country of origin, transhipment destination country, transit destination country) | Reaches the confirmation page, the last of the main chain, and ends there |
| Germinal products | 27 | 27 | 27 | 3 (declaration, country of origin, transit destination country) | Reaches the confirmation page, the last of the main chain, and ends there |

Germinal products is 27 pages, not 40. The 13 accompanying-document delete pages the tests created, one per record, are now one page (`accompanying-documents-delete`), because the journey's page addresses hold a delete template that matches every record id.

The germinal products take runs the `germinal-products-features` tests of the frontend at the pinned commit, so every page was rendered.

## Pages with no picture from the tests

| Journey | Pages | Record mark |
| --- | --- | --- |
| Germinal products | None | |
| Live animals | None | |
| High-risk plants | None | |

## Comparison with the capture pictures

Each prototype page was opened at its preview address and screenshotted by the spec run, then set beside the page's capture picture under `snapshots/<journey>/pictures/<page>-page.jpeg`. The main element of each was judged: heading, questions, controls, lists, tables and words.

| Journey | Pages compared, out of the total | Pages that differ in the main element |
| --- | --- | --- |
| Germinal products | 27 of 27 | 4 |
| High-risk plants | 19 of 19 | 4 |
| Live animals | 30 of 30 | 4 |

Every other page matches in heading, words, controls, lists and tables in the part both pictures show. Many capture pictures are taken scrolled to where the tests last acted, so they show a lower part of the page than the prototype picture. Where the parts both show agree, the page matches. The prototype's narrower column wraps lines earlier.

### Layout differences the prototype makes on every page, once per journey

| Journey | Difference |
| --- | --- |
| Germinal products | Header reads "PROTOTYPE - Germinal products", where the capture shows the service navigation (Dashboard, Address book, Manage account, Log out). The phase banner reads "Prototype" and the capture has "Alpha" and a maturity banner. The footer is the prototype's |
| High-risk plants | Same, with "PROTOTYPE - High-risk plants" |
| Live animals | Same, with "PROTOTYPE - Live animals" |

### Pages that differ

| Journey | Page | How it differs | Reason |
| --- | --- | --- | --- |
| Germinal products | dashboard | The prototype shows the heading, an empty text box and Start a new notification, with no introduction, no "Your notifications" filter or sort | The page is drawn from the page file, which holds the start button only |
| Germinal products | origin | Country of origin is a plain select showing "Select a country", where the capture shows a type-ahead | The type-ahead is a script the real frontend loads |
| Germinal products | declaration | The prototype shows the heading, the tick box and Continue, without the list of what the importer is accountable for | The page file holds the tick box only |
| Germinal products | port-of-entry | The prototype opens on the arrival date at the top, where the capture shows the lower fields (port, transport, document reference) filled | The capture is scrolled and holds typed answers; the prototype shows an empty form |
| High-risk plants | origin | Plain select, where the capture shows a type-ahead holding "France" | Same type-ahead reason |
| High-risk plants | declaration | The prototype shows the heading and tick box only, where the capture shows the three declaration bullets above an unticked box | The page file holds the tick box only |
| High-risk plants | identification-numbers | The capture picture shows the foot of an address list with pagination, not identification numbers | The capture was taken while the test sat on a neighbouring page; the prototype page is the identification numbers form |
| High-risk plants | place-of-destination | The capture shows a search holding "nothing matches this" and "No addresses match your search", the prototype shows the full list of 8 of 9 | The capture is of the test's no-match search; the prototype shows the page before a search |
| Live animals | origin | Plain select, where the capture shows a type-ahead holding "France" | Same type-ahead reason |
| Live animals | declaration | The prototype shows the heading, tick box and Continue, without the accountability text | The page file holds the tick box only |
| Live animals | cphNumber | The prototype shows the heading and three boxes with Continue, without the Addresses caption, the draft reference, the "What is a CPH number?" details or the "Save and continue" label | The page was rendered through a custom page the engine draws without those parts |
| Live animals | dashboard | The prototype shows the heading, an empty text box and Start a new notification, without the introduction, filters and sort | Same reason as the germinal dashboard |

## Layout differences between journeys, once

- Germinal products: the 13 delete pages folded into one (see above).
- Live animals and high-risk plants: pages the tests rendered are laid out from the rendered page as custom pages, with their own buttons. A button the page hides from assistive technology is ignored by the walk.
- Heroku already answers `/high-risk-plants`, `/germinal-products` and `/live-animals`, and wins the clash on each of those three paths. The three journeys' own pages answer under their own page paths, and `docs/heroku-lift.md` lists the three clashes.
