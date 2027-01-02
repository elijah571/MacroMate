import { createApi } from '@reduxjs/toolkit/query/react';
import { signedIn } from '../auth/authSlice';
import { session } from '../auth/session';
import { baseQuery } from './baseQuery';
import type {
  AdminStats, AdminUser, DeviceSession, DiaryEntry, DiaryHistory, DiarySummary, Goals, Meal, MealInput, Plan, Profile,
  ProfileUpdate, RangeStats, Recipe, RecipeInput, ReminderSettings, SessionResponse, ShoppingItem, Targets, Water,
  WeightEntry, WeightStats,
} from './types';

type Credentials = { email: string; password: string; keep: boolean };

const items = <T,>(response: { items: T[] }): T[] => response.items;

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Meal', 'Diary', 'Goals', 'Water', 'Profile', 'Targets', 'Weight', 'Stats', 'Recipe', 'Plan', 'Reminders', 'Sessions', 'Admin'],
  endpoints: (b) => ({
    // Account
    features: b.query<{ email: boolean }, void>({ query: () => '/auth/features', keepUnusedDataFor: 3600 }),
    signUp: b.mutation<SessionResponse, Credentials & { name: string; timezone: string }>({
      query: ({ keep: _keep, ...body }) => ({ url: '/auth/register', method: 'POST', body }),
      onQueryStarted: startSession,
    }),
    logIn: b.mutation<SessionResponse, Credentials>({
      query: ({ keep: _keep, ...body }) => ({ url: '/auth/login', method: 'POST', body }),
      onQueryStarted: startSession,
    }),
    sendVerification: b.mutation<null, { email: string }>({ query: (body) => ({ url: '/auth/resend-verification', method: 'POST', body }) }),
    verifyEmail: b.mutation<{ verified: boolean }, { email: string; code: string }>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
      invalidatesTags: ['Profile'],
    }),
    forgotPassword: b.mutation<null, { email: string }>({ query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }) }),
    resetPassword: b.mutation<null, { email: string; code: string; password: string }>({ query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }) }),
    sendPasswordCode: b.mutation<null, { currentPassword: string }>({ query: (body) => ({ url: '/auth/change-password/code', method: 'POST', body }) }),
    changePassword: b.mutation<null, { currentPassword: string; newPassword: string; code?: string }>({ query: (body) => ({ url: '/auth/change-password', method: 'POST', body }) }),
    sessions: b.query<DeviceSession[], void>({
      query: () => '/auth/sessions',
      transformResponse: (r: { sessions: DeviceSession[] }) => r.sessions,
      providesTags: ['Sessions'],
    }),
    logOutEverywhere: b.mutation<{ revokedSessions: number }, void>({ query: () => ({ url: '/auth/logout-all', method: 'POST' }) }),
    deactivateAccount: b.mutation<null, { password: string }>({ query: (body) => ({ url: '/users/me/deactivate', method: 'POST', body }) }),
    deleteAccount: b.mutation<null, { password: string }>({ query: (body) => ({ url: '/users/me', method: 'DELETE', body }) }),

    // Profile and goals
    profile: b.query<Profile, void>({
      query: () => '/users/me',
      transformResponse: (r: { profile: Profile }) => r.profile,
      providesTags: ['Profile'],
    }),
    updateProfile: b.mutation<unknown, ProfileUpdate>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
      invalidatesTags: ['Profile', 'Goals', 'Targets', 'Diary', 'Water', 'Stats', 'Weight'],
    }),
    goals: b.query<Goals, void>({ query: () => '/settings', providesTags: ['Goals'] }),
    updateGoals: b.mutation<Goals, Partial<Goals>>({
      query: (body) => ({ url: '/settings', method: 'PATCH', body }),
      invalidatesTags: ['Goals', 'Diary', 'Stats', 'Profile'],
    }),
    targets: b.query<Targets, void>({
      query: () => '/nutrition/targets',
      transformResponse: (r: { targets: Targets }) => r.targets,
      providesTags: ['Targets'],
    }),
    applyTargets: b.mutation<unknown, void>({
      query: () => ({ url: '/nutrition/recalculate', method: 'POST' }),
      invalidatesTags: ['Targets', 'Goals', 'Profile', 'Diary', 'Stats'],
    }),

    // Meals
    meals: b.query<Meal[], { search?: string; category?: string; scope?: 'all' | 'mine' | 'global' }>({
      query: (params) => ({ url: '/meals', params: { ...params, pageSize: 100 } }),
      transformResponse: items<Meal>,
      providesTags: [{ type: 'Meal', id: 'LIST' }],
    }),
    meal: b.query<Meal, string>({ query: (id) => `/meals/${id}`, providesTags: (_r, _e, id) => [{ type: 'Meal', id }] }),
    createMeal: b.mutation<Meal, MealInput>({ query: (body) => ({ url: '/meals', method: 'POST', body }), invalidatesTags: [{ type: 'Meal', id: 'LIST' }] }),
    updateMeal: b.mutation<Meal, { id: string; body: MealInput }>({
      query: ({ id, body }) => ({ url: `/meals/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Meal', 'Diary', 'Stats', 'Plan'],
    }),
    // A deletion refreshes the lists only. Reloading the deleted item itself would fail.
    deleteMeal: b.mutation<null, string>({ query: (id) => ({ url: `/meals/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: 'Meal', id: 'LIST' }] }),

    // Diary
    day: b.query<DiaryEntry[], string>({
      query: (date) => ({ url: '/diary/day', params: { date } }),
      transformResponse: (r: { entries: DiaryEntry[] }) => r.entries,
      providesTags: ['Diary'],
    }),
    daySummary: b.query<DiarySummary, string>({ query: (date) => ({ url: '/diary/summary', params: { date } }), providesTags: ['Diary', 'Goals'] }),
    history: b.query<DiaryHistory, number>({ query: (page) => ({ url: '/diary/history', params: { page, pageSize: 50 } }), providesTags: ['Diary'] }),
    logMeal: b.mutation<DiaryEntry, { mealId: string; eatenAt?: string }>({
      query: (body) => ({ url: '/diary', method: 'POST', body }),
      invalidatesTags: ['Diary', 'Stats'],
    }),
    removeEntry: b.mutation<null, string>({ query: (id) => ({ url: `/diary/${id}`, method: 'DELETE' }), invalidatesTags: ['Diary', 'Stats'] }),

    // Water
    water: b.query<Water, void>({ query: () => '/water/today', providesTags: ['Water'] }),
    addWater: b.mutation<Water, number>({
      query: (amountMl) => ({ url: '/water/today/add', method: 'POST', body: { amountMl } }),
      // Each click is its own addition, so quick clicks add up instead of racing.
      async onQueryStarted(amountMl, { dispatch, queryFulfilled }) {
        const shift = (by: number) => dispatch(api.util.updateQueryData('water', undefined, (draft) => {
          draft.amountMl = Math.max(0, draft.amountMl + by);
        }));
        shift(amountMl);
        try { await queryFulfilled; } catch { shift(-amountMl); }
      },
    }),
    resetWater: b.mutation<Water, void>({ query: () => ({ url: '/water/today', method: 'PUT', body: { amountMl: 0 } }), invalidatesTags: ['Water'] }),

    // Weight
    weights: b.query<WeightEntry[], void>({ query: () => '/weight', transformResponse: items<WeightEntry>, providesTags: ['Weight'] }),
    weightStats: b.query<WeightStats, void>({ query: () => '/weight/stats', providesTags: ['Weight'] }),
    addWeight: b.mutation<WeightEntry, { weightKg: number; measuredAt?: string }>({
      query: (body) => ({ url: '/weight', method: 'POST', body }),
      invalidatesTags: ['Weight', 'Profile', 'Targets'],
    }),
    deleteWeight: b.mutation<null, string>({ query: (id) => ({ url: `/weight/${id}`, method: 'DELETE' }), invalidatesTags: ['Weight', 'Profile', 'Targets'] }),

    // Statistics
    weekly: b.query<RangeStats, void>({ query: () => '/analytics/weekly', providesTags: ['Stats'] }),
    monthly: b.query<RangeStats, void>({ query: () => '/analytics/monthly', providesTags: ['Stats'] }),

    // Recipes
    recipes: b.query<Recipe[], { search?: string }>({
      query: (params) => ({ url: '/recipes', params: { ...params, pageSize: 100 } }),
      transformResponse: items<Recipe>,
      providesTags: [{ type: 'Recipe', id: 'LIST' }],
    }),
    recipe: b.query<Recipe, string>({ query: (id) => `/recipes/${id}`, providesTags: (_r, _e, id) => [{ type: 'Recipe', id }] }),
    createRecipe: b.mutation<Recipe, RecipeInput>({ query: (body) => ({ url: '/recipes', method: 'POST', body }), invalidatesTags: [{ type: 'Recipe', id: 'LIST' }] }),
    updateRecipe: b.mutation<Recipe, { id: string; body: RecipeInput }>({
      query: ({ id, body }) => ({ url: `/recipes/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Recipe', 'Plan'],
    }),
    deleteRecipe: b.mutation<null, string>({ query: (id) => ({ url: `/recipes/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: 'Recipe', id: 'LIST' }] }),

    // Meal plans
    plans: b.query<Plan[], void>({ query: () => '/meal-plans', transformResponse: items<Plan>, providesTags: [{ type: 'Plan', id: 'LIST' }] }),
    plan: b.query<Plan, string>({ query: (id) => `/meal-plans/${id}`, providesTags: (_r, _e, id) => [{ type: 'Plan', id }] }),
    shoppingList: b.query<ShoppingItem[], string>({ query: (id) => `/meal-plans/${id}/shopping-list`, transformResponse: items<ShoppingItem>, providesTags: (_r, _e, id) => [{ type: 'Plan', id }] }),
    createPlan: b.mutation<Plan, { name: string; startDate: string }>({ query: (body) => ({ url: '/meal-plans', method: 'POST', body }), invalidatesTags: [{ type: 'Plan', id: 'LIST' }] }),
    deletePlan: b.mutation<null, string>({ query: (id) => ({ url: `/meal-plans/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: 'Plan', id: 'LIST' }] }),
    addToPlan: b.mutation<Plan, { planId: string; date: string; category: string; mealId?: string; recipeId?: string; servings: number }>({
      query: ({ planId, ...body }) => ({ url: `/meal-plans/${planId}/entries`, method: 'POST', body }),
      invalidatesTags: ['Plan'],
    }),
    removeFromPlan: b.mutation<null, { planId: string; entryId: string }>({
      query: ({ planId, entryId }) => ({ url: `/meal-plans/${planId}/entries/${entryId}`, method: 'DELETE' }),
      invalidatesTags: ['Plan'],
    }),

    // Reminders
    reminders: b.query<ReminderSettings, void>({ query: () => '/notifications/preferences', providesTags: ['Reminders'] }),
    updateReminders: b.mutation<ReminderSettings, Partial<ReminderSettings>>({
      query: (body) => ({ url: '/notifications/preferences', method: 'PATCH', body }),
      invalidatesTags: ['Reminders'],
    }),

    // Photos
    uploadSignature: b.mutation<{ cloudName: string; apiKey: string; timestamp: string; folder: string; signature: string }, 'meal' | 'recipe'>({
      query: (resource) => ({ url: '/uploads/cloudinary/signature', method: 'POST', body: { resource } }),
    }),

    // Admin
    adminStats: b.query<AdminStats, void>({ query: () => '/admin/stats', providesTags: ['Admin'] }),
    adminUsers: b.query<AdminUser[], string>({ query: (search) => ({ url: '/admin/users', params: search ? { search } : {} }), transformResponse: items<AdminUser>, providesTags: ['Admin'] }),
    setUserActive: b.mutation<AdminUser, { id: string; active: boolean }>({
      query: ({ id, active }) => ({ url: `/admin/users/${id}/${active ? 'reactivate' : 'suspend'}`, method: 'POST' }),
      invalidatesTags: ['Admin'],
    }),
    resetUserPassword: b.mutation<{ temporaryPassword: string }, string>({ query: (id) => ({ url: `/admin/users/${id}/reset-password`, method: 'POST' }) }),
  }),
});

async function startSession(
  { keep }: Credentials,
  { dispatch, queryFulfilled }: { dispatch: (action: ReturnType<typeof signedIn>) => unknown; queryFulfilled: PromiseLike<{ data: SessionResponse }> },
): Promise<void> {
  try {
    const { data } = await queryFulfilled;
    session.start(data, keep);
    dispatch(signedIn());
  } catch {
    // The form shows the error.
  }
}
