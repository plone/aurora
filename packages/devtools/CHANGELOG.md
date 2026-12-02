# @plone/devtools Release Notes

<!-- Do *NOT* add new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/contributing/index.html#contributing-change-log-label
-->

<!-- towncrier release notes start -->

## 1.0.0-alpha.1 (2026-12-01)

### Feature

- Added `@plone/devtools`, a TanStack Devtools plugin for Plone Aurora that shows the active route segments with their loader data, the server requests with their middleware, loader and action timings and the backend calls they made (with redacted request and response bodies), and every route with the add-on that contributed it. @sneridagh [#381](https://github.com/plone/aurora/issues/381)

### Documentation

- Noted in the README that apps using the `@plone/aurora` framework have the devtools set up already. @sneridagh
