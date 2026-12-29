-- Custom SQL migration file, put your code below! --
-- Search and duplicate checks compare these spellings. ft_latin must agree with
-- src/common/transliterate.ts (test/places-search.test.ts). Changing a function here does not
-- recompute the stored search_text columns: a later migration has to rebuild them.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
-- Lowercase, including the capital (Mtavruli) Georgian letters, whatever the database's locale.
CREATE FUNCTION ft_fold(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
RETURN lower(translate(input, 'ᲐᲑᲒᲓᲔᲕᲖᲗᲘᲙᲚᲛᲜᲝᲞᲟᲠᲡᲢᲣᲤᲥᲦᲧᲨᲩᲪᲫᲬᲭᲮᲯᲰᲱᲲᲳᲴᲵᲶᲷᲸᲹᲺᲽᲾᲿ', 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰჱჲჳჴჵჶჷჸჹჺჽჾჿ'));
--> statement-breakpoint
CREATE FUNCTION ft_latin(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
RETURN translate(
  replace(replace(replace(replace(replace(replace(replace(replace(replace(ft_fold(input), 'ჟ', 'zh'), 'ღ', 'gh'), 'შ', 'sh'), 'ჩ', 'ch'), 'ც', 'ts'), 'ძ', 'dz'), 'წ', 'ts'), 'ჭ', 'ch'), 'ხ', 'kh'),
  'აბგდევზთიკლმნოპრსტუფქყჯჰ',
  'abgdevztiklmnoprstupkqjh'
);
--> statement-breakpoint
CREATE FUNCTION ft_search_text(name_ka text, name_en text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN coalesce(ft_fold(name_ka), '') || ' ' || coalesce(ft_latin(name_ka), '') || ' ' || coalesce(ft_latin(name_en), '');
