---
myst:
  html_meta:
    "description": "How to add, change, import, and delete users and groups in the Plone Aurora control panel"
    "property=og:description": "How to add, change, import, and delete users and groups in the Plone Aurora control panel"
    "property=og:title": "Manage users and groups"
    "keywords": "Plone Aurora, users, groups, roles, memberships, password reset, CSV, import, export, control panel"
---

# Manage users and groups

This guide shows you how to decide who can sign in to your site, what they can do, and which groups they belong to.

You need the {guilabel}`Manager` or {guilabel}`Site Administrator` role.

## Open the control panel

In {guilabel}`Site setup`, select {guilabel}`Users and groups`.
The control panel has three tabs.

{guilabel}`Users`
:   Everyone with an account on the site.

{guilabel}`Groups`
:   Every group, with its roles and members.

{guilabel}`Memberships`
:   A grid of users and groups, to change many memberships in one place.

If your site has many users or groups, say so in the settings, so that the control panel only lists them when you search.
To open the settings, select {guilabel}`Change the settings` at the top.

## Understand roles

A role lets a user do something, such as edit or review content, everywhere on the site.
A user gets roles in two ways:

- directly, when you assign the role to them
- from a group, when they are a member of a group that has the role

A role with a solid border is assigned directly.
A role with a dashed border and an arrow comes from a group.
Point at it, or move to it with the keyboard, to see which one.
To take away a role that comes from a group, remove the user from the group, or the role from the group.

A group can be a member of another group.
Its members then get the roles of both.

```{tip}
Assign roles to groups rather than to each user.
When someone changes teams, you then only change their groups.
```

To give someone a role in one folder only, use the {guilabel}`Sharing` view of that folder instead.

## Find a user

1. Select the {guilabel}`Users` tab.
2. Type a name, username, or email in {guilabel}`Search`.
3. Optionally choose a {guilabel}`Group`, a {guilabel}`Role`, or both.

If the settings say that your site has many users, the list stays empty until you type at least two characters or choose a group.

## Add a user

1. In the {guilabel}`Users` tab, select {guilabel}`Add user`.
2. Fill in the account.
3. Choose how the user gets their password.

   {guilabel}`Send a link to set the password`
   :   The user gets an email with a link.
       Your site must be able to send email.

   {guilabel}`Set the password now`
   :   You choose the password, and share it with the user yourself.

4. Optionally choose their roles and groups.
5. Select {guilabel}`Create user`.

You can't change the username later.

## Change a user

1. In the {guilabel}`Users` tab, select the name of the user.
2. Change their profile, roles, or groups.
3. Select {guilabel}`Save`.

Nothing changes until you save.
If you leave with unsaved changes, the control panel asks you first.

To help a user who forgot their password, select {guilabel}`Send password reset link` in the same place.
This sends the email right away.
The current password keeps working until the user chooses a new one.

## Delete a user

1. Open the user, and select {guilabel}`Delete user…`.
2. Choose whether to also remove their local roles, and whether to delete their personal folder with its content.
3. Select {guilabel}`Delete user`.

The content that the user created elsewhere stays.
You can't undo this.

## Add or change a group

1. Select the {guilabel}`Groups` tab.
2. Select {guilabel}`Add group`, or the name of a group.
3. Fill in the properties, and choose the roles that every member gets.
4. Select {guilabel}`Create group` or {guilabel}`Save`.

You can't change the group id later.

When you open an existing group, you can also add and remove its members, which can be users or other groups.
Each of these changes is saved right away.

When you delete a group, its members keep their accounts, but lose the roles that the group gave them.

## Change several users or groups at once

1. Check the checkboxes of the users or groups.
2. Select an action in the bar above the list, for example {guilabel}`Add to group…`.
   More actions are in {guilabel}`More…`.
3. Read what is going to change, and confirm.

The dialog lists whom the action leaves out, and why.
If something fails, select {guilabel}`Retry failed` to try only those again.

## Change memberships in a grid

1. Select the {guilabel}`Memberships` tab.
2. Search for users, groups, or both.
   You can also choose a group in {guilabel}`Filter users by group`.
3. Select or clear a checkbox to add a user to a group, or to remove them from it.

Every change is saved right away.
With the keyboard, move with the arrow keys, and press {kbd}`Space` to change a membership.

A dashed checkbox means that the user is in the group through another group.
The menu of each group adds or removes all the listed users.

Set {guilabel}`Show` to {guilabel}`Roles` to see the roles of the listed users instead.
You can't change them there.

## Import and export users

To download all users as a CSV file, select {guilabel}`Export CSV` in the {guilabel}`Users` tab.

To create many users from a CSV file:

1. In the {guilabel}`Users` tab, select {guilabel}`Import users…`.
2. Optionally, select {guilabel}`Download a template CSV` to start with the right columns.
3. Choose your file.
4. Check the table.
   It shows what is wrong with each row before anything is created.
5. Confirm the import.

The file needs the columns `username` and `email`, or only `email` if your site uses the email address as the username.
It can also have the columns `fullname`, `password`, `roles`, `groups`, and other profile fields.
Separate several roles or groups with commas.

A user without a password in the file gets an email with a link to choose one.
Rows with an error are left out: fix them in the file, and import them again.
The import only creates users.
It doesn't change the ones that already exist.

## Know what is protected

The control panel says why when you can't change something.

- Only a Manager can assign the {guilabel}`Manager` role, change or delete a Manager, or change a group that gives this role.
- You can't delete your own account, or take away your own access to {guilabel}`Site setup`.
- Someone must stay a Manager of the site.
- Plone manages the group {guilabel}`Logged-in users`, because everyone who signs in is in it.
