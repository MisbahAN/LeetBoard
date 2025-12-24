# Plan: Add university email domain string matching (#19)

## Context Recap
- Per `IMPLEMENTATION-BLUEPRINT.md`, onboarding is handled entirely on the frontend with React + Vite, but all verification logic ultimately flows through Firebase Cloud Functions. During onboarding (Phase 1 priority), users must verify a university email by entering the local-part and picking a university domain from the supported list.
- The existing UI (see `frontend/src/components/onboarding/VerifyEmailStep.tsx`) gathers the email prefix in an `<Input>` and appends the selected domain in a separate badge. When the browser autofills a full address (e.g., `misbahah@ualberta.ca`) the entire string populates the prefix field, so the UI renders `misbahah@ualberta.ca@ualberta.ca`. We need to sanitize that interaction and ensure the resulting email matches the allowed domain set and basic email formatting rules before the OTP is sent.

## Goals
1. Strip everything from the first `@` onward (plus surrounding whitespace) whenever the prefix input changes (typing, paste, autofill).
2. Validate the sanitized local-part for common constraints: 1–64 chars, only allowed characters, no multiple `@`, no spaces, and no leading/trailing/consecutive dots.
3. Guarantee the selected domain matches the supported universities list (case-insensitive) before enabling OTP send.
4. Surface clear inline errors and prevent submission or OTP requests when validation fails.

## Implementation Steps
1. **Component audit**: Confirm `VerifyEmailStep` is the sole consumer of this logic and check whether any shared hooks/utilities should host the sanitization (e.g., create a helper under `frontend/src/lib` if reused elsewhere).
2. **Sanitization handler**: Update the `<Input>` `onChange` (and possibly `onBlur`) to:
   - Trim whitespace.
   - Split on `@` and keep the first segment.
   - Collapse multiple spaces/dots if necessary.
   - Store the cleaned prefix back into state (`setEmailPrefix`).
3. **Validation helper**: Implement a `validateEmailPrefix(prefix: string)` function (either inside the component or exported) with a regex enforcing permitted chars (`[A-Za-z0-9.!#$%&'*+/=?^_\`{|}~-]`, minus spaces), length, and dot rules. Return structured errors for UX messaging.
4. **Domain enforcement**: Normalize `selectedDomain` to lowercase and ensure it exists inside `SUPPORTED_UNIVERSITIES.map(u => u.domain)`. If unsupported, show an error and block `handleSendCode`.
5. **UI feedback**: Display errors near the input; disable the "Send code" button when prefix invalid or domain missing/invalid. Optionally show helper text describing the required format.
6. **Tests**: Add unit tests for the sanitizer/validator (e.g., using Vitest if configured) or component tests via React Testing Library to cover:
   - Autofill/paste with `user@example.edu`.
   - Input containing spaces or extra `@`.
   - Unsupported domain selection.
   - Valid path enabling the button.

## Questions / Assumptions
- Does the supported list eventually load from Firestore/Cloud Functions, or will it remain static in this component?
- Should validation run on every keystroke or only when attempting to send the OTP? (Current UX suggests immediate feedback is acceptable.)
- Is there any backend validation yet (Cloud Function) we must mirror to keep consistent error messages?

## Milestones
- [ ] Component responsibilities confirmed, helper location decided.
- [ ] Sanitization + validation logic implemented.
- [ ] Domain enforcement wired to supported list.
- [ ] Tests and UX messaging updated.
