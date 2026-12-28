# FoodTaste product spec

Status: **draft, waiting for approval** (2026-12-28). Phases are in [roadmap.md](roadmap.md).

Items marked **(proposed)** are choices not discussed yet. Change any of them.

## 1. What it is

A social food diary. You log the exact dish you ate, or the whole place, rate it and say whether it was worth the price. Others use this to decide **what to order and where**.

- Starts in Georgia, Kutaisi first. Other cities and countries are added as data.
- Georgian and English.
- Web first, then iOS, then Android.
- Only places you can visit. No home recipes.

## 2. Who uses it

| Role | Can |
|---|---|
| Visitor (not signed in) | Read public pages and search **(proposed)** |
| User | Log, rate, review, follow, comment, make lists, add places and dishes, report |
| Moderator | Review reports, hide content, edit and merge places and dishes |
| Admin | Everything a moderator can, plus manage moderators, cities and countries |
| Place owner (phase 7) | Claim a place, correct its details, reply to reviews |

## 3. Core ideas

| Thing | Meaning | Example |
|---|---|---|
| Place | A restaurant, cafe or fast-food business | a burger chain |
| Branch | One location of a place, in one city | the one on Tsereteli Street |
| Dish | A menu item of a place, shared by its branches. Food, drink or dessert | Cheeseburger |
| Log | One visit record by one user: a dish at a branch, or the branch as a whole | "Cheeseburger, 8/10, 14 lari" |

A place with one location simply has one branch. The app does not show the word "branch" in that case.

## 4. What a user can do

### Log
1. Choose a branch (search, or pick from those nearby).
2. Choose a dish, add a missing one, or log the place as a whole.
3. Rate from 1 to 10, whole numbers.
4. Optional: review (up to 2,000 characters), "worth the price?" (yes or no), price paid, up to 4 photos **(proposed)**, visit date (today by default).

Only the branch and the rating are required. A user can edit or delete their own logs.

### Diary and profile
- Diary: own logs by date, filtered by city, place or rating.
- Profile: photo, name, username, bio, home city, four favourite dishes, counts, ratings chart, recent logs, lists.

### Find
- Search places and dishes in Georgian or English, with typos.
- Filter by country, city, category and rating.
- City page: top dishes and places, recently logged.

### Social
- Follow people. Feed of their logs, newest first.
- Like and comment on logs and lists.
- Lists of dishes or places, public or private, in your order.
- "Want to try": one tap saves a dish or place.
- Notifications: new follower, follow request, like, comment, reply.
- Block a user: neither side sees the other's content.

### Account
- Sign in with email or Google (Apple added with iOS).
- Public profile by default. A private profile shows logs only to approved followers.
- Choose language, delete the account.

## 5. Rules

### Ratings
- A dish's score counts **only each user's latest rating** of it, so logging ten times does not count ten times.
- A place's score comes from **whole-place logs only**, not from its dish ratings. The place page shows both separately. **(proposed)**
- An average is shown from 3 ratings up. Below that, the page shows the number of ratings. **(proposed)**
- "Top" lists use a weighted score, so one 10/10 does not beat fifty ratings averaging 9.
- Private users' ratings count in averages, without showing who they are. **(proposed)**

### Prices
- The price belongs to a dish at a branch. A dish page shows the latest reported price with its date.
- Currency comes from the country.

### Adding places and dishes
- Any signed-in user can add them.
- Before saving, the app shows similar names, including the same name in the other alphabet.
- Names are stored in Georgian and English. One of the two is enough to start.
- Daily limits on new additions, to stop spam. **(proposed)**
- A moderator can merge duplicates. Logs move to the kept entry and old links redirect.
- A closed place stays visible and is marked closed.

### Photos
- Re-encoded on upload, which removes location and camera data.
- Only the user's own photos. No menu or logo pictures taken from other sites.

### Moderation
- Anyone signed in can report a log, comment, photo, place or user.
- A moderator can dismiss, hide or remove, and can suspend an account. Each action is recorded.
- The author is told when their content is hidden and why.
- A basic word filter runs on new text, in both languages.
- A low rating alone is never a reason to remove a review.
- Contact details are published in the app.

### Deleting an account
- Profile, logs, photos, comments, lists and follows are deleted.
- Places and dishes they added remain, without their name.

## 6. Screens

| Screen | Address | Signed out |
|---|---|---|
| Home: feed, or popular in your city if the feed is empty | `/` | Landing page |
| City | `/ge/kutaisi` | Yes |
| Place | `/ge/kutaisi/place-name` | Yes |
| Dish | `/ge/kutaisi/place-name/dish-name` | Yes |
| Log (one review and its comments) | `/logs/id` | Yes |
| Search | `/search` | Yes |
| New or edit log | `/log/new` | No |
| Add place, add dish | `/places/new` | No |
| Profile: diary, lists | `/u/username` | Public profiles |
| List | `/lists/id` | Public lists |
| Want to try | `/want-to-try` | No |
| Notifications | `/notifications` | No |
| Settings | `/settings` | No |
| Sign in, register | `/login`, `/register` | Yes |
| Moderation queue | `/admin` | No |
| Terms, privacy, contact | `/terms`, `/privacy`, `/contact` | Yes |

The language prefix in addresses is decided in the architecture document.

## 7. Data

```
Country 1─* City 1─* Branch *─1 Place 1─* Dish
Branch *─* Dish            (availability and latest price)
User 1─* Log *─1 Branch
Log  *─0..1 Dish           (empty means the whole place)
Log 1─* Photo, Comment, Like
User *─* User              (follow, block)
User 1─* List 1─* ListItem (a dish or a place)
User 1─* Notification
Report ─> log | comment | photo | place | user
AuditEvent                 (who changed what, never edited)
```

## 8. Data sources

- Places: imported from OpenStreetMap with credit, checked by hand, then completed by users.
- Dishes and prices: added by users and by you.
- No copying from Wolt, Bolt Food, Glovo or Google. A branch page may link to its page in a delivery app.

## 9. Money

Version 1 is free. Later: paid business accounts for places, and clearly labelled sponsored placement. Payment never changes a score or removes an honest review.

## 10. Not in version 1

Ordering or delivery, reservations, private messages, home recipes, paid features, automatic recommendations.

## 11. Open questions

| Question | Needed by |
|---|---|
| Final name | Phase 5 |
| Minimum age for an account (ask the lawyer) | Phase 2 |
| Your responsibility for what users post (ask the lawyer) | Phase 8 |
| Does the OpenStreetMap license require publishing our places data? | Phase 3 |
