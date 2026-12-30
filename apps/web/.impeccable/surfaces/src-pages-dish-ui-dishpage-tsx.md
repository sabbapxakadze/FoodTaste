---
version: 1
slug: "src-pages-dish-ui-dishpage-tsx"
primary_target: "src/pages/dish/ui/DishPage.tsx"
related_targets: []
---

# Dish page (first screen of the new look)

Scope: the whole web app; the dish page set the look. Mode: Operate. Audience: someone deciding what to order; phone and desktop equally.
Proof: score, number of ratings, latest price, photos and reviews from the API. Constraints: both themes, Georgian and English, not a delivery app, like Letterboxd but not a copy.
Lists (reviews, diary, places, dishes without a photo) are rows under hairline rules, not panels: a panel per row read as a card wall.

## Direction contract

- THESIS: A quiet food diary where the photo and one big score answer "should I order this"; refuses the delivery-app card wall.
- OWN-WORLD: Warm-neutral ground, both themes; one orange accent; Noto Serif Georgian for names and scores, Noto Sans Georgian for the rest; rounded photos; hairline rules between reviews.
- STORY: See the dish, see the score and how many rated it, check the price, read people, rate it.
- FIRST VIEWPORT: Wide dish photo, then name in both alphabets at left and the large score with count at right, then price, "worth it", the score spread and "Rate this dish", above the other photos. On phones the photo runs edge to edge.
- FORM: Photo diary, picked by the owner on the decision page (model-pick), seed:1b8d05b8180f735f. Motion: page fades out and rises in, and nothing else animates on arrival; controls respond to press; reduced motion turns it off.
- FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
