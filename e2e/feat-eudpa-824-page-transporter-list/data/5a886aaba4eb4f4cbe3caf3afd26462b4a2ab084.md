# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: animals/e2e/pages/transporter.spec.ts >> Transporter list paging >> opens on the page holding the transporter already saved, with its radio checked
- Location: tests/animals/e2e/pages/transporter.spec.ts:217:3

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('row').filter({ has: getByRole('radio') })
Expected: 1
Received: 8
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" getByRole('row').filter({ has: getByRole('radio') }) with timeout 5000ms
  - waiting for getByRole('row').filter({ has: getByRole('radio') })
    14 × locator resolved to 8 elements
       - unexpected value "8"

```

# Page snapshot

```yaml
- generic [active] [ref=f13e1]:
  - link "Skip to main content" [ref=f13e2] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f13e3]:
    - link [ref=f13e7] [cursor=pointer]:
      - /url: https://www.gov.uk/
      - img "GOV.UK" [ref=f13e8]
    - region "Service information" [ref=f13e21]:
      - generic [ref=f13e23]:
        - link "Import notification service" [ref=f13e25] [cursor=pointer]:
          - /url: /live-animals
        - navigation "Menu" [ref=f13e26]:
          - list [ref=f13e27]:
            - listitem [ref=f13e28]:
              - link [ref=f13e29] [cursor=pointer]:
                - /url: /live-animals
                - strong [ref=f13e30]: Dashboard
            - listitem [ref=f13e31]:
              - link "Address book" [ref=f13e32] [cursor=pointer]:
                - /url: http://localhost:3002/address-book
            - listitem [ref=f13e33]:
              - link "Manage account" [ref=f13e34] [cursor=pointer]:
                - /url: "#"
            - listitem [ref=f13e35]:
              - link "Log out" [ref=f13e36] [cursor=pointer]:
                - /url: /auth/sign-out
  - generic [ref=f13e37]:
    - paragraph [ref=f13e39]:
      - strong [ref=f13e40]: Alpha
      - generic [ref=f13e41]:
        - text: This is a new service. Help us improve it and
        - link "give your feedback by email" [ref=f13e42] [cursor=pointer]:
          - /url: mailto:APHAServiceDesk@apha.gov.uk
        - text: .
    - paragraph [ref=f13e44]:
      - strong [ref=f13e45]:
        - generic [ref=f13e46]: "This page’s status:"
        - text: Agreed
        - generic [ref=f13e47]: .
      - generic [ref=f13e48]: Users and the business have agreed this page. Changes need a reason.
    - link "Back" [ref=f13e49] [cursor=pointer]:
      - /url: /live-animals/notifications/GBN-AG-26-Y5SM7W
    - main [ref=f13e50]:
      - generic [ref=f13e52]:
        - generic [ref=f13e53]:
          - strong [ref=f13e54]: Draft
          - text: GBN-AG-26-Y5SM7W
        - generic [ref=f13e55]: Transport and arrival
        - heading "Transporter details" [level=1] [ref=f13e56]
        - paragraph [ref=f13e57]: This is the person or company responsible for transporting the consignment.
        - paragraph [ref=f13e58]: "Your transporter must hold a valid transporter authorisation, issued by DAERA or APHA in the UK if they are:"
        - list [ref=f13e59]:
          - listitem [ref=f13e60]: transporting any live vertebrate animals in, to, from or through Great Britain (GB)
          - listitem [ref=f13e61]: travelling on journeys of over 65 km
          - listitem [ref=f13e62]: transporting as part of an economic (commercial) activity
        - paragraph [ref=f13e63]:
          - link "Find out how to transport animals in connection with an economic activity (opens in a new tab)" [ref=f13e64] [cursor=pointer]:
            - /url: https://www.gov.uk/guidance/animal-welfare-in-transport#transporting-animals-in-connection-with-an-economic-activity
        - paragraph [ref=f13e65]: Documents issued by DAERA are valid for use in GB.
        - paragraph [ref=f13e66]: Documents issued in any EU member state are not valid for use in GB.
        - generic [ref=f13e67]:
          - generic [ref=f13e68]:
            - heading "Select a transporter" [level=2] [ref=f13e69]
            - generic [ref=f13e70]:
              - generic [ref=f13e72]:
                - generic [ref=f13e73]: Search
                - generic [ref=f13e74]: Name, address or approval number
                - generic [ref=f13e75]:
                  - textbox "Search" [ref=f13e76]: Paged27fc76e1
                  - button "Search" [ref=f13e77] [cursor=pointer]
              - button "Add a transporter" [ref=f13e80] [cursor=pointer]
            - status [ref=f13e81]: Showing 8 out of 9 results
            - generic [ref=f13e82]:
              - group "Select a transporter" [ref=f13e84]:
                - table [ref=f13e86]:
                  - rowgroup [ref=f13e87]:
                    - row [ref=f13e88]:
                      - columnheader "Select" [ref=f13e89]
                      - columnheader "Name" [ref=f13e91]
                      - columnheader "Address" [ref=f13e92]
                      - columnheader "Approval number" [ref=f13e93]
                      - columnheader "Type" [ref=f13e94]
                      - columnheader "Status" [ref=f13e95]
                      - columnheader "Action" [ref=f13e96]
                  - rowgroup [ref=f13e98]:
                    - row [ref=f13e99]:
                      - cell "Select Paged Haulage 9 Paged27fc76e1" [ref=f13e100]:
                        - generic [ref=f13e103]:
                          - radio "Select Paged Haulage 9 Paged27fc76e1" [ref=f13e104] [cursor=pointer]
                          - generic [ref=f13e105] [cursor=pointer]: Select Paged Haulage 9 Paged27fc76e1
                      - cell [ref=f13e107]:
                        - text: Paged Haulage 9
                        - strong [ref=f13e108]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e109]
                      - cell "NI/TA/CROSS/0001" [ref=f13e110]
                      - cell "Commercial" [ref=f13e111]
                      - cell [ref=f13e112]:
                        - strong [ref=f13e113]: New
                      - cell [ref=f13e114]:
                        - link "View details Paged Haulage 9 Paged27fc76e1" [ref=f13e115] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec62?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e116]: Paged Haulage 9 Paged27fc76e1
                    - row [ref=f13e117]:
                      - cell "Select Paged Haulage 8 Paged27fc76e1" [ref=f13e118]:
                        - generic [ref=f13e121]:
                          - radio "Select Paged Haulage 8 Paged27fc76e1" [ref=f13e122] [cursor=pointer]
                          - generic [ref=f13e123] [cursor=pointer]: Select Paged Haulage 8 Paged27fc76e1
                      - cell [ref=f13e125]:
                        - text: Paged Haulage 8
                        - strong [ref=f13e126]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e127]
                      - cell "NI/TA/CROSS/0001" [ref=f13e128]
                      - cell "Commercial" [ref=f13e129]
                      - cell [ref=f13e130]:
                        - strong [ref=f13e131]: New
                      - cell [ref=f13e132]:
                        - link "View details Paged Haulage 8 Paged27fc76e1" [ref=f13e133] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec61?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e134]: Paged Haulage 8 Paged27fc76e1
                    - row [ref=f13e135]:
                      - cell "Select Paged Haulage 7 Paged27fc76e1" [ref=f13e136]:
                        - generic [ref=f13e139]:
                          - radio "Select Paged Haulage 7 Paged27fc76e1" [ref=f13e140] [cursor=pointer]
                          - generic [ref=f13e141] [cursor=pointer]: Select Paged Haulage 7 Paged27fc76e1
                      - cell [ref=f13e143]:
                        - text: Paged Haulage 7
                        - strong [ref=f13e144]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e145]
                      - cell "NI/TA/CROSS/0001" [ref=f13e146]
                      - cell "Commercial" [ref=f13e147]
                      - cell [ref=f13e148]:
                        - strong [ref=f13e149]: New
                      - cell [ref=f13e150]:
                        - link "View details Paged Haulage 7 Paged27fc76e1" [ref=f13e151] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec60?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e152]: Paged Haulage 7 Paged27fc76e1
                    - row [ref=f13e153]:
                      - cell "Select Paged Haulage 6 Paged27fc76e1" [ref=f13e154]:
                        - generic [ref=f13e157]:
                          - radio "Select Paged Haulage 6 Paged27fc76e1" [ref=f13e158] [cursor=pointer]
                          - generic [ref=f13e159] [cursor=pointer]: Select Paged Haulage 6 Paged27fc76e1
                      - cell [ref=f13e161]:
                        - text: Paged Haulage 6
                        - strong [ref=f13e162]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e163]
                      - cell "NI/TA/CROSS/0001" [ref=f13e164]
                      - cell "Commercial" [ref=f13e165]
                      - cell [ref=f13e166]:
                        - strong [ref=f13e167]: New
                      - cell [ref=f13e168]:
                        - link "View details Paged Haulage 6 Paged27fc76e1" [ref=f13e169] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec5f?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e170]: Paged Haulage 6 Paged27fc76e1
                    - row [ref=f13e171]:
                      - cell "Select Paged Haulage 5 Paged27fc76e1" [ref=f13e172]:
                        - generic [ref=f13e175]:
                          - radio "Select Paged Haulage 5 Paged27fc76e1" [ref=f13e176] [cursor=pointer]
                          - generic [ref=f13e177] [cursor=pointer]: Select Paged Haulage 5 Paged27fc76e1
                      - cell [ref=f13e179]:
                        - text: Paged Haulage 5
                        - strong [ref=f13e180]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e181]
                      - cell "NI/TA/CROSS/0001" [ref=f13e182]
                      - cell "Commercial" [ref=f13e183]
                      - cell [ref=f13e184]:
                        - strong [ref=f13e185]: New
                      - cell [ref=f13e186]:
                        - link "View details Paged Haulage 5 Paged27fc76e1" [ref=f13e187] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec5e?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e188]: Paged Haulage 5 Paged27fc76e1
                    - row [ref=f13e189]:
                      - cell "Select Paged Haulage 4 Paged27fc76e1" [ref=f13e190]:
                        - generic [ref=f13e193]:
                          - radio "Select Paged Haulage 4 Paged27fc76e1" [ref=f13e194] [cursor=pointer]
                          - generic [ref=f13e195] [cursor=pointer]: Select Paged Haulage 4 Paged27fc76e1
                      - cell [ref=f13e197]:
                        - text: Paged Haulage 4
                        - strong [ref=f13e198]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e199]
                      - cell "NI/TA/CROSS/0001" [ref=f13e200]
                      - cell "Commercial" [ref=f13e201]
                      - cell [ref=f13e202]:
                        - strong [ref=f13e203]: New
                      - cell [ref=f13e204]:
                        - link "View details Paged Haulage 4 Paged27fc76e1" [ref=f13e205] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec5d?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e206]: Paged Haulage 4 Paged27fc76e1
                    - row [ref=f13e207]:
                      - cell "Select Paged Haulage 3 Paged27fc76e1" [ref=f13e208]:
                        - generic [ref=f13e211]:
                          - radio "Select Paged Haulage 3 Paged27fc76e1" [ref=f13e212] [cursor=pointer]
                          - generic [ref=f13e213] [cursor=pointer]: Select Paged Haulage 3 Paged27fc76e1
                      - cell [ref=f13e215]:
                        - text: Paged Haulage 3
                        - strong [ref=f13e216]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e217]
                      - cell "NI/TA/CROSS/0001" [ref=f13e218]
                      - cell "Commercial" [ref=f13e219]
                      - cell [ref=f13e220]:
                        - strong [ref=f13e221]: New
                      - cell [ref=f13e222]:
                        - link "View details Paged Haulage 3 Paged27fc76e1" [ref=f13e223] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec5c?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e224]: Paged Haulage 3 Paged27fc76e1
                    - row [ref=f13e225]:
                      - cell "Select Paged Haulage 2 Paged27fc76e1" [ref=f13e226]:
                        - generic [ref=f13e229]:
                          - radio "Select Paged Haulage 2 Paged27fc76e1" [ref=f13e230] [cursor=pointer]
                          - generic [ref=f13e231] [cursor=pointer]: Select Paged Haulage 2 Paged27fc76e1
                      - cell [ref=f13e233]:
                        - text: Paged Haulage 2
                        - strong [ref=f13e234]: Paged27fc76e1
                      - cell "7 Dockside Way, Belfast, BT1 1AA, Northern Ireland" [ref=f13e235]
                      - cell "NI/TA/CROSS/0001" [ref=f13e236]
                      - cell "Commercial" [ref=f13e237]
                      - cell [ref=f13e238]:
                        - strong [ref=f13e239]: New
                      - cell [ref=f13e240]:
                        - link "View details Paged Haulage 2 Paged27fc76e1" [ref=f13e241] [cursor=pointer]:
                          - /url: http://localhost:3002/address-book/transporter/6b12dfd714d37e75b411ec5b?return=%2Flive-animals%2Fnotifications%2FGBN-AG-26-Y5SM7W%2Ftransporters%3Ffrom%3Doverview
                          - text: View details
                          - generic [ref=f13e242]: Paged Haulage 2 Paged27fc76e1
              - navigation "Pagination" [ref=f13e243]:
                - list [ref=f13e244]:
                  - listitem [ref=f13e245]:
                    - link "Page 1" [ref=f13e246] [cursor=pointer]:
                      - /url: /live-animals/notifications/GBN-AG-26-Y5SM7W/transporters?search=Paged27fc76e1&from=overview
                      - text: "1"
                  - listitem [ref=f13e247]:
                    - link "Page 2" [ref=f13e248] [cursor=pointer]:
                      - /url: /live-animals/notifications/GBN-AG-26-Y5SM7W/transporters?search=Paged27fc76e1&page=2&from=overview
                      - text: "2"
                - link "Next" [ref=f13e250] [cursor=pointer]:
                  - /url: /live-animals/notifications/GBN-AG-26-Y5SM7W/transporters?search=Paged27fc76e1&page=2&from=overview
          - generic [ref=f13e254]:
            - button "Save and continue" [ref=f13e255] [cursor=pointer]
            - button "Save and return to overview" [ref=f13e256] [cursor=pointer]
          - paragraph [ref=f13e257]:
            - link "Cancel and return to overview" [ref=f13e258] [cursor=pointer]:
              - /url: /live-animals/notifications/GBN-AG-26-Y5SM7W
  - contentinfo [ref=f13e259]:
    - generic [ref=f13e272]:
      - generic [ref=f13e273]:
        - heading "Support links" [level=2] [ref=f13e274]
        - list [ref=f13e275]:
          - listitem [ref=f13e276]:
            - link "Privacy" [ref=f13e277] [cursor=pointer]:
              - /url: https://www.gov.uk/help/privacy-notice
          - listitem [ref=f13e278]:
            - link "Cookies" [ref=f13e279] [cursor=pointer]:
              - /url: https://www.gov.uk/help/cookies
          - listitem [ref=f13e280]:
            - link "Accessibility statement" [ref=f13e281] [cursor=pointer]:
              - /url: https://www.gov.uk/help/accessibility-statement
        - generic [ref=f13e284]:
          - text: All content is available under the
          - link "Open Government Licence v3.0" [ref=f13e285] [cursor=pointer]:
            - /url: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
          - text: ", except where otherwise stated"
      - link "© Crown copyright" [ref=f13e287] [cursor=pointer]:
        - /url: https://www.nationalarchives.gov.uk/information-management/re-using-public-sector-information/uk-government-licensing-framework/crown-copyright/
```

# Test source

```ts
  127 | 
  128 |     await expect(animalsPages.transporter.listedTransporters).toHaveCount(1);
  129 |     await expect(animalsPages.transporter.transporter(PRIVATE_TRANSPORTER)).toBeVisible();
  130 |     await expect(animalsPages.transporter.searchBox).toHaveValue('aberdeen');
  131 |   });
  132 | });
  133 | 
  134 | test.describe('Transporter list paging', { tag: '@duplicated-in-frontend' }, () => {
  135 |   test('shows the first eight transporters with pagination, and the rest on the next page without reloading', async ({
  136 |     addressBookApi,
  137 |     animalsJourney,
  138 |     animalsPages,
  139 |     pages,
  140 |   }) => {
  141 |     const { transporter } = animalsPages;
  142 |     const token = await addTransportersPastOnePage(addressBookApi);
  143 |     await animalsJourney.toTransporter();
  144 |     await pages.page.evaluate(() => {
  145 |       (window as MarkedWindow).__noReloadMarker = true;
  146 |     });
  147 | 
  148 |     await transporter.searchBox.fill(token);
  149 | 
  150 |     await expect(transporter.listedTransporters).toHaveCount(TRANSPORTERS_A_PAGE);
  151 |     await expect(transporter.pagination).toBeVisible();
  152 |     await expect(transporter.previousPageLink).toHaveCount(0);
  153 | 
  154 |     await transporter.nextPageLink.click();
  155 | 
  156 |     await expect(transporter.listedTransporters).toHaveCount(1);
  157 |     await expect(transporter.previousPageLink).toBeVisible();
  158 |     await expect(transporter.nextPageLink).toHaveCount(0);
  159 |     expect(await pages.page.evaluate(() => (window as MarkedWindow).__noReloadMarker)).toBe(true);
  160 | 
  161 |     await transporter.previousPageLink.click();
  162 | 
  163 |     await expect(transporter.listedTransporters).toHaveCount(TRANSPORTERS_A_PAGE);
  164 |   });
  165 | 
  166 |   test('searches the transporters on every page and shows no paging links when eight or fewer match', async ({
  167 |     addressBookApi,
  168 |     animalsJourney,
  169 |     animalsPages,
  170 |   }) => {
  171 |     await addTransportersPastOnePage(addressBookApi);
  172 |     await animalsJourney.toTransporter();
  173 | 
  174 |     await animalsPages.transporter.searchBox.fill('finnish');
  175 | 
  176 |     await expect(animalsPages.transporter.listedTransporters).toHaveCount(1);
  177 |     await expect(animalsPages.transporter.transporter(LAST_SHIPPED_TRANSPORTER)).toBeVisible();
  178 |     await expect(animalsPages.transporter.pagination).toHaveCount(0);
  179 |   });
  180 | 
  181 |   test('starts a search at the first page after the trader has paged on', async ({ addressBookApi, animalsJourney, animalsPages }) => {
  182 |     const { transporter } = animalsPages;
  183 |     const token = await addTransportersPastOnePage(addressBookApi);
  184 |     await animalsJourney.toTransporter();
  185 |     await transporter.nextPageLink.click();
  186 |     await expect(transporter.previousPageLink).toBeVisible();
  187 | 
  188 |     await transporter.searchBox.fill(token);
  189 | 
  190 |     await expect(transporter.listedTransporters).toHaveCount(TRANSPORTERS_A_PAGE);
  191 |     await expect(transporter.previousPageLink).toHaveCount(0);
  192 |     await expect(transporter.nextPageLink).toBeVisible();
  193 |   });
  194 | 
  195 |   test('saves a transporter ticked on the first page after the trader has moved to the next page', async ({
  196 |     addressBookApi,
  197 |     animalsJourney,
  198 |     animalsPages,
  199 |   }) => {
  200 |     const { transporter } = animalsPages;
  201 |     const token = await addTransportersPastOnePage(addressBookApi);
  202 |     await animalsJourney.toTransporter();
  203 |     await transporter.searchBox.fill(token);
  204 |     await expect(transporter.listedTransporters).toHaveCount(TRANSPORTERS_A_PAGE);
  205 |     const chosenName = (await transporter.listedTransporterNames.first().innerText()).trim();
  206 |     await transporter.transporter(chosenName).check();
  207 | 
  208 |     await transporter.nextPageLink.click();
  209 |     await expect(transporter.previousPageLink).toBeVisible();
  210 |     await transporter.saveAndReturnToOverview.click();
  211 |     await expect(animalsPages.overview.heading).toBeVisible();
  212 | 
  213 |     await animalsJourney.openTransporterFromOverview();
  214 |     await expect(transporter.transporter(chosenName)).toBeChecked();
  215 |   });
  216 | 
  217 |   test('opens on the page holding the transporter already saved, with its radio checked', async ({
  218 |     addressBookApi,
  219 |     animalsJourney,
  220 |     animalsPages,
  221 |   }) => {
  222 |     const { transporter } = animalsPages;
  223 |     const token = await addTransportersPastOnePage(addressBookApi);
  224 |     await animalsJourney.toTransporter();
  225 |     await transporter.searchBox.fill(token);
  226 |     await transporter.nextPageLink.click();
> 227 |     await expect(transporter.listedTransporters).toHaveCount(1);
      |                                                  ^ Error: expect(locator).toHaveCount(expected) failed
  228 |     const nameOnLaterPage = (await transporter.listedTransporterNames.first().innerText()).trim();
  229 |     await transporter.transporter(nameOnLaterPage).check();
  230 |     await transporter.saveAndReturnToOverview.click();
  231 |     await expect(animalsPages.overview.heading).toBeVisible();
  232 | 
  233 |     await animalsJourney.openTransporterFromOverview();
  234 | 
  235 |     await expect(transporter.previousPageLink).toBeVisible();
  236 |     await expect(transporter.transporter(nameOnLaterPage)).toBeChecked();
  237 |   });
  238 | });
  239 | 
  240 | test.describe('Transporter list paging without JavaScript', { tag: '@duplicated-in-frontend' }, () => {
  241 |   test.use({ javaScriptEnabled: false });
  242 | 
  243 |   test('moves to the next page of a search on the server', async ({ addressBookApi, animalsJourney, animalsPages, pages }) => {
  244 |     const { transporter } = animalsPages;
  245 |     const token = await addTransportersPastOnePage(addressBookApi);
  246 |     await animalsJourney.toTransporter();
  247 |     await transporter.searchBox.fill(token);
  248 |     await transporter.searchButton.click();
  249 |     await expect(transporter.listedTransporters).toHaveCount(TRANSPORTERS_A_PAGE);
  250 | 
  251 |     await transporter.nextPageLink.click();
  252 | 
  253 |     await expect(pages.page).toHaveURL(/page=2/);
  254 |     await expect(transporter.searchBox).toHaveValue(token);
  255 |     await expect(transporter.listedTransporters).toHaveCount(1);
  256 |     await expect(transporter.previousPageLink).toBeVisible();
  257 |   });
  258 | });
  259 | 
```