CREATE TABLE "branch_dishes" (
	"branch_id" uuid NOT NULL,
	"dish_id" uuid NOT NULL,
	"last_price" numeric(10, 2),
	"last_price_at" timestamp with time zone,
	CONSTRAINT "branch_dishes_branch_id_dish_id_pk" PRIMARY KEY("branch_id","dish_id"),
	CONSTRAINT "branch_dishes_price" CHECK ("branch_dishes"."last_price" > 0)
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"place_id" uuid NOT NULL,
	"city_id" uuid NOT NULL,
	"address_ka" text,
	"address_en" text,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"osm_id" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "branches_osm_id_unique" UNIQUE("osm_id"),
	CONSTRAINT "branches_position" CHECK ("branches"."lat" between -90 and 90 and "branches"."lng" between -180 and 180),
	CONSTRAINT "branches_status" CHECK ("branches"."status" in ('active', 'closed', 'merged', 'hidden'))
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"country_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name_ka" text NOT NULL,
	"name_en" text NOT NULL,
	"time_zone" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "countries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name_ka" text NOT NULL,
	"name_en" text NOT NULL,
	"currency" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "countries_code_unique" UNIQUE("code"),
	CONSTRAINT "countries_code" CHECK ("countries"."code" ~ '^[a-z]{2}$')
);
--> statement-breakpoint
CREATE TABLE "dishes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"place_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name_ka" text,
	"name_en" text,
	"category" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"merged_into_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dishes_name" CHECK ("dishes"."name_ka" is not null or "dishes"."name_en" is not null),
	CONSTRAINT "dishes_category" CHECK ("dishes"."category" in ('food', 'drink', 'dessert')),
	CONSTRAINT "dishes_status" CHECK ("dishes"."status" in ('active', 'closed', 'merged', 'hidden'))
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" uuid PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name_ka" text,
	"name_en" text,
	"category" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"merged_into_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_slug_unique" UNIQUE("slug"),
	CONSTRAINT "places_name" CHECK ("places"."name_ka" is not null or "places"."name_en" is not null),
	CONSTRAINT "places_category" CHECK ("places"."category" in ('restaurant', 'cafe', 'fast_food')),
	CONSTRAINT "places_status" CHECK ("places"."status" in ('active', 'closed', 'merged', 'hidden'))
);
--> statement-breakpoint
ALTER TABLE "branch_dishes" ADD CONSTRAINT "branch_dishes_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branch_dishes" ADD CONSTRAINT "branch_dishes_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_country_id_countries_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."countries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_merged_into_id_dishes_id_fk" FOREIGN KEY ("merged_into_id") REFERENCES "public"."dishes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_merged_into_id_places_id_fk" FOREIGN KEY ("merged_into_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "branch_dishes_dish_id" ON "branch_dishes" USING btree ("dish_id");--> statement-breakpoint
CREATE INDEX "branches_city_id" ON "branches" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "branches_place_id" ON "branches" USING btree ("place_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cities_country_slug" ON "cities" USING btree ("country_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "dishes_place_slug" ON "dishes" USING btree ("place_id","slug");