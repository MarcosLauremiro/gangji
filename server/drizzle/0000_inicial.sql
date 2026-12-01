CREATE TABLE "cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"deck_id" text NOT NULL,
	"title" text NOT NULL,
	"text" text NOT NULL,
	"kind" text DEFAULT 'desafio' NOT NULL,
	"intensity" text DEFAULT 'leve' NOT NULL,
	"points" integer NOT NULL,
	"doses" integer,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"credit" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cards_code_unique" UNIQUE("code"),
	CONSTRAINT "cards_points_check" CHECK ("cards"."points" between 1 and 10),
	CONSTRAINT "cards_doses_check" CHECK ("cards"."doses" is null or "cards"."doses" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "custom_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"custom_deck_id" uuid NOT NULL,
	"title" text NOT NULL,
	"text" text NOT NULL,
	"points" integer DEFAULT 3 NOT NULL,
	"doses" integer,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_cards_points_check" CHECK ("custom_cards"."points" between 1 and 10),
	CONSTRAINT "custom_cards_doses_check" CHECK ("custom_cards"."doses" is null or "custom_cards"."doses" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "custom_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "decks" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"color" text NOT NULL,
	"audience" text DEFAULT 'todos' NOT NULL,
	"intensity" text DEFAULT 'leve' NOT NULL,
	"is_free" boolean DEFAULT false NOT NULL,
	"price_cents" integer,
	"store_product_id" text,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"notice" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "decks_store_product_id_unique" UNIQUE("store_product_id")
);
--> statement-breakpoint
CREATE TABLE "entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"product" text NOT NULL,
	"source" text NOT NULL,
	"transaction_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entitlements_transaction_id_unique" UNIQUE("transaction_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text DEFAULT 'anon' NOT NULL,
	"provider_id" text,
	"email" text,
	"display_name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_deck_id_decks_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_cards" ADD CONSTRAINT "custom_cards_custom_deck_id_custom_decks_id_fk" FOREIGN KEY ("custom_deck_id") REFERENCES "public"."custom_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_decks" ADD CONSTRAINT "custom_decks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cards_deck_status_idx" ON "cards" USING btree ("deck_id","status");--> statement-breakpoint
CREATE INDEX "custom_cards_deck_idx" ON "custom_cards" USING btree ("custom_deck_id");--> statement-breakpoint
CREATE INDEX "custom_decks_user_idx" ON "custom_decks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "entitlements_user_idx" ON "entitlements" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_provider_id_idx" ON "users" USING btree ("provider","provider_id");