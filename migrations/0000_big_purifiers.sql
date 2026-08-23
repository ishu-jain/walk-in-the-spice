CREATE TYPE "public"."order_status" AS ENUM('New', 'Pending', 'Confirmed', 'Preparing', 'Ready', 'Delivered', 'Cancelled');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('Delivery', 'Pickup');--> statement-breakpoint
CREATE TYPE "public"."side_choice" AS ENUM('Rotis', 'Rice');--> statement-breakpoint
CREATE TABLE "categories" (
	"name" text PRIMARY KEY NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curry_selections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_for_date" date NOT NULL,
	"curry_name" text NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "curry_selections_order_for_date_curry_name_unique" UNIQUE("order_for_date","curry_name")
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text DEFAULT '' NOT NULL,
	"mobile_raw" text NOT NULL,
	"mobile_normalized" text NOT NULL,
	"email" text,
	"delivery_address" text,
	"postcode" text,
	"suburb" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_mobile_normalized_unique" UNIQUE("mobile_normalized")
);
--> statement-breakpoint
CREATE TABLE "daily_menu_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"menu_date" date NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"price_today" numeric(10, 2),
	"available" boolean DEFAULT true NOT NULL,
	"ordering_enabled" boolean DEFAULT true NOT NULL,
	"max_qty" integer,
	"description" text,
	"side_items" text,
	"deal_qty" integer,
	"deal_price" numeric(10, 2),
	CONSTRAINT "daily_menu_items_menu_date_menu_item_id_unique" UNIQUE("menu_date","menu_item_id")
);
--> statement-breakpoint
CREATE TABLE "delivery_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postcode" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"delivery_fee" numeric(10, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"default_price" numeric(10, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"is_regular" boolean DEFAULT false NOT NULL,
	"category" text,
	"has_side_choice" boolean DEFAULT false NOT NULL,
	"curry_options" text[],
	"curry_choice_count" integer,
	"curry_serving_size" integer DEFAULT 1 NOT NULL,
	"roti_count" integer DEFAULT 0 NOT NULL,
	"paratha_count" integer DEFAULT 0 NOT NULL,
	"rice_count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "menu_items_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"menu_item_id" uuid,
	"menu_item_name" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"line_item_total" numeric(10, 2) NOT NULL,
	"rotis" integer DEFAULT 0 NOT NULL,
	"parathas" integer DEFAULT 0 NOT NULL,
	"rice" integer DEFAULT 0 NOT NULL,
	"side_choice" "side_choice",
	"special_instructions" text
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "orders_order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"order_for_date" date NOT NULL,
	"customer_id" uuid NOT NULL,
	"order_type" "order_type" NOT NULL,
	"delivery_postcode" text,
	"delivery_address" text,
	"delivery_fee" numeric(10, 2) DEFAULT '0' NOT NULL,
	"subtotal" numeric(10, 2) NOT NULL,
	"total" numeric(10, 2) NOT NULL,
	"payment_status" text,
	"status" "order_status" DEFAULT 'New' NOT NULL,
	"spice_level" text,
	"notes" text,
	"total_rotis" integer DEFAULT 0 NOT NULL,
	"total_parathas" integer DEFAULT 0 NOT NULL,
	"total_rice" integer DEFAULT 0 NOT NULL,
	"stripe_payment_intent_id" text,
	"stripe_checkout_session_id" text,
	CONSTRAINT "orders_stripe_payment_intent_id_unique" UNIQUE("stripe_payment_intent_id")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"timezone" text DEFAULT 'Australia/Sydney' NOT NULL,
	"daily_cutoff_time" text DEFAULT '12:00 PM' NOT NULL,
	"after_cutoff_message" text DEFAULT 'Ordering is closed for today.' NOT NULL,
	"whatsapp_link" text,
	"delivery_minimum_subtotal" numeric(10, 2) DEFAULT '0' NOT NULL,
	"pickup_address" text DEFAULT '' NOT NULL,
	"pickup_window_text" text DEFAULT '' NOT NULL,
	"orderable_week_start_date" date,
	"orderable_week_end_date" date
);
--> statement-breakpoint
ALTER TABLE "daily_menu_items" ADD CONSTRAINT "daily_menu_items_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;