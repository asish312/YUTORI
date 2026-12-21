# YUTORI dashboard

[Today](https://asish312.github.io/YUTORI/?view=today) opens with **First Light** on the first visit in a tab. Tap, scroll or press a key to skip. Select the Moon percentage above your intention to replay it. The YUTORI logo opens [Galaxy](https://asish312.github.io/YUTORI/?view=universe).

Look for the coloured trail crossing the sky. It visits each life domain with an observation for the selected day. Hover over a domain or focus it with the keyboard to see its colour. Select it to inspect the records. A missing observation stays unknown.

Under **Settings → Appearance**, choose **Cinematic · First Light** for twilight over the lake or **Natural Sky · Auto** to follow local daylight. Open **Water, wind and performance** to adjust reflections, wind, particles and rendering quality. Turning particles off hides the trails. Turning motion off or enabling reduced motion on your device skips the opening and keeps the scene still.

## Earlier views available by direct link

| View | What to try |
| --- | --- |
| [Garden](https://asish312.github.io/YUTORI/?view=today&world=Garden) | Tap the upper sky for Blue spiral, Solar halo and Confluence. Tap right to advance or left to return. |
| [Canopy](https://asish312.github.io/YUTORI/?view=today&world=Canopy) | The warm center opens Journal. The left branch adds a memory when text capture is available. The right branch opens dated records. |
| [Horizon](https://asish312.github.io/YUTORI/?view=today&world=Horizon) | The sun opens commitments, blossoms open capture and the river opens the week when available. Selecting Natural Sky in settings returns to the simulated lake. |
| [Orbit](https://asish312.github.io/YUTORI/?view=today&world=Orbit) | Tap the planet to open Life domains. Choose an area, then a habit to capture. The weekly path remains available below. |
| [Weave](https://asish312.github.io/YUTORI/?view=today&world=Weave) | Tap the center to change visions. Breathe holds the scene for a four-second inhale and six-second exhale. Life patterns opens dated comparisons. The artwork carries no statistical meaning. |

[Midnight](media/today-desktop.webp) · [Dawn on a phone](media/today-phone.webp) · [Noon](media/today-noon.webp) · [A selected light](media/today-light.webp) · [Valley](media/today-valley.webp) · [Lotus](media/today-lotus.webp) · [Crescent](media/shiva.webp) · [Storm](media/storm.webp) · [Portrait](media/weave-phone.webp)

## The goal map

The 9×9 layout groups the configured activities by dimension. The center uses the active personal goal, then the day’s intention if needed. A recorded cell means an observation exists, including a confirmed miss. The first eight groups surround the center. A selector keeps additional areas available and extra actions appear below the board for the selected group. Small screens show the center and one expanded block. Choose one or two areas to practise for 30 days. Review them weekly and add another when the routine feels comfortable. Changes to goals or group membership belong in [the personal workbook](PERSONAL_GUIDE.md).

## Follow an Orbit light

1. Hover over a moving light or focus it with the keyboard to reveal its name and hold its position. Choose it or use **Activities** for a stationary list. The artwork shows up to six domains at once. Scroll the list sideways for the rest.
2. A light opens a configured area even on a day with no observations. Recorded activity can brighten the paths. Check the entries for actual values. The number of sparks is decorative.
3. Select an activity for capture, its chart for the week, or its book for Journal. **View recent records** opens the domain’s entries in the selected day’s available history. The gateway returns at most 80 recent records. Close the selected light with Escape, the close control or a tap on open sky.
4. Scroll through the week in either direction. Select a date to open records for the exact activity and return to the week or chart or open Life Patterns for 7, 30 or 90 days. A comparison needs four recorded days in each of two adjacent weeks. Missing values stay absent and recorded zero stays visible.
5. Choose **Plan a next step** to edit a proposed title and date before saving.

The optional two-activity comparison uses each date once and discards unpaired dates. At least 21 dates must remain. It splits each series at its own paired median and requires five dates on either side for each series. A difference of at least 20 percentage points in the share above the second median reveals the two counts. Those are display rules, not a significance test. The comparison cannot establish cause.

Journal can show earlier entries and comparable observations alongside them. It pairs numeric values only when both snapshots have the same activity ID and unit. It makes no inference about why they changed.

## Capture without leaving the day

The plus opens Capture. The sun in the dialog toggles a high-contrast list and entry controls. A check saves immediately with a 12-second Undo that excludes the new record through the correction ledger. Named sleep activities in hours or minutes accept a pair of clock times. Check the elapsed value for breaks and daylight-saving changes. Only the reviewed duration is saved.

 Search or Ctrl/Cmd + K finds activities, pages, commitments and history. In the fictional preview, try **Reading 20 min**. The local shortcut checks an exact activity name or alias, a number in range and an optional matching unit. Ambiguous entries never prefill a value. Press Enter to review the first result. Saving always requires an explicit action.

When available, AI drafting is a separate action. Typing in Search or Capture makes no provider request. Review the text before requesting suggestions, then choose which records to approve.

## Sky and time

Appearance defaults to Auto, which uses the device appearance preference and solar elevation. Obsidian and Moonstone are manual choices. The clock uses device time even while viewing older records. The optional whole-degree latitude and longitude stay in browser preferences. Without them the scene uses an illustrative equatorial observer and the current time-zone offset. Solar elevation, lunar altitude and illumination use approximate orbital elements. The projected scene is artistic. Missing observations and confirmed misses never stop the river.

## Rendering and limits

Natural Sky uses local sidereal time and a wide view toward the equator. It approximates the Sun, Moon and the five bright planets. Circular orbits, a synthetic background star field, selected real star groups and the projected galactic plane are an artistic approximation. Moon size and the lighting of the landscape are illustrative. Cloud motion is local and does not represent weather reports. **Settings → Appearance → Horizon** switches to Cinematic Universe. Orbit and Weave are also artistic views.

Canopy uses the device clock to tint a dark tree independently of the date under review. The camera and touch targets share a projection. The trunk brightens briefly after an accepted new observation appears in the same day’s snapshot. Horizon uses a separate dusk landscape with drifting petals and glints along a traced river.

The Natural Sky landscape renderer separates terrain and sky on a cached canvas. Daylight changes the terrain, clouds, shadows and water highlights. Tapping the open lake makes ripples. Petals drift independently around anchored trees. The tree and rock shapes remain still. Wildlife is omitted. Journal lights branches for recorded text activities. Nothing about a missed activity controls the environment.

The renderer honors reduced motion, limits particle counts on small screens and suspends animation in hidden tabs. No data calls occur per animation frame. The weekly view reads history on demand. The private app uses the same Sheets contract and deployment process.

See the [pilot measures](architecture/PRODUCT-PILOT.md) and [product storyline](LIVING_UNIVERSE_JOURNAL.md). Test readability, power use, capture time and perceived usefulness on real devices and owner data before claiming product impact.

## Cross-app review

GrowingTogether’s Our moments already carries the date, author and optional note for a shared experience. A butterfly alone cannot communicate who shared a hard moment or what they wrote. Keep the journal as the direct path. Any future family scene should open the same entry and receive only child-authorized records. The synthetic journal suite checks access, replay and isolation. Separate signed-in accounts still require private staging.

FINORA’s Money River already renders particles along Sankey flows. Keep the existing flow and direct access to the exact amount, category and source row. A second valley would duplicate the chart geometry and would need to enforce the same masking decisions. The companion tests cover evidence, masking and accounting. Hardware and private ledger checks remain open. Defer optional recap films until enough real history exists.

The default public Canopy build uses 1,372,808 bytes of HTML plus 212,782 bytes for the tree and Earth before HTTP compression. The embedded private HTML is 3,826,745 bytes. These file sizes do not establish first interaction time, thermal performance or authenticated hosting feasibility.
