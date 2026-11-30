# @plone/test-theme

A Plone Aurora theme in plain CSS, without Tailwind, that only sets token contract values. Only the acceptance tests load it, in place of `@plone/agave`, when `PLONE_PLAIN_THEME` is set at build time. It is also the worked example for writing a theme that replaces Agave without Tailwind.
