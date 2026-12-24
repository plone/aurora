---
myst:
  html_meta:
    "description": "How to check a Plone Aurora screen by hand with a screen reader"
    "property=og:description": "How to check a Plone Aurora screen by hand with a screen reader"
    "property=og:title": "Check a screen with a screen reader"
    "keywords": "Plone Aurora, accessibility, screen reader, VoiceOver, NVDA, manual test, contributing"
---

# Check a screen with a screen reader

Automated tests find missing names, wrong roles, and low contrast.
They can't tell whether someone who listens to a screen understands it.
Check a new or redesigned screen by hand once before its release.

## Prepare

Use one of these combinations, which are common and free.

- NVDA with Firefox or Chrome on Windows
- VoiceOver with Safari on macOS

Don't use the mouse, and don't look at the screen while you go through a list below.
Look at it only to compare after you decide what you heard.

## Check any screen

- The page title and the first heading say where you are.
- You can reach everything with {kbd}`Tab`, the arrow keys, or the screen reader's own navigation, in an order that makes sense.
- Every control says its name, its role, and its state, such as checked or expanded.
- A disabled control has its reason in text that you can reach.
- When a dialog opens, you hear its title, and {kbd}`Tab` stays inside.
- When it closes, you are back where you opened it.
- You hear the outcome of every action, also when it fails, without moving there.
- You hear when results load or change, once and not more.

## Check the users and groups control panel

Use a site with a few users, a group with a role, and that group inside another one.

### Lists

1. Open {guilabel}`Users`.
   You hear the selected tab and the number of users.
2. Search for a user.
   You hear the new number of results.
3. Move through a row.
   Each cell comes with its column.
   A role says whether it is assigned or inherited, and from which group.
4. Select two users.
   You hear how many are selected, and you can reach the bar with the actions.
5. Add them to a group.
   You hear the title of the dialog, what is going to change, and the outcome.

### User and group sheets

1. Open a user.
   You hear their name.
2. Change a field and a role.
   You hear that there are unsaved changes, and in which section.
3. Press {kbd}`Escape`.
   You hear the question about your changes, and you can go back to them.
4. Save.
   You hear the outcome.
5. Close the sheet.
   You are back on the user in the list.
6. Open a group, and add and remove a member.
   You hear both outcomes, and the focus isn't lost when the member goes away.

### Memberships

1. Move in the grid with the arrow keys.
   Each cell says the user, the group, and whether the user is a member.
2. Press {kbd}`Space`.
   You hear the new state and the outcome.
3. Move to a membership that comes from another group.
   You hear which one, and why you can't change it.
4. Make the window as narrow as a phone.
   Choose a user, and change a membership with its switch.

### Add and import

1. Add a user, and leave a required field empty.
   You hear the error, and which field it belongs to.
2. Import a CSV file with an error in one row.
   You hear how many rows are ready, and you can find the row and its reason.

## Report the result

Add a comment to the issue of the screen with the date, the versions of the screen reader, browser, and operating system, and the steps that failed.
For each one, write what you expected and what you heard.
Open an issue for each problem.
