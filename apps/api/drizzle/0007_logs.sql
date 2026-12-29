CREATE TABLE "dish_stats" (
	"dish_id" uuid PRIMARY KEY NOT NULL,
	"raters" integer NOT NULL,
	"average" double precision NOT NULL,
	"score" double precision NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dish_stats_values" CHECK ("dish_stats"."raters" > 0 and "dish_stats"."average" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "log_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"log_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"position" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "log_photos_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "log_photos_position_range" CHECK ("log_photos"."position" between 0 and 3),
	CONSTRAINT "log_photos_size" CHECK ("log_photos"."width" > 0 and "log_photos"."height" > 0)
);
--> statement-breakpoint
CREATE TABLE "logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"place_id" uuid NOT NULL,
	"dish_id" uuid,
	"rating" smallint NOT NULL,
	"worth_it" boolean,
	"price" numeric(10, 2),
	"currency" text NOT NULL,
	"review" text,
	"visited_on" date NOT NULL,
	"hidden_at" timestamp with time zone,
	"hidden_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "logs_rating" CHECK ("logs"."rating" between 1 and 10),
	CONSTRAINT "logs_price" CHECK ("logs"."price" > 0),
	CONSTRAINT "logs_review_length" CHECK (char_length("logs"."review") between 1 and 2000),
	CONSTRAINT "logs_visited_on" CHECK ("logs"."visited_on" >= date '2000-01-01'),
	CONSTRAINT "logs_hidden" CHECK (("logs"."hidden_at" is null) = ("logs"."hidden_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "place_stats" (
	"place_id" uuid PRIMARY KEY NOT NULL,
	"raters" integer NOT NULL,
	"average" double precision NOT NULL,
	"score" double precision NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "place_stats_values" CHECK ("place_stats"."raters" > 0 and "place_stats"."average" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reporter_id" uuid,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'open' NOT NULL,
	"resolved_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_target_type" CHECK ("reports"."target_type" in ('log', 'photo', 'place', 'user')),
	CONSTRAINT "reports_reason" CHECK ("reports"."reason" in ('spam', 'offensive', 'false_info', 'not_own_photo', 'other')),
	CONSTRAINT "reports_note_length" CHECK (char_length("reports"."note") <= 500),
	CONSTRAINT "reports_status" CHECK ("reports"."status" in ('open', 'dismissed', 'actioned'))
);
--> statement-breakpoint
ALTER TABLE "dish_stats" ADD CONSTRAINT "dish_stats_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_photos" ADD CONSTRAINT "log_photos_log_id_logs_id_fk" FOREIGN KEY ("log_id") REFERENCES "public"."logs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_stats" ADD CONSTRAINT "place_stats_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "log_photos_position" ON "log_photos" USING btree ("log_id","position");--> statement-breakpoint
CREATE INDEX "logs_user_visited" ON "logs" USING btree ("user_id","visited_on","id");--> statement-breakpoint
CREATE INDEX "logs_dish_visited" ON "logs" USING btree ("dish_id","visited_on","id");--> statement-breakpoint
CREATE INDEX "logs_place_visited" ON "logs" USING btree ("place_id","visited_on","id");--> statement-breakpoint
CREATE UNIQUE INDEX "reports_one_open" ON "reports" USING btree ("reporter_id","target_type","target_id") WHERE status = 'open';