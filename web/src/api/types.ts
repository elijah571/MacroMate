export const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Macros { calories: number; protein: number; carbs: number; fat: number }

export interface Meal extends Macros {
  id: string; name: string; description: string; image: string; category: Category;
  ingredients: string[]; instructions: string[];
  /** Only on a single meal: true when this user made it. */
  isCustom?: boolean;
}
export type MealInput = Omit<Meal, 'id' | 'isCustom'>;

export interface DiaryEntry { entryId: string; meal: Meal; addedAt: string; localDate?: string }
export interface DiarySummary { date: string; entriesCount: number; totals: Macros; goal: number; remaining: number }
export interface DiaryHistory { items: DiaryEntry[]; total: number; page: number; pageSize: number }

export interface User { id: string; email: string; name: string; role: 'user' | 'admin'; dailyCalorieGoal: number; waterGoalMl: number }
export interface SessionResponse { user: User; accessToken: string; refreshToken: string }
export interface DeviceSession { id: string; deviceName: string; userAgent: string | null; createdAt: string; expiresAt: string }

export interface Profile {
  id: string; email: string; emailVerified: boolean; name: string; role: 'user' | 'admin';
  dailyCalorieGoal: number; waterGoalMl: number;
  macroGoals: { proteinG: number | null; carbsG: number | null; fatG: number | null; fiberG: number | null };
  dateOfBirth: string | null; age: number | null; gender: string | null;
  measurements: { unitSystem: string; height: { cm: number } | null; weight: { kg: number } | null };
  activityLevel: string | null; fitnessGoal: string | null; timezone: string;
  completion: { percent: number; complete: boolean; missing: string[] };
}
export interface ProfileUpdate {
  name?: string; dateOfBirth?: string; gender?: string; heightCm?: number; weightKg?: number;
  activityLevel?: string; fitnessGoal?: string; timezone?: string;
}
export interface Goals { dailyCalorieGoal: number; waterGoalMl: number }
export interface Targets { bmr: number; tdee: number; calories: number; macros: { proteinG: number; carbsG: number; fatG: number; fiberG: number } }

export interface Water { amountMl: number; date: string }
export interface WeightEntry { id: string; weightKg: number; measuredAt: string; note: string | null }
export interface WeightStats {
  latest: number | null; change: number | null; min: number | null; max: number | null;
  average7d: number | null; average30d: number | null; bmi: number | null; bmiCategory: string | null; count: number;
}
export interface RangeStats {
  days: number; perDay: ({ date: string } & Macros)[];
  averageCalories: number; totalCalories: number; daysOnTarget: number; goalAchievementPercent: number;
}

export interface Ingredient extends Macros { id?: string; name: string; amount: number; unit: string }
export interface Recipe {
  id: string; name: string; description: string; category: string | null; servings: number; image: string;
  instructions: string[]; isPublic: boolean; isOwner: boolean; ingredients: Ingredient[];
  nutrition: { total: Macros; perServing: Macros };
}
export type RecipeInput = Pick<Recipe, 'name' | 'description' | 'servings' | 'image' | 'instructions' | 'isPublic' | 'ingredients'>;

export interface PlanEntry { id: string; date: string; category: Category; servings: number; recipeId: string | null; mealId: string | null; name: string; nutrition: Macros }
export interface Plan { id: string; name: string; startDate: string; entries: PlanEntry[]; plannedCaloriesPerDay: { date: string; calories: number }[] }
export interface ShoppingItem { name: string; unit: string; amount: number }

export interface ReminderSettings {
  mealReminders: boolean; waterReminders: boolean; weightReminders: boolean;
  breakfastTime: string; lunchTime: string; dinnerTime: string; waterTime: string; weightTime: string;
}

export interface AdminUser { id: string; email: string; name: string; role: string; emailVerified: boolean; status: string }
export interface AdminStats {
  users: { total: number; suspended: number; verified: number; admins: number };
  meals: { custom: number; global: number };
  diary: { totalEntries: number };
  activity: { activeUsersToday: number; activeUsersThisWeek: number };
}
