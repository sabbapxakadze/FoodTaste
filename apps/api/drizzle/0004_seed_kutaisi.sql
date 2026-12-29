INSERT INTO "countries" ("id", "code", "name_ka", "name_en", "currency")
VALUES ('01a1f000-0000-7000-8000-000000000001', 'ge', 'საქართველო', 'Georgia', 'GEL');
--> statement-breakpoint
INSERT INTO "cities" ("id", "country_id", "slug", "name_ka", "name_en", "time_zone", "lat", "lng")
VALUES ('01a1f000-0000-7000-8000-000000000002', '01a1f000-0000-7000-8000-000000000001', 'kutaisi', 'ქუთაისი', 'Kutaisi', 'Asia/Tbilisi', 42.2679, 42.6946);
