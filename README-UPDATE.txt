V15.0.46 · Quarter countdown layout and Management Center header.
V15.0.46 · Activity and Management in Centers. Use the official checklist selector for FI progress. Check Activity for List verification.
V15.0.46 Management Center and predictive alerts
Use the Management Center footer button. The separate viewer package is for B7 manager workstations only. It has no operations interface or List write functions. Use an approved Microsoft account with read-only List access. Sites.Read.All may need administrator consent. This viewer reads the configured B7 list including any test tools on that list. Confirm the dataset before sharing. The full application still supports editing.
The viewer checks every 10 seconds while visible and on return. Last read is the time of successful retrieval. Missing or 24/48 hour old tool status notes are flagged separately. A local view reads only the saved browser snapshot. No shared records are published from the viewer.
System alerts use the planned power down date and packing allowance (5 days Regera/Celestiq, 3 otherwise). Critical NC, overdue power down, forecast crossing quarter close and other schedule risks can trigger alerts. Select a banner for details. Activity Center > Alerts records observed transitions per session. Projection includes shipped tools and open tools forecast by quarter end. TBD forecasts are excluded. Estimates are planning aids.


FI COMMAND CENTER V15.0.46
Apply the update over V15.0.45 only, or extract the full installation into a new folder. Stop the old server first.
Run START-COMMAND-CENTER.bat. Use the same browser profile and localhost address for existing B7 data.
Switch buildings using the shields beside the center panel. B7 is on the left and B5 on the right. Silver marks the selected building. Finish editing first.
B5 starts empty. Choose B5 SETUP, save each tool type and its models and FI checklist, then use Administration Center > Tool Photos. Add a tool from Live Operations or Quarter Summary > Tools.
B5 uses local browser storage only. Clearing site data removes local records. B7 Microsoft List is unchanged.
FI and micro schedule use the selected type's route. Blank routes copy the standard checklist. Review B7-based defaults including packing durations, deadlines and intelligence rules before relying on forecasts for B5.

V15.0.7 — Administration Center > Team Theme. Select Raiders, Lakers, Dodgers or LA Galaxy. The choice is saved on this browser for B7 and B5. Select Raiders to restore the original palette. The three new logo illustrations are generated artwork. Signal meanings, building switches, tool photos and saved records are unchanged.

V15.0.8 — Options and Ship Kit
Open a tool and click Select from catalog. Search by part number or description, check multiple items, adjust quantities and click Add selected. In Update Command Center, use Save Updates to commit the draft.
Items from existing tools appear automatically with quantity 1. To preload more, open Load a list from Excel. Paste part number, description and optional quantity in adjacent columns, or paste a single column of descriptions. Use text format for leading zeros. Save to catalog, then select items. Matching part numbers update catalog defaults only.
Imported lists are local to this browser, building, dataset and tracker. Keep the spreadsheet for other PCs. Clearing browser data removes imported lists. Adding items uses normal tracker saving.
V15.0.9 — Tool cards and System Intelligence
Lead notes move below Tool Information. The horizontal signal opens tool status. Edit handoff and power down dates in Update Tool Status. The FI Cycle Time bar shows handoff. Select Remaining Activities for dated steps and handoffs. EST dates use calendar days, evenly spaced FI steps, the configured cycle target (otherwise 25 days), and 3 packing days or 5 for Regera/Celestiq. PLAN dates are scheduled, TBD dates are unavailable. Forecasts do not overwrite tool data.

V15.0.10 — The signal tower replaces duplicate priority and alias badges. Select the horizontal tower's rank to edit priority or the alias to open the tool editor. Lead Notes has more space. Completed packing tiles are silver throughout.

V15.0.11 — Live Operations and verification
Back up the installation and export your records before upgrading. Close the old server. Extract the update over the existing files or unzip the full version to a new folder. Keep the same browser profile and server address.

Select System Assessment to review exceptions. Use Update System Intelligence to enter recorded dates and handoffs. Use Verify Tools in All Tools for the fleet check. A shipped tool can have 100% operational progress with outstanding record checks. Shipped status alone no longer supplies dates or completes handoff tiles. Review older dates that earlier releases may have filled in automatically. Historical records are not rewritten by this update.
FI cycle measures calendar days from FI handoff to power down. Packing runs from power down to confirmed shipment. Early or late compares the actual date to the current scheduled ship date. Missing information stays unknown. Final micro schedule and lead/admin percentages reflect the last recorded values.
Tool Badges counts applicable tasks with completion states, including verified options and ship kits. It excludes equipment configuration, tracking summaries and not-required items. Silver indicates completed, gray indicates progress, muted means not required and a white outline calls for review. The counter does not change operational progress. Latest System Status shows the author and time for new status text changes when available.
Administration Center > Master Catalogs holds separate Options and Ship Kit lists per browser, dataset and building. Copy from Excel as tab-separated Part Number, Description, Quantity and optional Tool Type. Use text formatting for leading zeros. Separate multiple types or models with commas. All applies to every tool. Save List replaces that master list only. Keep your spreadsheet as a backup. The picker also includes previously entered items. Select visible master items selects the filtered master entries before you review quantities and add them. No company parts are preloaded.

V15.0.12 — B7 startup, Live Operations and presentation
Run START-COMMAND-CENTER.bat and use http://localhost:5500/ in the same browser profile. B7 attempts to restore Microsoft sign-in and connect to the List. An intentional sign-out or local-mode selection remains local. Click KLA to re-enable connection. Microsoft may still require you to complete sign-in or MFA. B5 and file-only use remain local.
The status header uses the recorded update time in your local time zone. Hover over it for the author. No timestamps are invented. System Intelligence shows three tiles and the overall progress bar. Select Assessment & Tasks for the complete list of checks. Select Update System Intelligence to edit.

V15.0.13 — Direct editing
Select a section heading to edit. The photo opens the tool editor. The status and notes panels open their own editors. Use System Assessment for the dated list and the System Intelligence heading for its editor. Update Command Center remains in the top navigation.

V15.0.14 — Overall progress and forecasts
Use Single or Stacked wide banners in Live Operations and presentation for the top meter. Classic and compact tower arrangements retain progress below the columns.
The bar still uses the configured FI and packing weights. Before shipment, a check indicates a recorded milestone, a solid circle an active phase and an open circle an unconfirmed milestone. Missing FI handoff and power-down dates remain unconfirmed even after shipment. Hover over the bar for its breakdown.
System Assessment opens remaining activities and date checks. Forecasts are estimates. They do not change scheduled dates, quarters or priorities.
Administration Center > Tool Badge Display selects All, Active or Pending. The badge count cycles views. The Tool Badges title still opens editing.

V15.0.15 — Overall Progress
The five stages have a solid black background. Shipped tools show all five check marks, even when dates are missing. Packing / Shipping and System Assessment still show the underlying records. No dates or handoffs are added by this display change.

V15.0.16: standardized 1600x900 black-background WebP tool defaults. Existing custom photo overrides remain. C300 uses a reference-based render; other images use original equipment photography. Family fallback for Celestiq uses R915.

V15.0.17 — Tool photos and milestone contrast
Default tool images use individually fitted frames on black. The original V15.0.16 WebP photos are preserved. Model-specific photos take priority over family defaults. Existing custom photos still override defaults and keep any background within the uploaded image. B5 keeps its own photo setup.
Gray indicates pending or active. Black with a white check mark indicates completed. Shipment checks every stage. This does not write any historical dates.

V15.0.18 — Sequential overall progress
Entering FI checks FI Handoff. Reaching Power Down or Packing checks the first three milestones. Packing remains active until all applicable handoffs are complete. Shipped checks all five. Earlier checks can be inferred from the tool stage. Dates, individual handoffs and the weighted percentage remain unchanged. System Assessment still flags missing records.

V15.0.19 — Live Operations and Tool Card presentation
Latest System Status matches the height of Lead Notes / Reminders and uses the Status Center entry format. Its heading retains the timestamp. Click the section to edit. Long entries scroll within the section. Ship Countdown and FI Tool Progress share the extra space.

V15.0.20 — Banner alignment, progress fill and tool badges
Full-width single-row banners follow the three card columns. Choose Silver or Match Signal Tower beside the layout selectors in Administration. This preference is saved in this browser.
FACTD has independent storage. Power-down records remain in the tool workflow. Postmag is automatic except for Vanquish and Zephyr. CCL is for Intel and Cal Chips for Regera and Celestiq. Save customer or type changes before editing newly applicable badges.

V15.0.21 — Recessed horizontal signal tower
Brushed metal housing, illuminated nameplate and textured signal lens. Priority and alias remain separately clickable. Removed redundant borders from the controls and overall meter. No changes to progress calculations.

V15.0.22 — Steel and glass signal tower
The horizontal banner uses a shared steel housing and a dynamically illuminated lens. Preserve the assets folder when installing. Priority, alias, tool status and Administration lighting controls remain live.

V15.0.23 — System Intelligence
Single and stacked full-width cards group the signal and gauge under one clickable heading. The lower panels align with the three columns. Active milestones light silver, completed are black and pending are grey. Existing settings and records are preserved.

V15.0.24 — Matching panel frames and a clearer priority display
The full-width System Intelligence, Tool Information and lower panels share a common rim, title height and inset. The priority and alias window has a dark face without the top highlight. All status and editing logic remains unchanged.

V15.0.25 — Square signal housing and recessed gauge
Straight metal rails, inset glass and automatic dark text on white lamps. The wide display retains the selected progress fill and has taller milestone windows. No data migration or changes to progress calculations.

V15.0.26 — Live Operations
Select Overall Progress to see weighted contributions, milestone status and recorded handoffs. Early handoffs count when Packing starts. Select the badge count to filter tracked work. Lead/Admin and reminder badges have no weight. Overdue and projected dates use the committed ship plan. Changes to the card do not rewrite tool records.

V15.0.27 — Live Operations
Select any of the three group badges to review all its selections. Use Save & Close once for the group. N/A items are excluded. The five trackers and lamp hours open separately. Group counts do not change overall progress.

V15.0.28 — Live Operations
Packing and Shipping aligns with Lead Notes and Latest System Status. Group badges show progress and a warning for Ironman failures or open NCs. Select a group to review or edit all entries. The badge filter changes hover details only.

V15.0.29 — Live Operations
Black insets for Tool Badges and the signal tower. Shared bold section headings. Latest System Status uses the daily email layout.

V15.0.30 — Live Operations
System Intelligence uses one black inset with even gaps. Tool Information labels and values each share a fitted font across the ten badges.

V15.0.31 — Live Operations
Overdue countdown compares the plan with the forecast. Open System Assessment for prioritized checks and tasks with tool driver and dates. The FI cycle bar turns amber at 85% while running and red above target. Active status updates older than 48 hours are flagged. Early handoffs are retained without starting Packing. Click Overall Progress for the calculation. Local mode remains local.

V15.0.32 — Live Operations
Unified outlined panel for full-width layouts A and B. Select the photo to enlarge it or reach tool editing, checklist and badge controls. Select Latest System Status heading for saved status snapshots and its text to edit. Amber dates are due today and red dates are overdue. Administration now has dedicated category buttons and a shared navigation style.

V15.0.33 — Tool Card Presentation
Tool Card Presentation fixes the width of FI Progress, Micro Schedule, Lead / Admin and FI Cycle Time. Existing progress calculations and records are unchanged.

V15.0.34 — All Tools and Hybrid Presentation
Mini cards use the live signal tower, overall progress and five milestones. Select the progress bar on All Tools or on the active Hybrid card to view the calculation. Side cards select the tool.

V15.0.35 — Silver headings, navigation states and tool card shortcuts
Administration Center > Tool Badges > Tool badge completion settings. Rules apply to this browser and building only. Save a choice for each badge. Restore defaults resets just these rules. POD defaults to Started. Inapplicable badges stay excluded and open NCs block closure.
Click a FI or Lead / Admin title for quick edit and the bar for its checklist. The tower opens System Intelligence. Ship Countdown opens the tool schedule. The status title opens history and Status Center, the body edits the latest entry. The photo opens the enlarged image with Edit Tool. Badge completion is independent of overall progress.

V15.0.36 — Update Command Center > Tool Badges
All three groups include applicable dropdowns, CA Source and STR. Fixed requirements and exemptions follow the selected customer and type. Use the tracker buttons for options, ship kit, wafer counts and equipment. Apply to Draft keeps equipment changes with this tool until Save Updates. Cancel discards the draft. The footer and dropdown contrast have been updated.

V15.0.37 — Full-screen Tool Badge Dashboard
Click the Live Operations or Presentation tool photo. Select badges to edit, then Save and Close. Close or Escape discards edits after confirmation. Automatic fields follow the tool requirements. Use Enlarge Tool Photo for the original image. Trackers open separately after badge changes are saved.

V15.0.38 — Administration Center > Rotation / Presentation
Set Live Operations, Presentation Tool Card, Quarter Summary and Hybrid durations in whole seconds (1 to 3600). Live Operations allows individual UTID overrides. Clear an override to restore the global live interval. Click Save Rotation Settings. Defaults are 8, 20, 15 and 8 seconds respectively. Existing presentation times are retained.

V15.0.39 — Full-screen badge dashboard
Uses Live Operations signal graphics and adapts to the available browser height. Smaller windows retain vertical scrolling for access to all badges.

V15.0.40 — Tool Badge Dashboard navigation
Previous and Next wrap around. Jump by alias or UTID. Left and right keys navigate outside dropdowns. Save and Next commits the current tool before switching. If shared verification fails, remain on the tool and check sync. Close returns to the selected card.

V15.0.41 — Shared section frames and milestone indicators
Full-width silver titles and black section bodies. Overall Progress shows silver completed steps, white active steps and black pending steps.

V15.0.44 — Morning Meeting and progress checkboxes
Flush section frames for titles with controls. Packing-style indicators for Overall Progress.

V15.0.46 — Activity Center and background sync
Click the center footer for activity or KLA for connection controls. Set workstation names per browser. Use one tab per workstation. Pending edits require the original account, List and browser profile. Keep local storage intact. Recent verified summaries share workstation presence. Full activity history including field values is kept locally in IndexedDB. Exported log files may include sensitive data. Manual conflict review required. Progress defaults to 5,75,5,10,5.
