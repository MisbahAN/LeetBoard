# University Standings Test Checklist

## Functional Testing

### Cloud Functions
- [ ] `rebuildUniversityStandingsCache` callable function works
- [ ] Cache documents created in `universityStandingsCache` collection
- [ ] Triggered automatically after leaderboard rebuild
- [ ] Handles empty leaderboards collection gracefully
- [ ] Handles universities with no students

### Frontend - Page Load
- [ ] Page loads without errors
- [ ] Loading skeletons display while fetching data
- [ ] Data displays after successful fetch
- [ ] Error message shown on fetch failure

### Frontend - Rankings Section
- [ ] University cards display in vertical list
- [ ] Trophy icons for top 3 ranks (gold, silver, bronze)
- [ ] Numeric ranks for rank 4+
- [ ] University logos display correctly
- [ ] Primary metric displays based on sort selection
- [ ] Supplementary stats (active students, this month, avg/student) display

### Frontend - Records Section
- [ ] 3 record cards display (longest streak, current streak, total solved)
- [ ] Correct champion university shown for each record
- [ ] "View record holder" button expands card
- [ ] Smooth expand/collapse animation
- [ ] User avatar displays (or initials fallback)
- [ ] Display name shows
- [ ] LeetCode username shows if public, "Private profile" if not
- [ ] "View LeetCode Profile" button appears only for public profiles
- [ ] Clicking profile button opens LeetCode in new tab

### Frontend - Search
- [ ] Search filters universities by name (case-insensitive)
- [ ] Search updates in real-time as user types
- [ ] Result count displays when searching
- [ ] "No universities found" message for empty results
- [ ] Clear search shows all universities again

### Frontend - Sort
- [ ] Sort dropdown has 4 options
- [ ] Changing sort fetches new cache document
- [ ] Rankings update correctly for each sort metric
- [ ] Primary metric label changes based on sort

### Frontend - Navigation
- [ ] "Universities" link appears in navbar
- [ ] Link is highlighted when on page
- [ ] Clicking link navigates to `/university-standings`
- [ ] Route registered in App.tsx

### Frontend - Auth Protection
- [ ] Redirects to onboarding if `onboardingComplete: false`
- [ ] Allows access if onboarding complete

## Edge Cases

### Data Edge Cases
- [ ] Empty standings data (no universities)
- [ ] Single university
- [ ] Tied metrics (same total solved, etc.)
- [ ] University with 1 student
- [ ] Private record holders

### UI Edge Cases
- [ ] Very long university names truncate properly
- [ ] Missing university logos handled gracefully
- [ ] Large metric values (10,000+) format with commas
- [ ] Mobile responsive layout works
- [ ] Small screens (< 640px) stack cards vertically

## Performance Testing
- [ ] Page loads in < 2 seconds
- [ ] Search filtering is instant (< 100ms)
- [ ] Expand/collapse animation is smooth (60fps)
- [ ] No memory leaks on sort change

## Browser Testing
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)
- [ ] Mobile Safari (iOS)
- [ ] Mobile Chrome (Android)

## Issues Found
_Document any issues discovered during testing_
