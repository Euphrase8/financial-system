# Auth experience

## When
Any page a person sees before they are signed in. `authentication` covers the security.

## Choose a layout
Pick by product, or show two with the real brand and let the user choose.

| Layout | Looks like | Fits |
| --- | --- | --- |
| `split` | Full-height dark brand panel with image or scene, headline and proof points; form on a quiet side | SaaS, retail, customer products |
| `card` | One large two-part card on a patterned canvas; illustration and message beside the form; sides swap for recovery | Intranets, staff tools |
| `spotlight` | Centered form over a slow ambient scene | Developer tools, small products |
| `immersive` | Full-screen photograph or scene with the form docked at one side | Hospitality, property, events |

## Rules
- Start from `templates/frontend/src/features/auth`. Change tokens, scene and copy to the
  brand; do not ship the sample look twice.
- One layout for every auth page of a product. Only the form changes, with a step transition.
- The form is usable at once. Motion never delays focus, typing or autofill.
- Name the product and say one true thing about it. No slogans that fit any company.
- Use the brand's own photograph, product view or illustration. Without one, use the animated
  `BrandScene`, recolored. Never hotlink stock images.
- On phones the form comes first; the brand shrinks to a logo and a slim band.
- Show an error once, beside the form. Do not repeat it as a toast.
- Offer only methods that work. Hide "Forgot password" until recovery exists.

## Workflow
1. List the states: sign in, sign up, forgot, email sent, code, new password, success,
   expired link, locked or rate limited, session ended, offline.
2. Choose the layout and gather logo, color, image and one line of copy.
3. Build the shell once, then each form inside it.
4. Add motion: entrance, step change, error, code accepted, success. See `motion-design`.
5. Code entry: one labelled field shown as six cells, paste and SMS autofill, submit on the
   sixth digit, resend with a countdown.
6. Success: draw the tick, announce it, then move on within 900ms.
7. Check at 360, 768, 1280 and 1536, short laptop height, dark theme and 200% zoom.

## Output
Every state working in one branded shell, with tests for the flow.

## Checklist
- [ ] Recognizable as this product with the logo covered
- [ ] Password managers fill it: correct `autocomplete` on every field
- [ ] Keyboard alone completes sign-in, code entry and recovery
- [ ] The same message whether or not an account exists
- [ ] Reduced motion shows the finished state

## Avoid
- A bare form in the middle of a white page
- Six separate inputs that break paste and screen readers
- Testimonials, customer counts or logos that are not real
