---
myst:
  html_meta:
    "description": "How an add-on or an app serves static files at the root of the site, such as the favicon, and overrides the default ones"
    "property=og:description": "How an add-on or an app serves static files at the root of the site, such as the favicon, and overrides the default ones"
    "property=og:title": "Add public files"
    "keywords": "Plone Aurora, add-on, public, static files, favicon, icon, apple-touch-icon, web app manifest, site.webmanifest"
---

# Add public files

Files that the site serves at a fixed URL, such as {file}`/favicon.ico`, are _public files_.
An add-on ships them in a {file}`public` folder next to its {file}`package.json`, as in Volto.
The app has one too, at its root.

```text
my-add-on/
├── package.json
└── public/
    ├── favicon.ico
    ├── icon.svg
    └── apple-touch-icon.png
```

A file at {file}`public/favicon.ico` is served at {file}`/favicon.ico`, and a file at {file}`public/images/logo.png` at {file}`/images/logo.png`.
In development, the server serves them from the add-ons' folders.
A build copies them to {file}`build/client`, next to the app's own public files.

## Which file wins

When several add-ons have a file with the same name, the one of the add-on that loads last wins: add-ons load in the order of the `addons` list in {file}`registry.config.ts`, and each add-on after the add-ons it depends on.
A file in the app's own {file}`public` folder wins over all of them.

So you can replace a file of an add-on, or of Plone Aurora itself, with a file of the same name in your own add-on or app.

## The site icons

`@plone/layout` ships the default Plone icons, and the layouts of the public UI and the CMS UI link to them:

| File | Link |
| ---- | ---- |
| {file}`favicon.ico` | `<link rel="icon" href="/favicon.ico" sizes="any">` |
| {file}`icon.svg` | `<link rel="icon" href="/icon.svg" type="image/svg+xml">` |
| {file}`apple-touch-icon.png`, 180×180 pixels | `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` |
| {file}`android-chrome-192x192.png` and {file}`android-chrome-512x512.png` | the icons of the web app manifest |

To use your own icons, add files with these names to the {file}`public` folder of your theme add-on or of your app.
The links don't change.

## The web app manifest

The layouts also link to {file}`/site.webmanifest`.
Plone Aurora answers it with the site title as the name of the web app, the site's default language, and the two Android icons.

To replace it, add a {file}`site.webmanifest` file to a {file}`public` folder.
The server serves public files before the routes.
