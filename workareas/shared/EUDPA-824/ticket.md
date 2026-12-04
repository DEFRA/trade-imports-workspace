# EUDPA-824: Split the list on the Transporter details page into pages of 8

## Metadata
- **Type:** Story
- **Status:** Deskcheck
- **Priority:** Lowest
- **Labels:** CAP-05.3
- **Parent:** EUDPA-119
- **Assignee:** TarunKumar Palisetty

## Description

<p><b>As</b> a trader completing a live animals notification,<br/>
<b>I want</b> the list of transporters on the Transporter details page split into pages,<br/>
<b>So that</b> I can find and choose a transporter without scrolling through a very long list.</p>

<p><b>Description</b><br/>
The Transporter details page shows every transporter on one page. A trader's list can get long, and one page holding all of it is hard to scan and slow to draw.</p>

<p>The list joins two sources in the animals frontend (<tt>partiesFor</tt> in <tt>services/transporters/index.js</tt>). The trader's own transporters come from their address book. The transporters the service ships come from a fixed list (<tt>TRANSPORTER_OPTIONS</tt> in <tt>records.js</tt>). An address-book transporter replaces a shipped one of the same name. Commercial and private transporters share the one list. Because the join happens in the frontend, the frontend has to page the joined list. The address book's own paging cannot do it.</p>

<p><b>Recommendation:</b> page the joined list in the frontend at 8 transporters a page, with the <a href="https://design-system.service.gov.uk/components/pagination/" class="external-link" rel="nofollow noreferrer">GOV.UK pagination component</a>. The address pickers in the same journey have no paging today. 
    <span class="jira-issue-macro resolved" data-jira-key="EUDPA-827" >
                <a href="https://eaflood.atlassian.net/browse/EUDPA-827" class="jira-issue-macro-key issue-link"  title="Party pickers in animals and plants show every saved address on one page" >
            <img class="icon" src="https://eaflood.atlassian.net/rest/api/2/universal_avatar/view/type/issuetype/avatar/10303?size=medium" />
            EUDPA-827
        </a>
                                                    <span class="aui-lozenge aui-lozenge-subtle aui-lozenge-success jira-macro-single-issue-export-pdf">Done</span>
            </span>
 restores it at 8 a page, so share one way of paging with that work: whichever of the two lands second follows the first. 8 matches the design prototype's address book (<a href="https://github.com/defra-design/GB-notification-service/blob/f258a29a839d74f94272b19196adefbf259c825d/app/data/address-book.js#L412" class="external-link" rel="nofollow noreferrer">address-book.js:412</a>) and the INS address book (REQ-INS-ADDR-013).</p>

<p><b>Scope</b></p>
<ul>
	<li>In: paging, searching and choosing on the Transporter details page in <tt>trade-imports-animals-frontend</tt>. The page spec (<tt>openspec/specs/live-animals/journey-pages/transporter/spec.md</tt>) and its tests.</li>
	<li>Out: reading one page at a time from the address book. The frontend still reads every transporter from the address book on each load. That needs its own ticket, because the shipped transporters are joined on in the frontend.</li>
</ul>


<p><ins><b>Acceptance Criteria</b></ins><br/>
<b>Given</b> the trader has more than 8 transporters to choose from<br/>
<b>When</b> the trader opens the Transporter details page<br/>
<b>Then</b> the list shows the first 8, with the GOV.UK pagination component below it<br/>
<b>And</b> the pagination offers "Next", and moving to another page shows the next transporters</p>

<p><b>Given</b> the trader has 8 transporters or fewer to choose from<br/>
<b>When</b> the trader opens the Transporter details page<br/>
<b>Then</b> the list shows them all, with no pagination</p>

<p><b>Given</b> the trader searches the list<br/>
<b>When</b> the results are shown<br/>
<b>Then</b> the search has matched every transporter, not only the page on screen<br/>
<b>And</b> the results start at page 1, paged at 8<br/>
<b>And</b> the pagination links keep the search term</p>

<p><b>Given</b> the trader is on the transporter list with JavaScript on<br/>
<b>When</b> they type into the search box<br/>
<b>Then</b> the list narrows as they type to the transporters matching across every page, not only the page on screen<br/>
<b>And</b> the matches are paged at 8 from page 1, with the pagination updated to match</p>

<p><b>Given</b> the trader has chosen a transporter<br/>
<b>When</b> they move to another page, or search, and then save<br/>
<b>Then</b> the transporter they chose is the one saved</p>

<p><b>Given</b> the notification already has a transporter saved<br/>
<b>When</b> the trader opens the Transporter details page<br/>
<b>Then</b> the list opens at the page holding that transporter, with its radio checked</p>

<p><b>Given</b> the trader has just added a transporter<br/>
<b>When</b> the save lands back on the list<br/>
<b>Then</b> the added transporter is the first row of page 1, checked, under the success banner</p>

<p><b>Given</b> the trader opens the list with a page number below 1, above the last page, or not a number<br/>
<b>When</b> the list is shown<br/>
<b>Then</b> it shows the first page (below 1, not a number) or the last page (above the last)</p>

<ul>
	<li>Paging and search work with JavaScript off.</li>
	<li>The page has no serious or critical accessibility violations with pagination shown.</li>
	<li>A person has agreed the changes to the signed-off transporter page spec, and the changed scenarios carry a new <b>Signed off</b> date.</li>
</ul>


<p><b>Questions for design</b></p>
<ol>
	<li>The prototype's Transporter details page has no pagination (<a href="https://github.com/defra-design/GB-notification-service/blob/f258a29a839d74f94272b19196adefbf259c825d/app/views/transporter.html#L125" class="external-link" rel="nofollow noreferrer">transporter.html:125</a>), and its sample data holds only 8 transporters. Should the prototype add pagination, and is 8 a page right?</li>
	<li>Should the list show a range line, such as "Showing 1 to 8 of 23", as the INS address book does?</li>
</ol>


<div class="panel" style="background-color: #deebff;border-width: 1px;"><div class="panelContent" style="background-color: #deebff;">
<p><b>Tech Notes</b></p>
<ul>
	<li>The page is signed off (<tt>maturity: 'agreed'</tt> on <tt>transportersPage</tt>). This changes two of its signed-off scenarios, which a person must agree: SCN-TRANSPORTER-002-C (narrows as the trader types, with no reload) and SCN-TRANSPORTER-002-D (a chosen transporter stays chosen when filtered out of view).</li>
	<li>The browser filter (<tt>client/javascripts/components/transporter-filter.js</tt>) hides rows on the page, so as it stands it would only search the page on screen. To narrow across every page as the trader types, it needs every transporter to search: either the page carries the whole list and the browser pages it, or the filter asks the server for each new term.</li>
	<li>The server already narrows the list on a search (<tt>matchingTransporters</tt> in <tt>transporters/rows.js</tt>). Page after narrowing.</li>
	<li>The chosen transporter is carried in a hidden <tt>selected</tt> input. 
    <span class="jira-issue-macro resolved" data-jira-key="EUDPA-827" >
                <a href="https://eaflood.atlassian.net/browse/EUDPA-827" class="jira-issue-macro-key issue-link"  title="Party pickers in animals and plants show every saved address on one page" >
            <img class="icon" src="https://eaflood.atlassian.net/rest/api/2/universal_avatar/view/type/issuetype/avatar/10303?size=medium" />
            EUDPA-827
        </a>
                                                    <span class="aui-lozenge aui-lozenge-subtle aui-lozenge-success jira-macro-single-issue-export-pdf">Done</span>
            </span>
 carries the chosen address across pages in the address pickers, and this should carry the chosen transporter the same way.</li>
</ul>
</div></div>

## Acceptance Criteria

<!-- Extract from description above - look for "AC:", "Acceptance Criteria:", numbered lists, Given/When/Then -->

## Comments (0)



## Confluence References


