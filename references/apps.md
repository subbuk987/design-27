# Apps: the Desk surface

Load this file for dashboards, web apps, admin panels, internal tools and dense reference pages. Desk users come back every day. Make them fast, not impressed.

## Desk law

These rules beat the rest of this file.
1. **Preselect.** At 1440, open with the top or most urgent group selected. Its detail panel shows message, trace, tags and actions at load. An empty "nothing selected" panel fails the brief.
2. **Fold at 1440 x 900.** Keep the chart, filters, list and detail inside the fold.
3. **Narrow at 390.** Show the list first and mark the top row. On tap, open the detail as a full-height sheet with a back control. Never cover the list on load.
4. **Insight-first H1.** The H1 states the biggest change in the data, for example "Billing retries doubled after the 2.8 deploy". Never use a bare label such as "Issues".
5. **Trend chart.** Every time chart marks the deploy or release events that explain the change, as labelled dashed rules. Show the selected group against the total. Add a one-line takeaway caption and a "Show as table" control.
6. **Chart colour.** Show severity as one hue ramp, dark to light, or as neutral greys. The worst severity is darkest and sits at the base. Adjacent segments differ by 3:1 or more. Use `--accent-focal` only for the selected group or the release marker. Use 2 saturated hues at most.
7. **Error text.** Never truncate the error type. Clamp the message to 2 lines. Put the full text in the `title` attribute and in the detail panel.
8. **Dense content, quiet chrome.** Density comes from rows, numbers and labels. Dim the rail and top bar below the content's contrast. Cut icons, separators and icon tiles. No box in a box.
9. **Data type.** Set tables, lists, filters and panels at 13-14px with `tabular-nums`, so rows stay on 1 line. `body` stays at 16px. One accent, plus state colours.
10. **Selects.** Keep the native `<select>`; add `appearance: base-select` as an enhancement (`craft.md`, section 5).

## 1. App shell

- Use a fixed left rail of 220-248px with a 1px rule. At tablet width, collapse it to 60px icons. On mobile, make it a drawer.
- Use a top bar of 52-56px. Put the breadcrumb on the left. Put the time range, filters and 1 main action on the right.
- Use flat surfaces. Separate areas with 1px rules and a small lightness step. Do not float the rail as a shadowed card.
- Keep the whole layout on `minmax(0, 1fr)` tracks. A long table must scroll inside its own box, not the page.

## 2. Filters bar

- Put filters in one row above the data they change. Show the active filters as removable chips.
- Show the result count next to the filters. Update it with `aria-live="polite"`.
- Keep a "Clear filters" link when one or more filters are on.
- Store filter state in the URL, so a user can share and reload the view.

## 3. Data tables

- Use `font-variant-numeric: tabular-nums` for all numbers.
- Align text to the left. Align numbers to the right. Align the header with its column.
- Make the header sticky: `position: sticky; top: 0`, with a solid background.
- Use 1px row rules and a 3-4% hover tint. Do not stripe and rule at the same time.
- Show status as a small dot plus a word. Never use colour alone.
- Use `<th scope="col">` and `<th scope="row">`. Make sortable headers into `<button>`s and set `aria-sort` on the `<th>`.
- Let users reach row actions by keyboard. Show them on focus, not only on hover.

## 4. KPIs and charts

- Show top numbers as one strip divided by 1px rules, not as a grid of tiles. Use tabular numerals at 1.75-2.25rem with 12px labels.
- Show a change with a sign and a word, for example "+4.2% vs last week". Do not show a coloured arrow alone.
- Give the main chart 65% or more of the width and 280-380px of height.
- Label series directly at the line end. Use a legend only when direct labels do not fit.
- Use 1 accent for the series that matters. Show the other series in neutral greys.
- Make series differ in OKLCH lightness by 0.10 or more, so they survive greyscale.
- Use light horizontal gridlines only, at 8-12% ink.
- Give each chart a text summary or a data table for screen readers.

## 5. Detail panels

- Open a detail panel from the right, beside the list. Keep the list visible, so the user keeps their place.
- Give the panel a heading, a close button and an Escape key path. Return focus to the row that opened it.
- A side sheet may take up to 400 ms to open. Everything else stays under 300 ms (`interaction.md`).

## 6. Forms

- Put the label above the field. Never use a placeholder as the label.
- Set the right `autocomplete` token on personal fields: `name`, `email`, `tel`, `street-address`, `postal-code`.
- Validate on blur or on submit, not on every key press.
- On a failed submit, show an error summary at the top. Link each item to its field. Move focus to the summary.
- Put each field error next to its field. Connect it with `aria-describedby`. Announce it with an `aria-live` region.
- An error says what happened and how to fix it: "Card declined. Try another card." Never "Oops!".
- Name the button by its result: "Save changes", "Invite member". Never "Submit" alone (`no-generic-microcopy`).

```html
<label for="email">Work email</label>
<input id="email" type="email" autocomplete="email" aria-describedby="email-err" required>
<p id="email-err" aria-live="polite"></p>
```

## 7. Empty, loading and error states

Design all three for every data view.
- **Empty:** say what will appear here. Give the first action: "No invoices yet. Create an invoice."
- **Loading:** show skeleton rows with the real row height and column widths. Show a spinner only for waits under 1 second in a small control.
- **Error:** say what failed, keep the user's input, and give a retry button.
- **Partial:** when some data fails, show the rest and mark the missing part.

## 8. Density levels

Offer density as a setting only when users ask for it. Pick one default.

| Level | Row height | Body size | Use |
|---|---|---|---|
| Comfortable | 48-56px | 16px | Admin, settings, first-time users |
| Standard | 40-44px | 13-14px | Most dashboards |
| Compact | 32-36px | 13px | Ops consoles, logs, trading |

Data text inside tables, lists and filters is 13-14px. `body` and reading text stay at 16px (`body-font-floor`). Labels stay at 12px or more. Targets stay at 24px or more (`render-target-size`).

## 9. Keyboard paths

- Every action works by keyboard. Test the path: Tab into the filters, the table, the row actions, the panel and back.
- Show a clear focus ring: `outline: 2px solid var(--accent); outline-offset: 2px` (`require-focus-visible`).
- Give power users shortcuts for the top 3-5 actions. Show them in tooltips and in a `?` help sheet.
- Use `<kbd>` for keys: mono font, 1px border, 2px bottom border.
- Do not animate keyboard focus moves or list selection.

## 10. Dense reference pages

For a shortcut map or quick-reference page:
- Group content into 5-9 clusters. Merge clusters before you shrink the text.
- Give the title bar 10% of the height or less.
- Add `@media print`: dark ink on white, hide screen-only controls, and set `break-inside: avoid` on each cluster.
