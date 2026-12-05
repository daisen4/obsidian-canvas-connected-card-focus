# Canvas Connected Card Focus

Highlight selected cards, directly connected cards, and connecting lines and arrows in Obsidian Canvas. Adjust their strengths independently without changing card content, layout, sizes, saved colors, or connections.

## Status and compatibility

This plugin is listed in the Obsidian community directory. Validated on macOS with Obsidian 1.15.1 using an offscreen synthetic Canvas for highlighting, settings, selection clearing, and unload cleanup. The user also confirmed normal highlighting and settings in everyday Canvas use. These checks do not establish compatibility with every theme or Canvas extension.

- Desktop Obsidian 1.15.1 or later is required. Earlier versions are not claimed to be supported.
- Windows and Linux are desktop targets but have not been manually tested.
- Mobile phones and tablets are not supported in this initial release.
- The plugin uses internal Canvas objects and DOM/CSS details. Obsidian updates, themes, or other Canvas extensions may affect compatibility. Disable the plugin if it stops working correctly.
- Advanced Canvas is not required. Compatibility with every Canvas extension is not guaranteed.

## Community installation

1. In Obsidian, open **Settings > Community plugins > Browse**.
2. Search for **Canvas Connected Card Focus** and open its entry.
3. Select **Install**, then **Enable**.

If community plugins are disabled, review Obsidian's community plugin security notice before turning them on.

## Manual installation

1. Create the folder `<your-vault>/.obsidian/plugins/canvas-connected-card-focus/`.
2. Copy `main.js`, `manifest.json`, and `styles.css` into that folder.
3. In Obsidian, enable **Canvas Connected Card Focus** under **Settings > Community plugins**. If it is not listed yet, restart Obsidian and check again.

For versioned downloads, use the assets attached to a GitHub release: `main.js`, `manifest.json`, and `styles.css`. The Source code archives are not the three-file installation bundle.

The plugin does not change your existing Canvas files or selection when enabled.

## Use

- Select a card to highlight it, its directly connected cards, and the connecting lines and arrows. Incoming, outgoing, and undirected connections are all included.
- Select multiple cards to highlight their combined direct neighbors.
- Only one connection step is followed. Cards two or more connections away, cards merely inside a group, and links in note text are not followed automatically.
- Selecting only a connection highlights that line and its arrows, not its endpoint cards.
- Clear the selection to remove the extra highlighting. Disabling the plugin removes its highlighting and observers.

## Settings

- **Enable highlighting** toggles only this plugin's extra highlighting. Standard Canvas selection indicators remain unchanged.
- **Selected card**, **Directly connected cards**, and **Connecting lines and arrows** each offer **Weak**, **Normal (default)**, and **Strong**.
- **Reset to defaults** enables highlighting and returns all three strengths to Normal.

The accent color follows your theme. The plugin adds no dimming, blinking, automatic layout, or automatic resizing.

## Data and privacy

There are no network requests, accounts, telemetry, ads, AI calls, or self-updates. Canvas files and referenced notes are not written by this plugin. Only the four highlighting settings are saved in the plugin's settings file after an explicit settings change or reset. Loading existing settings does not write them back.

If settings cannot be loaded, defaults are used and changes are disabled for that enabled session. If saving fails, the last successfully saved settings and their display are kept.

## Issues, contributions, and maintenance

Issues and pull requests are welcome, but replies, fixes, and merges are not guaranteed; requests outside this plugin's scope may be declined. Please discuss substantial changes in an issue before implementing a pull request.

For bug reports, include the Obsidian and plugin versions, operating system, reproduction steps, expected and actual behavior, and a small synthetic reproduction. Do not post private notes, personal Canvas content, credentials, or other sensitive information.

This plugin is free, with no donations or sponsorships accepted at this time. Any later change will be announced. If maintenance ends, that status will be stated and the applicable community-directory requirements will be followed.

## License

MIT. See LICENSE.

## Development and tests

`main.js` is both the readable source and the distributed plugin; no build step is needed. Copy the three installation files directly from this repository.

Use Node.js 24 and run:

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium
npm test
```

On Linux CI, use `npx --no-install playwright install --with-deps chromium` to install the browser and its system dependencies. Tests use synthetic Canvas data and do not need Obsidian or a personal vault. To use an already installed compatible Chromium, set `PLAYWRIGHT_EXECUTABLE_PATH` to its executable path.

The package tests pin approved file hashes for this candidate. Intentional changes require reviewing and updating those hashes; do not replace them merely to silence a failure. GitHub Actions runs tests with read-only repository permissions and does not publish releases. Passing browser tests is not a substitute for checking the plugin in Obsidian.
