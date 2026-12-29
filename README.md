# Time Zone Scheduler by Buildiful®

Find a time that works across time zones. Compare local dates and times, identify shared preferred hours, plan New Year's celebrations, and export a proposed event.

## Run locally

From this directory:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/. No installation, API keys, or backend are required. Publish the contents of this directory at the root of a GitHub Pages repository, including `.nojekyll`. The intended public path is https://buildiful.github.io/time-zone-scheduler/.

## Use

1. Select a reference zone, date, time, and event duration.
2. Add or remove time zones and expand each location's preferred hours to adjust them.
3. Use the shared availability strip or slider to select a time. **Find a time** selects the next matching half-hour start on the selected reference date, wrapping to the first matching start if needed.
4. Copy the proposal or save an .ics calendar event. The event contains a UTC start/end and can be imported into a calendar that supports iCalendar.
5. Open New Year's Eve to compare local midnight arrivals in the reference zone.

Preferred hours repeat every day. Overnight availability is supported; an equal start and end means all day. The location strips show half-hour periods fully inside preferred hours, and the shared strip shows start times that fit the entire event duration. A manually entered time may use any minute. Repeated local times have an occurrence selector; nonexistent wall times are rejected. Event dates from 2000 through 2099 are supported. Time-zone data is supplied by the browser and local rules may change. The scheduler is not a booking or invitation service.

## Architecture

- `js/engine.mjs`: pure time-zone conversion, date boundaries, DST ambiguity, availability checks, calendar export. No DOM or external network dependencies; import the individual functions in other ES-module projects.
- `js/zones.mjs`: browser-supported IANA zones, curated city aliases and presets.
- `js/app.mjs`: DOM rendering, interaction, local settings, clipboard and downloads.
- `styles.css`, `js/theme.js`: shared shell and theme.
- `scheduler.css`: responsive scheduler styles.
- `js/buildiful-analytics.js`: privacy-aware analytics module v2.1.0, unchanged.

The application uses minute-level availability checks and a half-hour candidate grid. Browser time-zone data is the only scheduling data source. The local preferences store the selected zones, reference zone, preferred hours, and duration (not the exact proposed time).

## Test

```sh
node --test tests/engine.test.mjs
```

Use a modern browser with JavaScript enabled. Test time selection, responsive layout, theme persistence, and calendar import before publishing. See [Privacy](privacy.html) for the analytics and local storage policy, and [ANALYTICS.md](ANALYTICS.md) for analytics deployment checks.

## License

MIT for source code; official branding is excluded. See LICENSE and TRADEMARKS.md.
