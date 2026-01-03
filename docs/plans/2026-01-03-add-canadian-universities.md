# Add Canadian Universities Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Extend university support to include 7 additional Canadian universities across frontend UI, onboarding flow, and Firebase backend validation.

**Architecture:** University definitions exist in three locations: (1) Firebase Functions `SUPPORTED_UNIVERSITIES` array for backend validation, (2) Frontend onboarding component for email domain validation, (3) Frontend marketing sections. Implementation extends all three to include new universities while maintaining existing visual design and responsive grid behavior.

**Tech Stack:** TypeScript, React, Firebase Functions v2, CSS Grid, Firebase Firestore

**Universities to Add:**
1. Simon Fraser University (SFU) - `sfu.ca` - **Backend only** (already in Firebase)
2. York University (YorkU) - `yorku.ca` - **Backend only** (already in Firebase)
3. University of Ottawa (uOttawa) - `uottawa.ca` - **Backend only** (already in Firebase)
4. Ontario Tech University - `ontariotechu.ca` + legacy `uoit.ca` - **Full stack**
5. Toronto Metropolitan University (TMU) - `torontomu.ca` + legacy `ryerson.ca` - **Full stack**
6. McGill University - `mcgill.ca` - **Full stack**
7. McMaster University - `mcmaster.ca` - **Full stack**

---

## Task 1: Add Missing Universities to Firebase Backend

**Files:**
- Modify: `firebase-functions/functions/src/index.ts:31-42`

**Current State:**
Lines 31-40 already contain York, SFU, and uOttawa. Need to add 4 new universities plus legacy domain support.

**Step 1: Add new universities to SUPPORTED_UNIVERSITIES array**

Add after line 40 in `firebase-functions/functions/src/index.ts`:

```typescript
const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
  { domain: "ontariotechu.ca", name: "Ontario Tech University" },
  { domain: "uoit.ca", name: "Ontario Tech University" }, // Legacy domain
  { domain: "torontomu.ca", name: "Toronto Metropolitan University" },
  { domain: "ryerson.ca", name: "Toronto Metropolitan University" }, // Legacy domain
  { domain: "mcgill.ca", name: "McGill University" },
  { domain: "mcmaster.ca", name: "McMaster University" },
];
```

**Step 2: Verify no other changes needed in backend**

Check that `SUPPORTED_DOMAINS` mapping (line 42) still works correctly:
- It maps from the array, so legacy domains will be automatically included
- Email verification at line 546 uses `SUPPORTED_DOMAINS.includes(domain)`
- University name extraction at line 704 uses `find()` which will match first occurrence

**Step 3: Commit backend changes**

```bash
git add firebase-functions/functions/src/index.ts
git commit -m "feat(backend): add Ontario Tech, TMU, McGill, McMaster to supported universities

- Add ontariotechu.ca with legacy uoit.ca support
- Add torontomu.ca with legacy ryerson.ca support
- Add mcgill.ca
- Add mcmaster.ca
- Backend now supports 14 domain entries for 11 universities (3 with legacy domains)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Acquire University Logo Assets

**Files:**
- Create: `frontend/public/university-logos/sfu.png` (or .jpg, .webp)
- Create: `frontend/public/university-logos/yorku.png`
- Create: `frontend/public/university-logos/uottawa.png`
- Create: `frontend/public/university-logos/ontariotechu.png`
- Create: `frontend/public/university-logos/tmu.png`
- Create: `frontend/public/university-logos/mcgill.png`
- Create: `frontend/public/university-logos/mcmaster.png`

**Step 1: Download or create logo assets**

For each university, obtain official logo in square/circular format (100x100px minimum):
- **SFU:** Search for "Simon Fraser University logo transparent PNG"
- **York:** Search for "York University logo transparent PNG"
- **uOttawa:** Search for "University of Ottawa logo transparent PNG"
- **Ontario Tech:** Search for "Ontario Tech University logo transparent PNG"
- **TMU:** Search for "Toronto Metropolitan University logo transparent PNG"
- **McGill:** Search for "McGill University logo transparent PNG"
- **McMaster:** Search for "McMaster University logo transparent PNG"

Recommended format: PNG with transparent background, or JPG/WEBP with white background to match existing logos.

**Step 2: Save logos to public directory**

Save each logo with consistent naming:
- `frontend/public/university-logos/sfu.png`
- `frontend/public/university-logos/yorku.png`
- `frontend/public/university-logos/uottawa.png`
- `frontend/public/university-logos/ontariotechu.png`
- `frontend/public/university-logos/tmu.png`
- `frontend/public/university-logos/mcgill.png`
- `frontend/public/university-logos/mcmaster.png`

**Step 3: Verify logo dimensions and quality**

Check that logos:
- Display clearly at 100x100px
- Match visual weight of existing logos (ualberta.png, uwaterloo.webp, etc.)
- Have appropriate file size (<100KB each)

**Step 4: Commit logo assets**

```bash
git add frontend/public/university-logos/*.png
git commit -m "feat(assets): add logos for 7 Canadian universities

- Add SFU, York, uOttawa, Ontario Tech, TMU, McGill, McMaster logos
- All logos optimized for 100x100px display in university grid

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Update Landing Page Universities Grid

**Files:**
- Modify: `frontend/src/components/landing/UniversitiesSection.tsx:3-24`
- Modify: `frontend/src/components/landing/UniversitiesSection.css:47-71`

**Step 1: Add universities to data array**

Update the `universities` array in `UniversitiesSection.tsx`:

```typescript
const universities = [
  {
    name: "University of Alberta",
    logo: "/university-logos/ualberta.png",
  },
  {
    name: "University of Calgary",
    logo: "/university-logos/ucalgary.jpeg",
  },
  {
    name: "University of Waterloo",
    logo: "/university-logos/uwaterloo.webp",
  },
  {
    name: "University of Toronto",
    logo: "/university-logos/utoronto.png",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
  },
  {
    name: "Simon Fraser University",
    logo: "/university-logos/sfu.png",
  },
  {
    name: "York University",
    logo: "/university-logos/yorku.png",
  },
  {
    name: "University of Ottawa",
    logo: "/university-logos/uottawa.png",
  },
  {
    name: "Ontario Tech University",
    logo: "/university-logos/ontariotechu.png",
  },
  {
    name: "Toronto Metropolitan University",
    logo: "/university-logos/tmu.png",
  },
  {
    name: "McGill University",
    logo: "/university-logos/mcgill.png",
  },
  {
    name: "McMaster University",
    logo: "/university-logos/mcmaster.png",
  },
];
```

**Step 2: Update CSS grid for 12 universities**

The current grid supports 5 items at 1024px+. With 12 universities, update breakpoints in `UniversitiesSection.css`:

Replace lines 60-71 with:

```css
@media (min-width: 768px) {
  .universities-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 1.5rem;
  }
}

@media (min-width: 1024px) {
  .universities-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 1.5rem;
  }
}

@media (min-width: 1280px) {
  .universities-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 1.75rem;
  }
}
```

**Rationale:**
- Mobile (1 col) and small tablet (2 col) unchanged
- Medium tablet: 3 columns (4 rows of 3)
- Large desktop: 4 columns (3 rows of 4)
- No 5-column layout needed - 4 columns provides better spacing with 12 items

**Step 3: Test responsive layout**

Run dev server and verify grid at different breakpoints:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` and check:
- Mobile (<480px): 1 column, 12 rows
- Tablet (480-767px): 2 columns, 6 rows
- Medium (768-1023px): 3 columns, 4 rows
- Large (1024px+): 4 columns, 3 rows
- Cards maintain spacing and don't look cramped

**Step 4: Commit grid updates**

```bash
git add frontend/src/components/landing/UniversitiesSection.tsx frontend/src/components/landing/UniversitiesSection.css
git commit -m "feat(ui): add 7 Canadian universities to landing page grid

- Add SFU, York, uOttawa, Ontario Tech, TMU, McGill, McMaster
- Update grid from 5 to 12 universities with 4-column max layout
- Maintain clean spacing with adjusted breakpoints (3 col @ 768px, 4 col @ 1024px)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Update "How It Works" Page Supported Universities

**Files:**
- Modify: `frontend/src/pages/HowItWorks.tsx:22-28`

**Step 1: Add universities to SUPPORTED_UNIVERSITIES constant**

Replace lines 22-28 in `HowItWorks.tsx`:

```typescript
const SUPPORTED_UNIVERSITIES = [
  "University of Alberta",
  "University of Calgary",
  "University of Waterloo",
  "University of Toronto",
  "University of British Columbia",
  "Simon Fraser University",
  "York University",
  "University of Ottawa",
  "Ontario Tech University",
  "Toronto Metropolitan University",
  "McGill University",
  "McMaster University",
];
```

**Step 2: Test "How It Works" page rendering**

Run dev server and navigate to `/how-it-works`:

```bash
npm run dev
```

Check:
- All 12 universities appear in the grid under "Step 09: Supported universities"
- 2-column grid layout at tablet+ (lines 140-149 in HowItWorks.tsx)
- 6 rows × 2 columns = 12 items, evenly distributed

**Step 3: Commit How It Works update**

```bash
git add frontend/src/pages/HowItWorks.tsx
git commit -m "feat(ui): add 7 Canadian universities to How It Works page

- Update supported universities list to include 12 total schools
- SFU, York, uOttawa, Ontario Tech, TMU, McGill, McMaster now displayed
- Grid automatically adjusts with 2-column responsive layout

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Update Onboarding Email Verification Flow

**Files:**
- Modify: `frontend/src/components/onboarding/VerifyEmailStep.tsx:25-32`

**Step 1: Add universities to onboarding SUPPORTED_UNIVERSITIES**

Replace lines 25-31 in `VerifyEmailStep.tsx`:

```typescript
const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
  { domain: "ontariotechu.ca", name: "Ontario Tech University" },
  { domain: "torontomu.ca", name: "Toronto Metropolitan University" },
  { domain: "mcgill.ca", name: "McGill University" },
  { domain: "mcmaster.ca", name: "McMaster University" },
];
```

**Note:** Legacy domains (`uoit.ca`, `ryerson.ca`) are NOT added here. Frontend only shows current domains in dropdown. Backend accepts legacy domains via the `SUPPORTED_DOMAINS` array mapping.

**Step 2: Test onboarding dropdown**

Run dev server and test onboarding flow:

```bash
npm run dev
```

Navigate to onboarding (requires Google sign-in):
1. Sign in with Google
2. Check university dropdown shows all 12 universities
3. Verify dropdown is scrollable and not cut off
4. Select each new university and verify domain appears correctly in email suffix

**Step 3: Test email verification with new domains**

For one new university (e.g., McGill):
1. Select "McGill University" from dropdown
2. Enter email prefix (e.g., "test.student")
3. Send verification email
4. Verify backend accepts `test.student@mcgill.ca`
5. Check that verification email is sent (check Firestore `mail` collection or email inbox)

**Step 4: Commit onboarding updates**

```bash
git add frontend/src/components/onboarding/VerifyEmailStep.tsx
git commit -m "feat(onboarding): add 7 Canadian universities to email verification

- Update university selector with 12 total options
- New domains: sfu.ca, yorku.ca, uottawa.ca, ontariotechu.ca, torontomu.ca, mcgill.ca, mcmaster.ca
- Frontend dropdown shows current domains only (legacy handled by backend)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Run Full Build and Fix Any Errors

**Files:**
- N/A (verification step)

**Step 1: Run TypeScript type check**

```bash
cd frontend
npm run typecheck
```

Expected: No type errors. If errors occur, they're likely from:
- Missing logo file references (check public/university-logos/ has all files)
- Array type mismatches (verify all university objects have `name` and `logo` fields)

**Step 2: Run linter**

```bash
npm run lint
```

Expected: No lint errors. Common issues:
- Unused imports
- Console.log statements
- Formatting issues (run `npm run lint:fix` to auto-fix)

**Step 3: Run production build**

```bash
npm run build
```

Expected: Build succeeds with no errors or warnings. Check:
- All logo assets copied to `dist/university-logos/`
- No missing module errors
- Bundle size reasonable (<2MB increase from logos)

**Step 4: Test built application**

```bash
npm run preview
```

Navigate through:
1. Landing page → Universities section (all 12 visible, grid clean)
2. How It Works → Supported universities (all 12 listed)
3. Onboarding → University selector (all 12 in dropdown)

**Step 5: If build passes, mark verification complete**

```bash
# No commit needed - verification step only
echo "✓ Build verification complete"
```

---

## Task 7: Firebase Functions Build and Deploy Verification

**Files:**
- N/A (verification step)

**Step 1: Build Firebase Functions**

```bash
cd firebase-functions/functions
npm run build
```

Expected: TypeScript compiles successfully with no errors.

**Step 2: Run Firebase Functions linter**

```bash
npm run lint
```

Expected: No lint errors. Common issues:
- Long lines (backend universities array)
- Use `npm run lint -- --fix` to auto-fix

**Step 3: Test Functions locally with emulator (optional)**

```bash
cd ../..  # Back to project root
firebase emulators:start --only functions,firestore
```

Test endpoint:
- Call `sendUniversityEmailVerification` with new domain (e.g., `test@mcgill.ca`)
- Verify function accepts request and returns success
- Check `emailVerifications` collection in Firestore emulator

**Step 4: Deploy to production (if applicable)**

```bash
firebase deploy --only functions
```

Expected: Functions deploy successfully. Check logs for:
- `sendUniversityEmailVerification` updated
- `verifyEmailToken` updated
- No runtime errors

**Step 5: Verify deployed functions work**

Test in production:
1. Go through onboarding with a new university email
2. Receive verification email
3. Complete verification successfully
4. Check Firestore `users` collection has correct `university` field

---

## Task 8: Update Documentation

**Files:**
- Create/Modify: `README.md` or `docs/universities.md` (if exists)

**Step 1: Document supported universities**

Add or update section in project README:

```markdown
## Supported Universities

LeetBoard currently supports verified students from these Canadian universities:

- University of Alberta
- University of British Columbia (UBC)
- University of Calgary
- University of Toronto
- University of Waterloo
- Simon Fraser University (SFU)
- York University
- University of Ottawa (uOttawa)
- Ontario Tech University (formerly UOIT)
- Toronto Metropolitan University (TMU, formerly Ryerson)
- McGill University
- McMaster University

### Legacy Domain Support

The following legacy email domains are also supported:
- `uoit.ca` → Ontario Tech University
- `ryerson.ca` → Toronto Metropolitan University

### Adding New Universities

To add a new university:
1. Add entry to `firebase-functions/functions/src/index.ts:SUPPORTED_UNIVERSITIES`
2. Add logo to `frontend/public/university-logos/`
3. Update `frontend/src/components/landing/UniversitiesSection.tsx`
4. Update `frontend/src/pages/HowItWorks.tsx:SUPPORTED_UNIVERSITIES`
5. Update `frontend/src/components/onboarding/VerifyEmailStep.tsx:SUPPORTED_UNIVERSITIES`
6. Run full build and deploy
```

**Step 2: Commit documentation**

```bash
git add README.md
git commit -m "docs: update supported universities list

- Document 12 supported Canadian universities
- Note legacy domain support for Ontario Tech and TMU
- Add instructions for adding new universities

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Final Integration Test

**Files:**
- N/A (end-to-end test)

**Step 1: Complete end-to-end onboarding flow**

Test with a real or test email from one of the new universities:

1. Sign in with Google account
2. Select "McGill University" (or another new school)
3. Enter university email: `test.student@mcgill.ca`
4. Send verification email
5. Check inbox and click verification link
6. Complete profile info (name, degree, graduation year)
7. Link LeetCode account (optional)
8. Navigate to dashboard
9. Check leaderboard includes your profile
10. Verify university displays correctly

**Step 2: Check public landing page**

1. Sign out
2. Navigate to home page
3. Verify universities section shows all 12 schools with logos
4. Click "How It Works"
5. Scroll to "Supported universities" section
6. Verify all 12 listed

**Step 3: Visual regression check**

Compare before/after screenshots:
- Landing page universities grid (should be 4 columns instead of 5)
- How It Works supported universities list
- Onboarding university dropdown
- Ensure no visual degradation or cramped spacing

**Step 4: Performance check**

- Page load time shouldn't increase significantly
- Logo assets should load quickly (<1s total)
- Dropdown should remain responsive with 12 items

**Step 5: Mark testing complete**

```bash
echo "✓ End-to-end integration test complete"
```

---

## Task 10: Create Pull Request and Summary

**Files:**
- N/A (Git/GitHub step)

**Step 1: Review all commits**

```bash
git log --oneline
```

Expected commits:
1. Backend: Add 4 new universities to Firebase
2. Assets: Add 7 university logos
3. UI: Update landing page grid
4. UI: Update How It Works page
5. Onboarding: Update email verification
6. Docs: Update supported universities list

**Step 2: Create summary of changes**

Files changed:
- `firebase-functions/functions/src/index.ts` - Added 6 university entries (4 new + 2 legacy)
- `frontend/public/university-logos/` - Added 7 logo files
- `frontend/src/components/landing/UniversitiesSection.tsx` - Added 7 universities
- `frontend/src/components/landing/UniversitiesSection.css` - Updated grid breakpoints
- `frontend/src/pages/HowItWorks.tsx` - Added 7 universities
- `frontend/src/components/onboarding/VerifyEmailStep.tsx` - Added 7 universities
- `README.md` - Documented supported universities

Universities added:
1. Simon Fraser University (SFU) - `sfu.ca`
2. York University - `yorku.ca`
3. University of Ottawa (uOttawa) - `uottawa.ca`
4. Ontario Tech University - `ontariotechu.ca` + legacy `uoit.ca`
5. Toronto Metropolitan University (TMU) - `torontomu.ca` + legacy `ryerson.ca`
6. McGill University - `mcgill.ca`
7. McMaster University - `mcmaster.ca`

Total: **12 supported universities** (up from 5)

**Step 3: Push branch and create PR**

```bash
git push origin zain
```

Create PR with title:
```
feat: Add 7 Canadian universities to platform
```

PR description:
```markdown
## Summary
Extends university support from 5 to 12 Canadian institutions, adding verified student access for SFU, York, uOttawa, Ontario Tech, TMU, McGill, and McMaster.

## Changes
- **Backend:** Added 6 domain entries (4 new universities + 2 legacy domains)
- **Frontend:** Updated 3 locations (landing grid, How It Works, onboarding)
- **Assets:** Added 7 university logos optimized for 100x100px display
- **UI:** Adjusted grid from 5-column to 4-column layout for better spacing

## Testing
- ✅ Full build passes (frontend + functions)
- ✅ Lint and typecheck pass
- ✅ End-to-end onboarding flow tested with new universities
- ✅ Email verification works with new domains
- ✅ Responsive grid tested at all breakpoints
- ✅ Legacy domains (uoit.ca, ryerson.ca) supported

## Visual
Landing page now displays 12 universities in a clean 4-column grid (desktop) with responsive 3/2/1 column layouts for smaller screens.

## Breaking Changes
None - purely additive changes.
```

**Step 4: Request review**

Tag relevant reviewers and await approval before merging.

---

## Implementation Complete

**Total Tasks:** 10
**Estimated Time:** 2-3 hours (including logo acquisition and testing)
**Complexity:** Low-Medium (mostly data additions, minimal logic changes)

**Success Criteria:**
- ✅ All 12 universities appear in landing page grid
- ✅ All 12 universities listed in How It Works
- ✅ All 12 universities available in onboarding dropdown
- ✅ Backend accepts all 12 primary domains + 2 legacy domains
- ✅ Email verification flow works for new universities
- ✅ No visual cramping or layout issues
- ✅ All builds and tests pass

**Next Steps:**
- Monitor for user sign-ups from new universities
- Collect feedback on logo quality/sizing
- Consider adding university-specific analytics
