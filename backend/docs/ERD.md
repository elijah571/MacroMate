# Database ERD

MacroMate uses PostgreSQL. This page shows every table, every column and how the
tables connect. It matches the six migrations in
[`prisma/migrations`](../prisma/migrations), up to `20270102130000_shared_meal_photos`.

- [Overview](#overview)
- [Full diagram](#full-diagram)
- [Tables](#tables)
- [What happens on delete](#what-happens-on-delete)
- [Rules the database enforces](#rules-the-database-enforces)
- [Indexes](#indexes)
- [Changing the database](#changing-the-database)

## Overview

How the 17 tables connect. `||--o{` means one to many. `|o--o{` means the link is
optional. `||--o|` means one to zero or one.

```mermaid
erDiagram
    users |o--o{ meals : owns
    users ||--o{ favorite_meals : favorites
    users ||--o{ meal_search_history : searches
    users ||--o{ diary_entries : logs
    users ||--o{ water_logs : logs
    users ||--o{ weight_logs : logs
    users ||--o{ recipes : creates
    users ||--o{ meal_plans : plans
    users ||--o{ refresh_tokens : "signs in with"
    users ||--o{ email_codes : "is sent"
    users |o--o{ audit_logs : "acts in"
    users ||--o{ devices : registers
    users ||--o{ notifications : receives
    users ||--o| notification_preferences : configures
    meals ||--o{ favorite_meals : "favorited in"
    meals |o--o{ diary_entries : "logged as"
    meals |o--o{ meal_plan_entries : "planned in"
    recipes ||--o{ recipe_ingredients : contains
    recipes |o--o{ meal_plan_entries : "planned in"
    meal_plans ||--o{ meal_plan_entries : contains
```

## Full diagram

Every column. `PK` is a primary key, `FK` is a foreign key and `UK` is unique.
Names are the real database names. The Prisma client uses camelCase versions of
them, so `eaten_at` is `eatenAt` in the code.

```mermaid
erDiagram
    users |o--o{ meals : owns
    users ||--o{ favorite_meals : favorites
    users ||--o{ meal_search_history : searches
    users ||--o{ diary_entries : logs
    users ||--o{ water_logs : logs
    users ||--o{ weight_logs : logs
    users ||--o{ recipes : creates
    users ||--o{ meal_plans : plans
    users ||--o{ refresh_tokens : "signs in with"
    users ||--o{ email_codes : "is sent"
    users |o--o{ audit_logs : "acts in"
    users ||--o{ devices : registers
    users ||--o{ notifications : receives
    users ||--o| notification_preferences : configures
    meals ||--o{ favorite_meals : "favorited in"
    meals |o--o{ diary_entries : "logged as"
    meals |o--o{ meal_plan_entries : "planned in"
    recipes ||--o{ recipe_ingredients : contains
    recipes |o--o{ meal_plan_entries : "planned in"
    meal_plans ||--o{ meal_plan_entries : contains

    users {
        uuid id PK
        text email UK
        text password_hash "Argon2id"
        text name
        text role "user or admin"
        int daily_calorie_goal
        decimal protein_goal_g "nullable"
        decimal carbs_goal_g "nullable"
        decimal fat_goal_g "nullable"
        decimal fiber_goal_g "nullable"
        int water_goal_ml
        date date_of_birth "nullable"
        text gender "nullable"
        decimal height_cm "nullable"
        decimal weight_kg "nullable"
        text activity_level "nullable"
        text fitness_goal "nullable"
        text unit_system "metric or imperial"
        jsonb dietary_preferences
        jsonb food_allergies
        text timezone
        text preferred_language
        timestamptz email_verified_at "nullable, set by an email code"
        int failed_login_count
        timestamptz locked_until "nullable"
        timestamptz deactivated_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    meals {
        uuid id PK
        uuid owner_id FK "null = shared meal"
        text name
        text description
        decimal calories
        decimal protein
        decimal carbs
        decimal fat
        text image
        text category
        decimal fiber
        decimal sugar
        decimal sodium_mg
        decimal serving_size
        text serving_unit
        text brand "nullable"
        text barcode "nullable, unique when set"
        jsonb ingredients
        jsonb instructions
        timestamptz created_at
    }
    favorite_meals {
        uuid user_id PK, FK
        uuid meal_id PK, FK
        timestamptz created_at
    }
    meal_search_history {
        uuid id PK
        uuid user_id FK
        text query
        timestamptz created_at
    }
    diary_entries {
        uuid id PK
        uuid user_id FK
        uuid meal_id FK "nullable"
        timestamptz eaten_at
        jsonb meal_snapshot "copy of the meal when logged"
        timestamptz created_at
    }
    water_logs {
        uuid id PK
        uuid user_id FK
        date log_date "one row per user per day"
        int amount_ml
        timestamptz updated_at
    }
    weight_logs {
        uuid id PK
        uuid user_id FK
        decimal weight_kg
        timestamptz measured_at
        text note "nullable"
    }
    recipes {
        uuid id PK
        uuid owner_id FK
        text name
        text description
        text category "nullable"
        int servings
        text image
        jsonb instructions
        boolean is_public
        timestamptz created_at
        timestamptz updated_at
    }
    recipe_ingredients {
        uuid id PK
        uuid recipe_id FK
        text name
        decimal amount
        text unit
        decimal calories
        decimal protein
        decimal carbs
        decimal fat
        int position
    }
    meal_plans {
        uuid id PK
        uuid owner_id FK
        text name
        date start_date
        timestamptz created_at
        timestamptz updated_at
    }
    meal_plan_entries {
        uuid id PK
        uuid meal_plan_id FK
        date date
        text category
        uuid recipe_id FK "nullable"
        uuid meal_id FK "nullable"
        decimal servings
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        text token_hash UK "SHA-256, never the raw token"
        text device_name
        text user_agent "nullable"
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        timestamptz rotated_at "nullable, when a newer token replaced it"
        timestamptz created_at
    }
    email_codes {
        uuid user_id PK, FK
        text purpose PK "verify_email, reset_password or change_password"
        text code_hash "nullable, keyed hash, null once used"
        int attempts
        timestamptz expires_at
        timestamptz sent_at
        timestamptz window_started_at
        int window_count "codes sent in this hour"
    }
    audit_logs {
        uuid id PK
        uuid actor_id FK "nullable"
        text action
        text target_type
        text target_id "nullable"
        jsonb metadata
        timestamptz created_at
    }
    devices {
        uuid id PK
        uuid user_id FK
        text push_token UK
        text platform
        timestamptz created_at
        timestamptz last_seen_at
        text device_name "nullable"
    }
    notifications {
        uuid id PK
        uuid user_id FK
        text type
        text title
        text body
        timestamptz scheduled_for "nullable, reminder slot"
        timestamptz sent_at "nullable"
        timestamptz read_at "nullable"
        jsonb metadata
        timestamptz created_at
    }
    notification_preferences {
        uuid user_id PK, FK
        boolean meal_reminders
        boolean water_reminders
        boolean weight_reminders
        text breakfast_time
        text lunch_time
        text dinner_time
        text water_time
        text weight_time
    }
```

## Tables

| Table | Prisma model | What it holds |
| --- | --- | --- |
| `users` | `User` | Account, profile, body measurements, goals and login lock state |
| `meals` | `Meal` | Foods. Shared with everyone when `owner_id` is null, otherwise private to its owner |
| `favorite_meals` | `FavoriteMeal` | Which users favorited which meals. Its primary key is `(user_id, meal_id)` |
| `meal_search_history` | `MealSearchHistory` | What a user searched for |
| `diary_entries` | `DiaryEntry` | One meal eaten at one time, with a copy of the meal |
| `water_logs` | `WaterLog` | Total water for one user on one day |
| `weight_logs` | `WeightLog` | One weight measurement |
| `recipes` | `Recipe` | A user's recipe, private unless `is_public` is true |
| `recipe_ingredients` | `RecipeIngredient` | One ingredient in a recipe, with its nutrition |
| `meal_plans` | `MealPlan` | A named plan with a start date |
| `meal_plan_entries` | `MealPlanEntry` | One planned meal or recipe on one date |
| `refresh_tokens` | `RefreshToken` | One login session. Only the hash of the token is stored |
| `email_codes` | `EmailCode` | The latest emailed code for each user and purpose. Only a keyed hash is stored |
| `audit_logs` | `AuditLog` | Security and admin actions |
| `devices` | `Device` | Phones that can receive push notifications |
| `notifications` | `Notification` | Notifications created for a user |
| `notification_preferences` | `NotificationPreference` | Reminder switches and times, one row per user |

Things worth knowing:

- **The diary keeps its own copy of each meal.** `meal_snapshot` stores the meal as
  it was when it was logged, so editing or deleting a meal never changes history.
- **Days follow the user's timezone.** `users.timezone` decides which day an entry
  belongs to. `water_logs.log_date` is the user's local date.
- **Times are stored in UTC** as `timestamptz`. Reminder times are text in `HH:MM`
  format, in the user's local time.
- **Measurements are always metric** in the database.
- **Statistics are not stored.** They are calculated from the diary, water and
  weight tables.

## What happens on delete

| When this is deleted | These are deleted too | These stay, with the link set to null |
| --- | --- | --- |
| A user | Their meals, favorites, searches, diary, water, weight, recipes, meal plans, sessions, devices, notifications and reminder settings | `audit_logs.actor_id` |
| A meal | Its rows in `favorite_meals` | `diary_entries.meal_id`, `meal_plan_entries.meal_id` |
| A recipe | Its ingredients | `meal_plan_entries.recipe_id` |
| A meal plan | Its entries | None |

Audit rows for a deleted account still hold that user's email in `metadata`.

## Rules the database enforces

These `CHECK` rules are in the migration SQL. Prisma's schema cannot show them.

| Column | Rule |
| --- | --- |
| `users.role` | `user` or `admin` |
| `users.gender` | `female`, `male`, `non_binary` or `prefer_not_to_say` |
| `users.fitness_goal` | `lose`, `maintain` or `gain` |
| `users.unit_system` | `metric` or `imperial` |
| `users.daily_calorie_goal` | 500 to 10000 |
| `users.water_goal_ml` | 250 to 10000 |
| `meals.category` | `Breakfast`, `Lunch`, `Dinner` or `Snacks` |
| `meals.calories`, `meals.serving_size` | More than 0 |
| `meals.protein`, `carbs`, `fat`, `fiber`, `sugar`, `sodium_mg` | 0 or more |
| `water_logs.amount_ml` | 0 or more |
| `weight_logs.weight_kg` | 1 to 500 |

`users.activity_level` and the recipe, meal plan, device and notification tables
have no `CHECK` rules. The API checks those values with Zod.

## Indexes

Primary keys are left out.

| Table | Index | Columns | Purpose |
| --- | --- | --- | --- |
| `users` | `users_email_key` | `email` (unique) | Login, one account per email |
| `meals` | `meals_category_idx` | `category` | Filter by category |
| `meals` | `meals_barcode_unique_idx` | `barcode` (unique when set) | Barcode lookup. Unique across all users |
| `meals` | `meals_name_idx` | full text of `name` and `description` (GIN) | **Not used yet.** Search uses `ILIKE`, which cannot use this index |
| `diary_entries` | `diary_user_time_idx` | `user_id, eaten_at DESC` | Day view and history |
| `water_logs` | `water_logs_user_id_log_date_key` | `user_id, log_date` (unique) | One row per user per day |
| `weight_logs` | `weight_user_time_idx` | `user_id, measured_at DESC` | Weight history |
| `meal_search_history` | `search_user_created_idx` | `user_id, created_at DESC` | Recent searches |
| `recipes` | `recipes_owner_id_idx` | `owner_id` | A user's recipes |
| `recipes` | `recipes_is_public_idx` | `is_public` | Public recipes |
| `recipe_ingredients` | `recipe_ingredients_recipe_id_idx` | `recipe_id` | Ingredients of a recipe |
| `meal_plans` | `meal_plans_owner_id_idx` | `owner_id` | A user's plans |
| `meal_plan_entries` | `meal_plan_entries_meal_plan_id_date_idx` | `meal_plan_id, date` | Entries of a plan |
| `refresh_tokens` | `refresh_tokens_token_hash_key` | `token_hash` (unique) | Find a session |
| `devices` | `devices_push_token_key` | `push_token` (unique) | One account per phone token |
| `devices` | `devices_user_id_idx` | `user_id` | A user's phones |
| `notifications` | `notifications_user_id_created_at_idx` | `user_id, created_at DESC` | Notification list |
| `notifications` | `notifications_user_id_type_scheduled_for_key` | `user_id, type, scheduled_for` (unique) | Never create the same reminder twice |

These foreign keys have no index yet: `refresh_tokens.user_id`, `meals.owner_id`,
`diary_entries.meal_id`, `favorite_meals.meal_id`, `meal_plan_entries.meal_id`,
`meal_plan_entries.recipe_id` and `audit_logs.actor_id`. That is fine while the
tables are small.

## Changing the database

1. Edit [`prisma/schema.prisma`](../prisma/schema.prisma).
2. Run `npm run migrate:dev` against a **local** database. Read the SQL it creates
   before you commit it. It must not drop the `CHECK` rules, `meals_name_idx` or
   `meals_barcode_unique_idx`, because Prisma does not know about them.
3. Update this page.

Never run `migrate dev`, `migrate reset` or `db push` on the production database.
