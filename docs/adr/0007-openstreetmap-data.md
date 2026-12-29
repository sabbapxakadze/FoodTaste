# 0007 - Places come from OpenStreetMap, and the places list stays open

Accepted, 2026-12-29.

**Decision.** Import places from OpenStreetMap. Treat our places and branches as an [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) database: credit OpenStreetMap wherever it is shown, and offer the list to anyone before launch. Ratings, reviews, users and dishes live in separate tables that refer to places only by id and never copy their names, addresses or coordinates.

**Why.** The import saves most of the typing. Under the [Collective Database Guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) our own data stays separate. This is our reading, not legal advice; the lawyer should confirm it.

**Still to do before launch.** A credit on every screen with places or maps, a data licence page, and a downloadable places file.

**Rejected.** Typing every place by hand. Copying from Google, Wolt, Bolt Food or Glovo (their terms forbid it).
