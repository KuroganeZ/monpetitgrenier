/** Une intention peut être retirée sans changer l'autre. */
export type FocusIntent = "play" | "learn";
export type FocusState = { play: boolean; learn: boolean };

export const EMPTY_FOCUS: FocusState = { play: false, learn: false };
