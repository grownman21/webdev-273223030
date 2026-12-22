# UI checklist

Chromium ran against a disposable PostgreSQL schema with synthetic accounts and events. The screenshots below come from that run. Live deployment and real model latency remain unverified.

## Layout and typography
- [x] **One spacing scale and one type scale.**
  - how I checked: Reviewed the CSS custom properties in src/public/style.css.
- [x] **Responsive at 380, 768 and 1280 pixels wide.**
  - how I checked: The browser check measured document width at all three sizes. See the screenshots below.
- [x] **Nothing jumps while the page loads.**
  - how I checked: The browser check compared the heading position while the events request was held and after the list appeared. The status area reserves space.

## The four states
- [x] **Loading.**
  - how I checked: Held the events request in Chromium and captured the loading status.
- [x] **Empty.**
  - how I checked: Returned an empty event list in Chromium and verified the empty message.
- [x] **Error.**
  - how I checked: Returned an HTTP 500 in Chromium and verified the message and retry button.
- [x] **Success.**
  - how I checked: Loaded seeded events and completed registration and cancellation in Chromium.

## Keyboard and accessibility
- [x] **The main flow works with the keyboard alone.**
  - how I checked: The browser check reached the skip link and used Tab and Enter to register and cancel. The sign-in form uses labelled native inputs.
- [x] **The focused element is visible.**
  - how I checked: Reviewed the focus-visible rules and verified the first Tab reached the skip link in Chromium.
- [x] **Text contrast is at least 4.5:1 for the primary text combinations.**
  - how I checked: Calculated WCAG relative luminance ratios from the CSS colors. Body 11.98, header 12.37, action button 6.81 and error text 7.84.
- [x] **Every input has a label.**
  - how I checked: Reviewed the labelled helper and exercised the sign-in and organizer forms through their labels in Chromium.
- [x] **The page has a correct title and language.**
  - how I checked: Reviewed the title and lang attribute in src/public/index.html.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: Chromium measured visible links, buttons and inputs on the events screen at all three widths.

## The model feature
- [x] **It shows that it is thinking.**
  - how I checked: Held the model response in Chromium and waited for the finding suggestions status.
- [x] **It shows when the model fails and the rest of the screen still works.**
  - how I checked: Injected a failing model client and verified the fallback message and registration flow.
- [x] **The user can tell a suggestion from a fact.**
  - how I checked: Reviewed the suggestion form and captured its fallback message.

## Decisions
- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: The first version uses one light color scheme to keep the visual and contrast checks manageable.

## Evidence

[Chromium CI run](https://github.com/grownman21/webdev-273223030/actions/runs/51038381706) used synthetic data. The browser check also exercised organizer drafting and checked unique input IDs.

![Events at 380 pixels](screenshots/events-380.png)

[Events at 768 pixels](screenshots/events-768.png) · [Events at 1280 pixels](screenshots/events-1280.png)

![Loading state](screenshots/loading.png)

![Empty state](screenshots/empty.png)

![Error state](screenshots/error.png)

![Model fallback](screenshots/model-fallback.png)
