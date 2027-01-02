import { api } from './api';

export const {
  useFeaturesQuery, useSignUpMutation, useLogInMutation, useSendVerificationMutation, useVerifyEmailMutation, useForgotPasswordMutation,
  useResetPasswordMutation, useSendPasswordCodeMutation, useChangePasswordMutation, useSessionsQuery, useLogOutEverywhereMutation, useDeactivateAccountMutation,
  useDeleteAccountMutation, useProfileQuery, useUpdateProfileMutation, useGoalsQuery, useUpdateGoalsMutation, useTargetsQuery,
  useApplyTargetsMutation, useMealsQuery, useMealQuery, useCreateMealMutation, useUpdateMealMutation, useDeleteMealMutation, useDayQuery,
  useDaySummaryQuery, useHistoryQuery, useLogMealMutation, useRemoveEntryMutation, useWaterQuery, useAddWaterMutation,
  useResetWaterMutation, useWeightsQuery, useWeightStatsQuery, useAddWeightMutation, useDeleteWeightMutation, useWeeklyQuery,
  useMonthlyQuery, useRecipesQuery, useRecipeQuery, useCreateRecipeMutation, useUpdateRecipeMutation, useDeleteRecipeMutation, usePlansQuery, usePlanQuery,
  useShoppingListQuery, useCreatePlanMutation, useDeletePlanMutation, useAddToPlanMutation, useRemoveFromPlanMutation, useRemindersQuery,
  useUpdateRemindersMutation, useAdminStatsQuery, useAdminUsersQuery, useSetUserActiveMutation, useResetUserPasswordMutation,
} = api;
