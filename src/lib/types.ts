export type Mode = 'solo' | 'coop';
export type Rhythm = '5_2' | 'shift' | 'night';
export type Motivation = 'soft' | 'hardcore';
export type QuestType = 'daily' | 'pair' | 'errand';
export type StatBranch = 'endurance' | 'intellect' | 'will' | 'treasury' | 'charisma';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'home_cooked' | 'fastfood' | 'water';

export interface Profile {
  id: string;
  telegram_id: number | null; // <-- Должно быть только один раз!
  username: string;
  camp_name: string;          // <-- Добавлено
  avatar_url: string | null;
  mode: Mode;
  room_id: string | null;
  rhythm: Rhythm;
  motivation: Motivation;
  day_reset_hour: number;
  gold: number;
  crystals: number;
  hp: number;
  onboarding_completed: boolean;
  streak_days: number;
  is_league_public: boolean;
  is_pro: boolean;
  is_admin: boolean;
}

export interface Stats {
  endurance: number;
  intellect: number;
  will: number;
  treasury: number;
  charisma: number;
}

export interface Boss {
  id: string;
  room_id: string;
  name: string;
  hp_max: number;
  hp_current: number;
  shield_max: number;
  shield_current: number;
  deadline_days: number;
  summoned_at: string;
  is_defeated: boolean;
  is_fled: boolean;
  created_at: string;
}

export interface Quest {
  id: string;
  room_id: string | null;
  profile_id: string;
  title: string;
  description: string | null;
  type: QuestType;
  stat_branch: StatBranch;
  gold_reward: number;
  xp_reward: number;
  crystal_reward: number;
  is_completed: boolean;
  completed_at: string | null;
  due_date: string | null;
  photo_proof_url: string | null;
  created_at: string;
  repeat_type: string;
}

export interface NutritionEntry {
  id: string;
  profile_id: string;
  meal_type: MealType;
  logged_at: string;
  log_date: string;
}

export interface IrlReward {
  id: string;
  profile_id: string;
  title: string;
  crystal_cost: number;
  is_active: boolean;
  created_at: string;
}

export interface AssetItem {
  id: string;
  key: string;
  url: string;
  category: 'skin' | 'cloak' | 'pet' | 'camp' | 'boss';
  price_gold: number;
  price_crystals: number;
}

export interface Duel {
  id: string;
  room_id: string;
  initiator_id: string;
  opponent_id: string;
  stake_gold: number;
  status: 'pending' | 'active' | 'finished';
  winner_id: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface Transaction {
  id: string;
  profile_id: string;
  amount_rub: number;
  category: 'income' | 'impulse' | 'essentials';
  description: string | null;
  occurred_at: string;
}