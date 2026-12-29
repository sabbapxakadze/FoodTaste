# Database

PostgreSQL with Drizzle. Once the schema exists in code, the code is the truth and this file keeps only the ideas and rules.

Every table (except counters): `id` (UUID v7), `created_at`; editable ones also `updated_at`. Names are `snake_case`.

## Accounts

| Table | Main columns | Rules |
|---|---|---|
| `users` | email, email_verified_at?, username, display_name, password_hash?, bio, locale, is_private, role, age_confirmed_at, suspended_at? | email and username unique, stored lowercase. `avatar_key` and `home_city_id` arrive with photos and cities |
| `auth_identities` | user_id, provider, provider_user_id | unique (provider, provider_user_id) |
| `sessions` | user_id, family_id, token_hash, expires_at, rotated_at?, revoked_at? | only the hash is stored |
| `auth_tokens` | user_id?, email?, locale?, purpose, token_hash, expires_at, used_at? | verify email, reset password, Google sign-up. Registration and Google sign-up tokens have an email and no user yet |
| `user_favourites` | user_id, dish_id, position | at most 4; added with dishes |
| `rate_limits` | key, hits, window_started_at, blocked_until? | attempt counters; the key is its id |

## Places

| Table | Main columns | Rules |
|---|---|---|
| `countries` | code, name_ka, name_en, currency | |
| `cities` | country_id, slug, name_ka, name_en, time_zone, lat, lng | unique (country_id, slug) |
| `places` | slug, name_ka?, name_en?, category, status, merged_into_id?, created_by?, search_text | at least one name; status: active, closed, merged, hidden |
| `branches` | place_id, city_id, address_ka?, address_en?, lat, lng, status, osm_id?, delivery_links | `osm_id` unique |
| `dishes` | place_id, slug, name_ka?, name_en?, category, status, merged_into_id?, created_by?, search_text | unique (place_id, slug) |
| `branch_dishes` | branch_id, dish_id, last_price?, last_price_at? | unique (branch_id, dish_id) |
| `slug_redirects` | entity_type, old_path, entity_id | keeps old links working |

## Logs and social

| Table | Main columns | Rules |
|---|---|---|
| `logs` | user_id, branch_id, place_id, dish_id?, rating, worth_it?, price?, currency?, review?, visited_on, hidden_at?, hidden_reason? | rating 1-10; dish and branch belong to the same place |
| `log_photos` | log_id, storage_key, width, height, position | at most 4 |
| `likes` | user_id, target_type, target_id | unique per user and target |
| `comments` | user_id, target_type, target_id, body, hidden_at? | |
| `follows` | follower_id, followee_id, status | accepted or pending; not yourself |
| `blocks` | blocker_id, blocked_id | hides content both ways |
| `lists` | user_id, title, description?, kind, is_private | `kind`: custom or want_to_try (one per user) |
| `list_items` | list_id, dish_id?, place_id?, position | exactly one of dish or place |
| `notifications` | user_id, actor_id, type, target_type, target_id, read_at? | |

## Moderation

| Table | Main columns | Rules |
|---|---|---|
| `reports` | reporter_id?, target_type, target_id, reason, note?, status, resolved_by? | one open report per person and target |
| `audit_events` | actor_id?, action, success, reason?, target_type?, target_id?, ip?, details | written in the same transaction, never edited (IPs removed after 90 days) |

## Scores

`dish_stats` and `place_stats` (raters, average, score) are recalculated for the affected dish or place in the same transaction as a log change.

- Only each user's latest log counts, per dish, and per place for whole-place logs.
- `score = v/(v+m) * R + m/(v+m) * C`: `v` raters, `R` their average, `C` the average across all dishes (or places), `m = 5`. Tune `m` with real data.
- Averages are displayed from 3 raters.

## Search

`search_text` holds the lowercase Georgian and English names plus a Latin transliteration of the Georgian one, with a trigram index (`pg_trgm`). The same query finds duplicates before adding. Test with real Georgian names in phase 3.

## Deleting an account

Everything personal cascades. `created_by` and `reporter_id` become empty. Affected scores are recalculated.

## Indexes to start with

`logs (user_id, visited_on, id)`, `logs (dish_id, created_at, id)`, `logs (place_id, created_at, id)`, `follows (follower_id)`, `notifications (user_id, created_at, id)`, `branches (city_id)`. Add others only after measuring.
