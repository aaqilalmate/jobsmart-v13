# Jobsmart.lk: handover

## What changed in the design

- All public pages have a new navy and orange design with subtle animations: home, jobs, job details, advertise and its apply form, interview prep, blog, about, contact, track, privacy, terms, and the CEO, Founder and MD profiles. Category and district pages use the new jobs page.
- Animations respect the visitor's reduced-motion setting.
- Some headings, introductions, labels and placeholders were reworded. The Privacy and Terms section wording is the same.
- Tablets now have a button to open the job filters. On the contact page, the phone number and email are now links.
- Images moved from the old folder to `public/assets/media`. Old image links are redirected on Cloudflare Pages.

## What changed for security

- **Logins:** admin, staff and referrer sign-in use Firebase Authentication. There are no passwords or two-factor keys in the code, and the site no longer saves passwords in the database.
- **Roles:** each person's role comes from the document `admins/{uid}`, where `uid` is their Firebase Authentication user ID. This covers admins, staff and referrers.
- **Sign in with email:** admins and referrers use their email. Staff can use their email, or their username if their login email is `username@staff.jobsmart.lk`.
- **Two-factor:** the old in-code two-factor login was removed. Use Firebase Authentication multi-factor sign-in for a second step. The login screen does not support it yet, so it needs a small addition before you turn it on.
- **New accounts** created in the admin portal get a real Firebase login. To help someone who forgot a password, the portal emails a reset link.
- **Server:** admin endpoints check the person's Firebase sign-in and role on every request. `SESSION_SECRET` is no longer used.
- **Database rules:** `firestore.rules` was rewritten. Visitors can read public content only and create only what the forms need. They can also upgrade or add a receipt to their own submission by its private ID, and raise view counters by one. Admins, staff and referrers get what their role needs.
- **Tracking:** the Track page needs the job reference and the phone or email used. Searching by phone or email alone was removed because it exposed other people's submissions.
- **Duplicate check:** a visitor's new vacancy is compared with published vacancies only. Admins still see the full comparison.

## Setup before launch

The new site and the new rules must go live together, after step 4. Otherwise people cannot sign in, or forms will fail. Make a Firestore backup first.

1. In the Firebase console, open Authentication. Turn on Email/Password (and Google if you use it). Add your domain to the authorised domains.
2. Create a login for each existing admin, staff member and referrer. **Its UID must be the same as that person's existing document ID in `admins`**, so their links, earnings and call records stay connected. Use the Firebase CLI command `firebase auth:import users.json`, with entries like this:

   ```json
   { "users": [ { "localId": "EXISTING_DOCUMENT_ID", "email": "person@example.com" } ] }
   ```

   Then send each person a password reset email from the console. If a login with that email already exists under another UID, sort that out first. An account whose email has no real inbox needs a working email, or a password set with the Firebase Admin SDK.
3. For a brand-new Super Admin, create the user in the console and then create `admins/{uid}` with these fields: `id` (the same uid), `username`, `email`, `full_name`, `role` = `super_admin`, `portal_access` = `admin`, `is_active` = `true`. The old automatic Super Admin access for two email addresses was removed.
4. Test `firestore.rules` in the Firebase emulator or the Rules Playground. They have been checked for syntax only. Test each public form and each portal.
5. Publish the new rules to this project's Firestore database and deploy the new site at the same time.
6. Sign in as Super Admin. In the security screen, press **Remove Old Stored Passwords**. This deletes `password`, `password_plain` and two-factor fields from account records. Do this soon: until then, admins can still read them.
7. Open **Advertisement Requests** and the **Referrers** screen once as a Super Admin. This makes older submissions trackable and older referral links work with the new rules.
8. Treat every old password and two-factor key as leaked. Change them everywhere they were reused. Review the `admins`, `custom_roles` and `bank_accounts` records for anything you do not recognise.
9. Remove old project `.zip` files from the live site and delete public copies of the old code.
10. Set the server environment variables if you run `server.ts`. `GEMINI_API_KEY` is optional; it powers the admin "Smart Paste" job import, which falls back to a built-in parser.

## Known limits

- A published job is readable as a whole document, including internal fields such as the referrer's name and email.
- The rules cannot calculate balances. Check the balance before paying a withdrawal.
- Turn on Firebase App Check to reduce automated abuse of the public forms.
- Analytics numbers come from visitors' browsers and can be inflated.

## Run it on your computer

1. Install Node.js 20.19 or later in the 20 series, or 22.12 or later.
2. Open a terminal in this folder. On Windows, use a folder path without `&` in its name.
3. Run `npm install --legacy-peer-deps`
4. Run `npm run dev`

The site connects to the live Firebase database. Forms submitted while testing are saved as real data.

## Build and publish

1. Run `npm run build`
2. Remove any `.zip` files from `dist`.
3. Upload the `dist` folder to Cloudflare Pages as before.

## Not tested

- Form submissions on the live database.
- The admin, staff and referrer portals with real Firebase logins.
- The new rules in an emulator.
- A single blog post page, and the WhatsApp apply button on a job with a WhatsApp number.
- A fresh `npm install`.
