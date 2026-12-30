V15.0.70 FULL RELEASE
Quarter Summary photo key: blue P = Packing, red X = Shipped, gray dash = Not in FI, clear photo = In FI. Applies to Quarter Summary, saved quarter snapshots and Hybrid presentation. No data migration or manual marker entry.
Management Overview now shows remaining tools, time and shipment risk. Select the risk count to include late and unknown forecasts. Shipping Schedule shows the forecast breakdown.
Use the upper left menu or footer to switch centers. The upper right shows the active management page. Background scrolling is locked while Management Center is open. Tool Details combines shipping and readiness, moves Driver to Tool Information and keeps checklist and micro schedule under Latest System Status.
FI cycle summaries are split by family in both centers and the quarter report. Set targets in Administration Center > Data Manager > Quarter / Cycle. Existing positive tool-type overrides win. Zero inherits the family target. Unset family targets default to 25 days. No new targets have been assumed.
Includes the prior automatic lamp alerts and shared tool controls.
Extract the entire ZIP to a new folder. Close the old launcher after preserving unsaved edits. Run START-COMMAND-CENTER.bat with Python 3 installed. Keep the same Edge profile and localhost:5500. No installer or previous version needed. This package contains application files only.

TOOL ROTATION
Previous, tool selection, PLAY or PAUSE, and Next are available for multi-tool navigation. Live Operations, Tool Details, Tool Badges, Visual Editor previews and the archived tool viewer use the Live Operations interval (8 seconds by default). Presentation keeps its configured timing and sequence. Tool selectors follow each view’s own roster. Visual Editor playback is available in the saved multi-tool preview. Save edits before rotating. Manual selection pauses rotation.

QUARTER / CYCLE AND TOOL NAVIGATION
Either Save Plan & Targets button writes the displayed quarter count and all tool-type targets together. Zero is an explicit value. A previous single planned count belongs to the active quarter. Verify shared changes in Activity Center. Local confirmation alone does not confirm a Microsoft List write.
Choose Tool X of Y to search the current tool list. Arrow keys navigate results. Enter selects a tool and pauses live rotation. The separate play button resumes it.

MANAGEMENT CENTER
The embedded view follows the Operations header dimensions. Exit Management Center stays below the scrolling area. In a standalone view Exit opens the current building in the Command Center. Live Operations shows PLAY or PAUSE.
Select the opposite building badge to change buildings while retaining the page and quarter. Tool selection and filters reset. B5 records are browser-local.
Cycle Time shows the selected quarter. FI runs from handoff to recorded power down, using elapsed calendar days. Open cycles use today or quarter end for archived snapshots. Completed averages and target attainment exclude open cycles and missing or invalid dates. Targets follow Live Operations, with 25 days when no system target is configured. Select a tool to review its details.
Choose Management Center from the footer. Overview includes risk and status freshness filters. Select a tool to inspect progress, notes, readiness and actions. Shipping Schedule groups shipments by Monday and includes a next-quarter toggle when records exist.
Administration Center > Command Center Brain Settings > Management status freshness. Default due after 24 hours and overdue after 48 hours since the recorded status timestamp. Skipped days use the browser calendar. No timestamp counts as No update. Status freshness does not change operational severity. Compare the connection banner for the age of the List read. Archived records are snapshots.
Share is in Management Center and Share Management Link is in the Operations Center menu. A local link requires the local server. B5 and local/test data stay in the original browser. GitHub Pages B7 preview uses sample records only.

INTERNAL HOSTING FOR IT
No internal site is provisioned. For direct B7 management links, deploy management.html, redirect.html, js/management.js, js/share61.js, js/fit63.js, css/management.css and assets on approved internal HTTPS hosting. Set managementBase61 at the top of js/share61.js to the full internal management.html URL on both the hosted site and each distributing workstation. Keep the default empty setting for localhost-only use. Register the exact adjacent redirect.html URL as a SPA redirect and review the existing Microsoft permissions and B7 List access with IT. Enforce read-only manager access at the data source. Test with a manager account before rollout. Share only with intended recipients. Links may contain a tool ID. Never publish production settings or data on public hosting.

Earlier features
Active Quarters includes current commitments, open carryovers and early starts. Choose All Quarters to include future plans. Quarter Summary shows one commitment quarter. Close snapshots reflect available data on first capture.
V15.0.70 GitHub Pages B7 home preview uses built-in sample tools only. Open from Operations. Quarter menus are in the upper right. Live defaults to all quarters.
V15.0.70 · Enlarged badge progress bars with centered counts and percentages.
B7 Ship Kit Center > Select from catalog. Review quantities and model-specific items before adding. Family matching indicates historical use only. Check 0807645-00 and 759527-000 against source records.
B7 Options Center > Select from catalog. 17 part numbers. Revisions are included in descriptions. Confirm ambiguous items when adding. Existing tool rows remain unchanged.
V15.0.70 · Cumulative update for V15.0.46 through .50
Preserve all open edits and export a backup before closing. Never clear browser data. Close old tabs and launcher. Extract over a copy of the existing application folder, replacing files. Launch START-COMMAND-CENTER.bat using the same browser profile and localhost:5500. Use one Operations tab per workstation. Update all workstations before editing. Earlier versions cannot decode all compressed records.
Check the version and original List account. Check Activity for pending edits or conflicts. Compare pending changes before retrying. Verify one real badge change in Activity and on a second laptop before bulk edits. A local save is not List confirmation. If storage still fails keep edits open and save the recovery copy to approved work storage. Recovery exports contain internal data and require manual reconciliation.
Open Management from connected B7 Operations for the read-only display. Exit returns to the signed-in operator. Use standalone management.html for managers with their own authorized read access. B5 remains local only.