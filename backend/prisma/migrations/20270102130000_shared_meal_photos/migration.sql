-- These four shared meals showed the wrong photo. The oatmeal was a stack of books.
UPDATE "meals" SET "image" = replace("image", 'photo-1517673132405-a56a62b18caf', 'photo-1517673400267-0251440c45dc')
  WHERE "owner_id" IS NULL AND "name" = 'Oatmeal with Berries';
UPDATE "meals" SET "image" = replace("image", 'photo-1565299624946-b28f40a0ae38', 'photo-1626700051175-6818013e1d4f')
  WHERE "owner_id" IS NULL AND "name" = 'Turkey Wrap';
UPDATE "meals" SET "image" = replace("image", 'photo-1547592180-85f173990554', 'photo-1467003909585-2f8a72700288')
  WHERE "owner_id" IS NULL AND "name" = 'Salmon with Quinoa';
UPDATE "meals" SET "image" = replace("image", 'photo-1512058564366-18510be2db19', 'photo-1504674900247-0877df9cc836')
  WHERE "owner_id" IS NULL AND "name" = 'Beef Stir-Fry';
