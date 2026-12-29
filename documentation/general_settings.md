===METADATA===
title: General Settings
description: Startup settings (initial tab, startup URL), Open in Hydra (shortcut setup, clipboard detection), External Links (browser selection, Modify Links custom link scripts), Translation (translate posts and comments into your language), Gestures, Sorting, Filters
===END METADATA===

# General Settings

## Startup Settings

**Start Hydra on This Tab**: Choose which tab opens on launch. Options: Posts (default), Inbox, Account, Search, Settings. Configure in [Startup settings](hydra://settings/general/startup).

**Startup URL**: Open to a specific Reddit page on launch. Enter any valid Reddit URL (e.g., `https://www.reddit.com/r/technology`, `https://www.reddit.com/r/all/hot`). This overrides the initial tab setting. Invalid URLs display an error and are ignored. Configure in [Startup settings](hydra://settings/general/startup).

## Open in Hydra Settings

**Hydra Shortcut** (iOS only): Adds "Open in Hydra" to iOS share sheets. Tap "Get Hydra Shortcut" in [Open in Hydra settings](hydra://settings/general/openInHydra) to install via the iOS Shortcuts app. Once installed, "Open in Hydra" appears in share menus from any app. Hydra also appears directly as a share option when sharing links from other apps on both iOS and Android — no setup required.

**Read Links from Clipboard**: Automatically detects Reddit links in your clipboard when the app opens and offers to open them. On iOS, to avoid repeated permission prompts, go to iOS Settings > Hydra > "Paste from Other Apps" and set to "Allow". On Android, Hydra reads your clipboard each time you open the app without prompting.

Learn more in the [External Links guide](hydra://settings/guide/?doc=external_links).

## Legal Documents

Legal documents can be found on the main Settings page. Access Privacy Policy and End User License Agreement (EULA) links in [Legal](hydra://settings/general/legal).

## External Links Settings

**Open Links With**: Choose which browser opens external links. Options: Hydra (built-in browser), Default Browser (your device's default), Chrome, Brave, Firefox, Edge, Opera. Third-party browsers must be installed on your device. Configure in [External Links settings](hydra://settings/general/externalLinks).

**Open in Reader Mode**: When "Open links with" is set to "Hydra", this toggle appears and makes the built-in browser automatically open pages in reader mode for a cleaner reading experience. This setting is only visible when using Hydra's built-in browser, and reader mode is only available on iOS.

**Modify Links**: Write your own JavaScript to change how Hydra opens web links. Tap **"Modify Links"** in [External Links settings](hydra://settings/general/externalLinks) to write a script, add ready-made examples (like removing tracking parameters or always using HTTPS), and test it on a link before enabling it. Links that open inside Hydra, like Reddit posts and subreddits, are left alone. If your script has an error, the original link opens instead.

Learn more in the [External Links guide](hydra://settings/guide/?doc=external_links).

## Translation

**Translation**: Have Reddit machine translate posts and comments written in other languages into the language you choose. For example, choose English to read German or Japanese posts and comments in English. Choose a language in [Translation settings](hydra://settings/general/translation), or Don't Translate (default). Available languages: English, German, Spanish (Latin American), Filipino, French, Italian, Dutch, Polish, Portuguese (Brazil), Swedish, Hindi, Thai, Japanese, and Chinese (Simplified and Traditional); these are the languages Reddit can translate into. Titles, post text and comments are translated everywhere, including feeds, post pages, search, profiles and the inbox. Content already in your language is left as is.

If you read more than one language, you can turn translation off for individual subreddits. Open the subreddit, tap the three-dot menu (...), and select **"Don't Translate"**. Its feed, search results, post pages and comments then stay in their original language. These subreddits are listed under **"Untranslated Subreddits"** in [Translation settings](hydra://settings/general/translation). To translate one again, tap it there and confirm, or select **"Translate"** in the subreddit's menu. The menu options only appear when a translation language is set. Mixed feeds (Home, Popular, All and multireddits), general search, profiles and the inbox still translate posts and comments from that subreddit.

Reddit translates comments on a thread the first time someone reads it in your language, which usually takes less than 10 seconds. If most of a thread's comments aren't translated yet, Hydra shows them in their original language instead, so no comments are missing. Pull down to refresh the post after a few seconds to see them translated. Your own new replies and edits also show in the language you wrote them in.

## Other General Settings

- [Gestures](hydra://settings/general/gestures) - Swipe actions and navigation. See the [Gestures guide](hydra://settings/guide/?doc=gestures).
- [Post & Comment Sorting](hydra://settings/general/sorting) - Default sorts and per-subreddit memory. See the [Sorting guide](hydra://settings/guide/?doc=sorting).
- [Filters](hydra://settings/general/filters) - Text filters, AI filters (Pro), hide seen posts. See the [AI Filters guide](hydra://settings/guide/?doc=ai_filters) and [Text Filters guide](hydra://settings/guide/?doc=text_filters).

---

Configure general settings in [General settings](hydra://settings/general).
