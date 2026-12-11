// all the recommender knobs live here so we can tune without touching the logic

// how much each signal counts toward the final score (should add up to 1)
export const WEIGHTS = {
  capacity: 0.2, // does the room fit the group without being way too big
  equipment: 0.2, // overlap between what you asked for and what the room has
  proximity: 0.25, // how close it is to where you are / want to be
  cobooking: 0.25, // "people who booked your last room also booked..."
  personal: 0.1, // rooms you yourself keep booking
} as const;

// distance (meters) where proximity score drops to ~37% (e^-1). 300m ≈ a few minutes' walk
export const PROXIMITY_SCALE_M = 300;

// capacity score for rooms with unknown capacity: "might fit", so a middling 0.5 instead of 0 or 1
export const UNKNOWN_CAPACITY_SCORE = 0.5;

// how many rooms we hand back by default
export const DEFAULT_TOP_K = 3;
