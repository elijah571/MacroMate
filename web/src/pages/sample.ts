import type { TapeItem } from '../components/Tape';

/** Example meals for the pages people see before they log in. */
export const SAMPLE_GOAL = 2000;
export const SAMPLE_MEALS: TapeItem[] = [
  { id: 'akara', name: 'Akara and pap', calories: 420, category: 'Breakfast' },
  { id: 'jollof', name: 'Jollof rice', calories: 680, category: 'Lunch' },
  { id: 'plantain', name: 'Roasted plantain', calories: 240, category: 'Snacks' },
  { id: 'yam', name: 'Pounded yam and soup', calories: 720, category: 'Dinner' },
];
