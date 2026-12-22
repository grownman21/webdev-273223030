# UI checklist

Source review and automated tests cover the items identified below. Browser measurements and screenshots remain pending.

## Layout and typography
- [x] **One spacing scale and one type scale.**
  - how I checked: Reviewed the CSS custom properties in src/public/style.css.
- [ ] **Responsive at 380, 768 and 1280 pixels wide.**
  - how I checked: Browser checks at these widths are still needed.
- [ ] **Nothing jumps while the page loads.**
  - how I checked: The status area reserves space. Measure the rendered layout in a browser.

## The four states
- [ ] **Loading.**
  - how I checked: The initial HTML contains a status message. Timing needs a browser check.
- [ ] **Empty.**
  - how I checked: Reviewed messages for empty event and registration lists. Browser verification remains.
- [ ] **Error.**
  - how I checked: HTTP tests cover rejected requests. Check the visible message in the browser.
- [ ] **Success.**
  - how I checked: The client sets a confirmation after registration and cancellation. Check the rendered result.

## Keyboard and accessibility
- [ ] **The main flow works with the keyboard alone.**
  - how I checked: Keyboard walkthrough remains pending.
- [x] **The focused element is visible.**
  - how I checked: Reviewed the focus-visible rules for links, buttons and inputs.
- [x] **Text contrast is at least 4.5:1 for the primary text combinations.**
  - how I checked: Calculated WCAG relative luminance ratios from the CSS colors. Body 11.98, header 12.37, action button 6.81 and error text 7.84. Check rendered states manually.
- [x] **Every input has a label.**
  - how I checked: Reviewed the labelled helper and its use in the sign-in, event and suggestion forms.
- [x] **The page has a correct title and language.**
  - how I checked: Reviewed the title and lang attribute in src/public/index.html.
- [ ] **Touch targets are at least 44 pixels.**
  - how I checked: Buttons and links have a 44-pixel minimum height in CSS. Measure all rendered targets.

## The model feature
- [ ] **It shows that it is thinking.**
  - how I checked: The form sets a busy state and status message. Verify in the browser with a slow model.
- [ ] **It shows when the model fails and the rest of the screen still works.**
  - how I checked: Model tests verify fallback and the client labels the fallback results. Check the browser state.
- [x] **The user can tell a suggestion from a fact.**
  - how I checked: Reviewed the Suggest events form and suggestion status labels.

## Decisions
- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: The first version uses one light color scheme to keep the visual and contrast checks manageable.

## Evidence
Screenshots of the four states and model loading and failure are still needed.
