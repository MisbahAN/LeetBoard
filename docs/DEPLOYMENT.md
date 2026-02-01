# LeetBoard Production Deployment Guide

## Overview

This guide covers deploying LeetBoard to production with Firebase Cloud Functions and Vercel.

## Prerequisites

- Firebase Project created (https://firebase.google.com)
- Vercel account (https://vercel.com)
- GitHub repository access
- Node.js 20 installed locally (enforced via `.nvmrc`)
- Firebase CLI installed: `npm install -g firebase-tools`
- Domain purchased and DNS access (optional, for custom domain)

## Architecture

```
Frontend: React/TypeScript → Vercel (CDN, automatic deploys)
Backend: Cloud Functions → Firebase (Node.js 20)
Database: Firestore (Firebase managed)
Auth: Firebase Auth + Google OAuth
Email: Firebase Trigger Email Extension
Task Scheduling: Cloud Scheduler
```

## Part 1: Backend Deployment (Cloud Functions + Firestore)

### Step 1.1: Create Firebase Project

1. Visit [Firebase Console](https://console.firebase.google.com)
2. Click "Create Project"
3. Enter project name: `leetboard-prod`
4. Disable Google Analytics (optional)
5. Create project

### Step 1.2: Initialize Firebase in Repository

```bash
# Login to Firebase
firebase login

# List available projects (verify your project)
firebase projects:list

# Set default project in .firebaserc
firebase use --add

# Select project: leetboard-prod
# Alias: production (or default)
```

This updates `.firebaserc` with your project configuration.

### Step 1.3: Configure Firestore

1. In Firebase Console → Firestore
2. Create database
3. Choose region: `nam5` (North America - optimal for Canadian universities)
4. Start in production mode (security rules configured)

### Step 1.4: Configure Cloud Functions Secrets

Store sensitive API keys securely using Firebase Secrets Manager (replaces `.env.local`):

```bash
# Set Render API key
firebase functions:secrets:set LEETBOARD_API_KEY \
  --project=leetboard-prod

# You'll be prompted to paste your Render API key
# If you don't have one:
# 1. Visit https://render-api.leetboard.com (or your proxy URL)
# 2. Generate API key from user settings
# 3. Copy and paste when prompted

# Verify secrets
firebase functions:secrets:list --project=leetboard-prod
```

**Important:** All sensitive configuration should use Firebase Secrets Manager. Never commit `.env.local` files to version control.

### Step 1.5: Configure Email Extension

Firebase needs SMTP configured for email verification:

1. **Option A: Using Gmail (Free)**
   - Firebase Console → Extensions → Firestore Trigger Email
   - Configure SMTP:
     - SMTP Host: `smtp.gmail.com`
     - SMTP Port: `465` (SSL)
     - SMTP Username: Your Gmail address
     - SMTP Password: [Generate App Password](https://myaccount.google.com/apppasswords)
   - Set FROM email: `noreply@yourdomain.com` (or Gmail address)

2. **Option B: Using SendGrid (Recommended)**
   - Create SendGrid account (https://sendgrid.com)
   - Generate API key
   - Configure in Firebase Extension with SendGrid SMTP

### Step 1.6: Verify Firestore Configuration

```bash
# Check firestore.rules deployed
firebase firestore:rules:list --project=leetboard-prod

# Check indexes
firebase firestore:indexes --project=leetboard-prod
```

### Step 1.7: Deploy Cloud Functions

```bash
cd firebase-functions/functions

# Verify Node.js version matches .nvmrc
node --version  # Should be 20.x

# Install dependencies
npm ci

# Build TypeScript
npm run build

# Deploy functions and rules
firebase deploy --project=leetboard-prod

# Monitor deployment
firebase functions:list --project=leetboard-prod
```

**Expected Output:**
```
✔ Deploy complete!

✔ Functions deployed successfully:
  - ingestLeetCodeProfile
  - generateLeetcodeVerificationCode
  - verifyLeetcodeProfile
  - sendVerificationEmail
  - saveProfileInfo
  ... (11 total functions)

✔ Firestore rules deployed
✔ Indexes updated
✔ Extensions updated
```

### Step 1.8: Verify Backend

```bash
# Test Cloud Function
firebase functions:describe sendVerificationEmail --project=leetboard-prod

# Check logs
firebase functions:log --project=leetboard-prod
```

---

## Part 2: Frontend Deployment (Vercel)

### Step 2.1: Connect GitHub to Vercel

1. Visit https://vercel.com/import
2. Click "Import Project"
3. Select "GitHub"
4. Authorize Vercel to access GitHub
5. Find and import `leetboard` repository
6. Select `frontend` as root directory
7. Click "Import"

### Step 2.2: Configure Build Settings

Vercel should auto-detect, but verify:

- **Framework:** React
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Root Directory:** `frontend`

### Step 2.3: Set Environment Variables

In Vercel Dashboard → Settings → Environment Variables:

Add these variables (get values from Firebase Console):

```
# Firebase Configuration
VITE_FIREBASE_API_KEY=<Web API Key from Firebase Console>
VITE_FIREBASE_AUTH_DOMAIN=leetboard-prod.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=leetboard-prod
VITE_FIREBASE_STORAGE_BUCKET=leetboard-prod.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=<Sender ID from Firebase Console>
VITE_FIREBASE_APP_ID=<App ID from Firebase Console>

# Render API Configuration
VITE_LEETCODE_API_URL=https://leetboard-ccvm.onrender.com
VITE_LEETCODE_API_KEY=<Your Render API key>
```

**Where to find Firebase values:**
1. Firebase Console → Project Settings
2. Scroll to "Your apps" section
3. Copy values for web app

### Step 2.4: Configure Custom Domain (Optional)

1. Vercel Dashboard → Settings → Domains
2. Add domain: `leetboard.dev` (or your domain)
3. Vercel provides CNAME: `cname.vercel.sh`
4. Update domain registrar:
   - Add CNAME record: `@ → cname.vercel.sh`
   - Or use Vercel nameservers (preferred)
5. Wait for DNS propagation (5-30 minutes)
6. SSL certificate auto-provisioned by Vercel

### Step 2.5: Verify Deployment

1. Visit deployment URL (from Vercel Dashboard)
2. Check all routes load correctly
3. Verify environment variables loaded (no 404s)
4. Test user registration flow
5. Verify email verification works
6. Test LeetCode profile linking

---

## Part 3: Pre-Deployment Checklist

Before going live, verify everything:

**Backend:**
- [ ] Firebase project created
- [ ] Firestore database created in `nam5` region
- [ ] Firestore security rules deployed
- [ ] Firestore indexes deployed (verify all 17 indexes)
- [ ] Cloud Functions secrets configured (`LEETBOARD_API_KEY`)
- [ ] Email extension configured with SMTP
- [ ] All 11 Cloud Functions deployed successfully
- [ ] Cloud Scheduler has hourly sync scheduled
- [ ] Node.js version 20 verified in Cloud Functions settings

**Frontend:**
- [ ] Vercel project created and linked to GitHub
- [ ] All environment variables set in Vercel
- [ ] Frontend builds and deploys automatically
- [ ] Custom domain configured (if applicable)
- [ ] SSL certificate valid
- [ ] Node.js 20.x pinned in vercel.json

**Code Quality:**
- [ ] `.nvmrc` file present with Node 20
- [ ] All package.json files have correct `engines` field
- [ ] No `.env.local` files committed to version control
- [ ] GitHub CI/CD workflow uses Node 20
- [ ] TypeScript builds successfully

**Verification:**
- [ ] Application accessible at production URL
- [ ] User registration works end-to-end
- [ ] Email verification flow works
- [ ] LeetCode profile linking works
- [ ] Leaderboards display correctly
- [ ] University standings calculate correctly
- [ ] Cloud Function logs show no errors

---

## Part 4: Post-Deployment Verification

### Immediate (first 24 hours)

```bash
# Monitor Cloud Function logs
firebase functions:log --tail --project=leetboard-prod

# Check error rate
# Firebase Console → Cloud Functions → Monitoring
```

### Functional Testing

1. **User Registration**
   - Register with valid university email
   - Verify email verification works
   - Verify user appears in leaderboards

2. **LeetCode Linking**
   - Link valid LeetCode profile
   - Verify profile data syncs correctly
   - Verify leaderboard updates

3. **Leaderboards**
   - Verify all 4 sort metrics work (totalSolved, solvedLast30, currentStreak, longestStreak)
   - Verify public/private filtering works
   - Verify university standings calculate

### Performance Monitoring

1. Firebase Console → Cloud Functions → Monitoring
   - Check execution time (should be < 1s for most functions)
   - Check memory usage (should be < 256MB)
   - Check error rate (should be 0%)

2. Vercel Analytics
   - Check page load times
   - Check Core Web Vitals
   - Monitor resource usage

---

## Part 5: Maintenance

### Weekly
- [ ] Monitor Cloud Function logs
- [ ] Check error rates
- [ ] Verify scheduled jobs ran successfully

### Monthly
- [ ] Review Cloud Logging
- [ ] Check database size growth
- [ ] Review billing/costs
- [ ] Update dependencies (npm update)

### Quarterly
- [ ] Review performance metrics
- [ ] Plan scaling if needed
- [ ] Review security rules
- [ ] Backup Firestore data

---

## Node.js Version Management

LeetBoard uses Node.js 20.x across all environments:

- **Local Development:** Use `nvm use` (enforced via `.nvmrc`)
- **Cloud Functions:** Engine pinned to Node 20 in `package.json`
- **Vercel Frontend:** Engine pinned to 20.x in `vercel.json`
- **CI/CD Workflows:** GitHub Actions configured for Node 20

This ensures consistency across development, testing, and production.

---

## Troubleshooting

### Cloud Functions Not Deploying

**Problem:** `firebase deploy` fails

**Solutions:**
1. Check Node.js version: `node --version` (should be 20.x)
2. Run `nvm use` to sync with `.nvmrc`
3. Check firebase-cli version: `firebase --version`
4. Check billing account linked: Firebase Console → Billing
5. Check Cloud Functions API enabled: Firebase Console → APIs & Services

### Environment Variables Not Loading

**Problem:** Build succeeds but variables are undefined

**Solutions:**
1. Verify all `VITE_*` variables are set in Vercel
2. Verify variables use correct prefix (VITE_ for frontend)
3. Redeploy after setting variables
4. Check `.env.example` has correct variable names

### Email Not Sending

**Problem:** Verification emails not received

**Solutions:**
1. Check SMTP configuration in Firebase Extension
2. Verify from email address is correct
3. Check Cloud Logging for SMTP errors: Firebase Console → Logging
4. Gmail: Verify "Less Secure Apps" is enabled (or use App Password)

### Leaderboard Not Updating

**Problem:** User's stats don't appear in leaderboard

**Solutions:**
1. Verify `scheduledSyncAllUsers` is running: Firebase Console → Cloud Scheduler
2. Check Cloud Function logs for errors
3. Verify LeetCode profile is public
4. Wait for next scheduled run (hourly at :00)

---

## Scaling Considerations

### Current Limits
- Firestore: Handles millions of reads/writes per day
- Cloud Functions: 10 concurrent functions (can increase)
- Leaderboard size: Tested with 1000+ users

### When to Scale
- **Firestore reads/writes exceed quota:** Upgrade to higher plan
- **Cloud Functions timeout:** Increase timeout or split logic
- **Cache hit rate drops:** Increase cache size or frequency

### Recommended Upgrades
1. Cloud Functions: Increase `maxInstances` from 10 to 50+ as load grows
2. Firestore: Use data partitioning if > 100,000 users
3. Add Redis caching layer if response times exceed 500ms

---

## Rollback Procedure

If something goes wrong in production:

### Rollback Frontend (Vercel)
1. Vercel Dashboard → Deployments
2. Find last working deployment
3. Click "Promote to Production"
4. Changes live in < 1 minute

### Rollback Cloud Functions
1. Firebase Console → Cloud Functions
2. Delete problematic function version
3. Redeploy from last working commit
4. Changes live in < 5 minutes

### Rollback Firestore Data
1. Firebase Console → Firestore → Backups
2. Restore from daily backup (if available)
3. Note: This requires manual approval from Firebase team

---

## Support & Documentation

- Firebase Documentation: https://firebase.google.com/docs
- Cloud Functions: https://firebase.google.com/docs/functions
- Firestore: https://firebase.google.com/docs/firestore
- Vercel: https://vercel.com/docs
- Node.js 20: https://nodejs.org/docs/latest-v20.x/api/

For issues, check:
1. Cloud Logging (Firebase Console)
2. Vercel Deployment Logs
3. GitHub Actions CI/CD logs
4. Function error messages in Firebase Console

---

**Last Updated:** 2026-02-01
**Current Version:** 1.0
**Node.js Version:** 20.x
**Firebase Compatibility:** ✓ Verified for Node 20
