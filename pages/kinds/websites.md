---
when: something opens in a browser: a page, a site, a web product with accounts or data, a front end, CSS, React and its like
checked: 2026-12-28
---
# Websites and web products

- **Way:** try it for what people see. The data and what the front asks of the back are agreed first. Payments and permissions are proven.
- **How sure:** widely shared; what a model's own look is like is a judgement.

## First

- Pictures of the screens that decide the look, approved before the real ones are built. A page led by its look needs little more than that.
- For a product with data: one thin line through every layer, from the screen to the store and back, running where it will really run. Then more on top of it.

## How it fails

- A new screen drifts from the ones beside it, or gives a sign that people know a second meaning. Before it is built: `kinds/designed-screens.md`.
- Layers are built apart and never meet. The thin line prevents it.
- It has the look every model gives, since nobody chose one. Start from the product's own look or a reference the person likes.
- Buttons that do nothing; a phone's width never opened; a page that breaks on the back button, a reload or a second tab.
- Hiding a button is taken for a permission. Each request is checked on the server: does this person own this thing?
- Stored data changes its form in one step, and the version that still runs breaks. Three steps: add the new form, move the data, remove the old.

## Look at it

The screens at a phone's and a desktop's width (`screens.md` has what to look for), and whole journeys as a person walks them: arrive, sign up, do the thing, come back tomorrow.

## Try it in seconds

A local copy with invented data and one command that fills it. A page that shows every state of a screen. Tests that find things as a user does, by their names and roles, never by a place in the page's code.

## Sources

- [A walking skeleton](https://codeclimate.com/blog/kickstart-your-next-project-with-a-walking-skeleton)
- [Playwright: test what users see](https://playwright.dev/docs/best-practices)
- [OWASP: permissions, checked on the server](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [Data changed in three steps](https://www.martinfowler.com/bliki/ParallelChange.html)
