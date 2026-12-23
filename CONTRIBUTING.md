# Contributing to Spoiler Free

Thanks for helping keep the internet spoiler-free.

## Reporting problems

The most useful reports are:

- **A spoiler got through.** Include the page URL, the text that should have been hidden, and the keyword or preset you expected to catch it.
- **Something was hidden by mistake.** Include the URL and the text, so the matching or the ignore list can be tuned.
- **A site looks broken.** Include the URL, your browser version and a screenshot. Blur any spoilers in it first.

Use the [issue templates](../../issues/new/choose). They ask for exactly this.

## Running it locally

There's no build step and no dependencies.

1. Clone the repository.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `extension` folder.
3. After changing a file, press the reload ↻ button on the extension's card, then refresh any open tabs.

To debug, use **Inspect views: service worker** on the extension's card for the background script. Use the page's DevTools console for the content script.

## Project layout

```
extension/
├── manifest.json
├── src/
│   ├── shared.js       presets, defaults, keyword matcher, sentence splitter
│   ├── content.js      page scanner, hiding, click to reveal, YouTube extras
│   ├── content.css     blur / black-bar / thumbnail styles
│   └── background.js   context menu, shortcuts, badge count
├── popup/              toolbar popup
├── options/            settings page
└── icons/
docs/images/            README screenshots
```

## Guidelines

- **Keep it dependency-free.** Plain JavaScript, HTML and CSS that load as they are.
- **No network requests, ever.** Spoiler Free's privacy promise depends on it.
- **Keep permissions minimal.** A new permission needs a strong reason, and an update to [PRIVACY.md](PRIVACY.md).
- **Don't split text on framework-heavy sites.** On sites listed in `NO_SPLIT` in `content.js`, mark whole elements instead.
- **Test on real pages** before opening a pull request: a long news article, YouTube's home and watch pages, Reddit and X. The settings page's filter tester is a quick way to check matching changes.

### Adding a preset

Presets live in the `PRESETS` array in `extension/src/shared.js`:

```js
{
  id: 'myshow',                    // stable, never rename it: settings refer to it
  name: 'My Show: Season 3',
  note: 'Streaming from Mar 3, 2027',
  terms: ['My Show', 'Season 3 finale', 'Character Name']
}
```

Prefer specific terms over broad ones. A term that matches everyday news will annoy everyone who turns the preset on.

## Releasing

1. Bump `version` in `extension/manifest.json` and add an entry to `CHANGELOG.md`.
2. Commit, then tag and push: `git tag v1.2.0 && git push --tags`.
3. The **Release** workflow checks that the tag matches the manifest, zips the `extension` folder and publishes a GitHub release with the zip attached. The same zip can be uploaded to the Chrome Web Store.
