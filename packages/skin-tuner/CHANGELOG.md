# @plone/skin-tuner Release Notes

<!-- Do *NOT* add new change log entries to this file.
     Instead create a file in the news directory.
     For helpful instructions, see:
     https://6.docs.plone.org/contributing/index.html#change-log-entry
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.1 (2026-12-03)

### Feature

- Add `@plone/skin-tuner`, an add-on for demo sites only, with the skin tuner that was in `@plone/agave`. It now starts closed, and tunes the Default and Nieve skins. @Humanaice 
- The skin tuner of `@plone/skin-tuner` no longer loads fonts from Google Fonts. The add-on bundles the variable `woff2` files of Figtree, Geist, Inter, Source Sans 3, Playfair Display, Source Serif 4, and Fraunces, with their SIL Open Font License texts, and declares them in `styles/publicui.css`. @deodorhunter
