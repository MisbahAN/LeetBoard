# LeetBoard

University-only LeetCode leaderboard for verified students.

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

To add a new university to LeetBoard:

1. **Backend**: Add entry to `firebase-functions/functions/src/index.ts:SUPPORTED_UNIVERSITIES`
   ```typescript
   { domain: "newuniversity.ca", name: "New University" }
   ```

2. **Frontend Config**: Add entry to `frontend/src/config/universities.ts:SUPPORTED_UNIVERSITIES`
   ```typescript
   {
     name: "New University",
     logo: "/university-logos/newuniversity.png",
     domain: "newuniversity.ca",
   }
   ```

3. **Logo Asset**: Add optimized logo to `frontend/public/university-logos/newuniversity.png`
   - Format: PNG with transparent background preferred
   - Dimensions: 500x500px minimum
   - File size: <100KB recommended

4. **Verification**: Run full build and test onboarding flow
   ```bash
   cd frontend && npm run build
   cd ../firebase-functions/functions && npm run build
   ```

The central config file automatically updates all three frontend locations:
- Landing page universities grid
- How It Works page
- Onboarding email verification dropdown
