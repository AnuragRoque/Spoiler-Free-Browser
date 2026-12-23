<div align="center">

<img src="extension/icons/icon128.png" width="96" alt="Spoiler Free shield logo">

# Spoiler Free

**Read the internet without getting the movie ruined.**

A browser extension that blurs spoilers in articles, headlines, comments and video thumbnails on every website, before you read them.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-e23636)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Works on Chrome and Edge](https://img.shields.io/badge/works%20on-Chrome%20%7C%20Edge-2b2b33)](#install)
[![No tracking](https://img.shields.io/badge/tracking-none-2ea043)](PRIVACY.md)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[Install](#install) · [Features](#features) · [Usage](#usage) · [Privacy](#privacy) · [FAQ](#faq)

<img src="docs/images/demo.gif" width="100%" alt="Spoiler Free blurring spoiler sentences and thumbnails on a movie news site, then revealing them one click at a time">

</div>

Spoiler Free comes ready for **Avengers: Doomsday** and **Avengers: Secret Wars**, and works for any movie, show, game or match result you add. It hides only the sentence that gives something away, so the rest of the page stays readable.

## Features

### Hides the sentence, not the whole page

Only the sentence that mentions a spoiler is blurred, even when it runs across links or bold text. Headlines, comments and their thumbnails are hidden as a unit. You can switch to hiding the whole paragraph, or the whole post or card, if you want a wider safety margin.

<img src="docs/images/before-after.jpg" width="100%" alt="The same article without Spoiler Free, where spoilers are readable, and with it, where only the spoiler sentences and their thumbnails are blurred">

> "Doomsday Clock" news is left alone while "Doomsday" is still blocked. Phrases on the ignore list never trigger a hide.

### Thumbnails too

Pictures next to a spoiler headline or video title are blurred along with the text, so a still from the final scene can't catch your eye. On YouTube you can go further:

- Blur **every** thumbnail and hover preview, not just matching ones.
- Blur the end-screen suggestions and the preview player for spoiler videos.
- Blur the whole comment section and live chat under a spoiler video, because comments rarely mention the movie's name.

<img src="docs/images/youtube.jpg" width="100%" alt="A real YouTube home feed: the three Avengers: Doomsday videos have blurred thumbnails and titles, while older Avengers clips stay visible">

<sub>A real YouTube feed with the default settings. The Doomsday videos are hidden, while older Avengers clips stay visible.</sub>

### Controls in the popup, details on the settings page

<table>
  <tr>
    <td width="36%" valign="top"><img src="docs/images/popup.png" alt="The toolbar popup showing the hidden count, Reveal all, thumbnail mode, custom keywords and movie presets"></td>
    <td valign="top">
      <img src="docs/images/settings.png" alt="Settings page: how much to hide, blurred or black bar style, click to reveal">
      <br><br>
      <img src="docs/images/filter-tester.png" alt="The filter tester highlighting exactly which sentence would be hidden">
    </td>
  </tr>
</table>

### Everything it does

| | |
|---|---|
| **Click to reveal** | Click hidden text or a thumbnail to show it. That first click never opens the link underneath. |
| **Three levels of hiding** | Just the sentence, the whole paragraph, or the whole post or card. |
| **Two styles** | Blurred text or a solid black bar. Thumbnails can be blurred (5 to 100 % strength) or blacked out. |
| **Works everywhere** | News sites, Google results, Reddit, X, YouTube, comment sections, and pages that keep loading as you scroll. |
| **Presets** | Avengers: Doomsday and Secret Wars (on by default), plus Marvel / MCU, Spider-Man: Brand New Day, X-Men, Fantastic Four and generic spoiler words ("leaked", "ending explained", "post-credits"…). Exclude any single term you find too broad. |
| **Your own keywords** | Add anything: a show, a game, a sports final. `Secret Wars` also matches `#SecretWars`, `secret-wars` and `SECRET WARS`. Whole words only, so `Doomsdays` doesn't match `Doomsday`. Advanced users can write `/regular expressions/`. |
| **Ignore list** | Phrases that never trigger a hide, to stop false alarms. |
| **Per-site control** | Pause Spoiler Free on a site, or blur every image on a site, such as a fan subreddit. |
| **Quick add** | Select text, right-click, then choose **Hide spoilers mentioning "…"**. |
| **Badge counter** | The toolbar icon shows how many items are hidden on the current tab. |
| **Keyboard shortcuts** | Toggle protection or cycle thumbnail modes without opening anything. |
| **Filter tester** | Paste any text on the settings page to see exactly what would be hidden. |
| **Sync and backup** | Settings follow you through your browser account. Export and import them as JSON. |

## Install

Spoiler Free isn't in the Chrome Web Store yet, so you install it the developer way. It takes about a minute.

### Option 1: download a release (recommended)

1. Download `spoiler-free-vX.Y.Z.zip` from the [latest release](../../releases/latest) and unzip it.
2. Open `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the unzipped folder (the one that contains `manifest.json`).
5. Pin the red shield to your toolbar.

### Option 2: from source

1. Clone this repository, or use **Code → Download ZIP** and unzip it.
2. Follow steps 2 to 5 above, choosing the `extension` folder.

To update, replace the folder with the new version and press the reload ↻ button on the extension's card.

Spoiler Free needs Chrome or Edge 105 or newer. Other Chromium-based browsers that support Manifest V3 extensions should work too.

## Usage

Once it's installed, there's nothing to set up: spoilers for the two Avengers films are hidden right away.

- **Toolbar popup:** see how many spoilers are hidden on the page, reveal them all, pause the current site, switch thumbnail mode, add keywords and turn presets on or off.
- **Right-click menu:** select any text and choose **Hide spoilers mentioning "…"**, or pause or resume the current site.
- **Settings page:** click **All settings** in the popup, or right-click the icon and choose **Options**.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Open the popup |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd> | Turn protection on or off |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd> | Cycle thumbnails: show → spoilers only → all YouTube |

Change them at `chrome://extensions/shortcuts`.

### Writing keywords

- Case doesn't matter, and spaces, dashes and colons are flexible: `Avengers: Doomsday` also catches `#AvengersDoomsday`.
- Matching is by whole word, so `Thor` won't hide "Thorough".
- Wrap a line in slashes for a regular expression, for example `/thor (dies|is dead)/`.
- If a term is too broad, add the harmless phrase to **Never hide these phrases**, or click the term in its preset to exclude it.

## Privacy

Spoiler Free reads page text **only inside your browser** to decide what to hide. It makes no network requests at all: no analytics, no tracking, no remote code. Your settings are stored with your browser's own sync storage. Details are in [PRIVACY.md](PRIVACY.md).

## How it works

- `extension/src/content.js` scans text as the page loads and watches for anything added later. New text is checked the moment it appears, so spoilers are normally hidden before the browser draws them.
- On YouTube, X, Reddit, Facebook, Instagram and similar sites, the extension never splits text. These sites redraw their own text, so it marks whole elements with a `data-sf` attribute instead.
- All visual effects live in `extension/src/content.css` and are switched on by attributes on `<html>`, so changing a setting takes effect instantly without rescanning the page.

## FAQ

**Why does it need access to every website?**
Spoilers can turn up anywhere, so Spoiler Free has to read page text everywhere to hide them. That reading happens on your device and nothing is sent anywhere.

**Will it hide things I actually want to read?**
Sometimes. Broad words like "Avengers" can catch normal news. Click to reveal anything, pause a site with one click, exclude single preset terms, or add phrases to the ignore list.

**Can it read text inside images or videos?**
No. Text baked into a picture or video frame can't be read. That's why thumbnails next to spoiler titles are blurred too.

**Does it work in Firefox or Safari?**
Not yet. It's built for Chromium browsers.

## Known limitations

- Text inside shadow DOM (used by some web-component sites) isn't scanned yet.
- YouTube changes its page structure often. If thumbnails stop blurring in **All YouTube** mode, the selector list in `extension/src/content.css` needs an update. Please [open an issue](../../issues/new/choose).

## Contributing

Bug reports, missed spoilers, broken sites and preset ideas are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to run the extension locally and send a pull request.

## License

[MIT](LICENSE) © 2026 Anurag Singh

<sub>Spoiler Free is an independent project and isn't affiliated with Marvel, Disney or any studio. Film titles are used only as filter keywords. Apart from the YouTube screenshot, the images show a fictional demo site.</sub>
