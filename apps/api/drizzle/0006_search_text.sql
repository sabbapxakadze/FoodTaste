ALTER TABLE "dishes" ADD COLUMN "search_text" text GENERATED ALWAYS AS (ft_search_text(name_ka, name_en)) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "search_text" text GENERATED ALWAYS AS (ft_search_text(name_ka, name_en)) STORED NOT NULL;--> statement-breakpoint
CREATE INDEX "dishes_search_text" ON "dishes" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_search_text" ON "places" USING gin ("search_text" gin_trgm_ops);