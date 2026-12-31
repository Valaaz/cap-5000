export type PlayerId = string;

type Meta = { id: string; at: number; author: string };

export type TurnAction = Meta & { type: 'turn'; playerId: PlayerId; points: number };

export type Action =
  | TurnAction
  | (Meta & { type: 'reset'; playerId: PlayerId })
  | (Meta & { type: 'addPlayer'; playerId: PlayerId; name: string })
  | (Meta & { type: 'removePlayer'; playerId: PlayerId });

/** An action not yet recorded: its id, date and author are set when it is. */
export type NewAction = Action extends infer A ? (A extends Action ? Omit<A, 'id' | 'at' | 'author'> : never) : never;

export type Settings = { target: number; opening: number };

export type Game = {
  id: string;
  createdAt: number;
  updatedAt: number;
  settings: Settings;
  players: { id: PlayerId; name: string }[];
  actions: Action[];
  /** The actions as they were before each correction not yet followed by a new action. */
  corrections?: Action[][];
};

export type PlayerState = {
  id: PlayerId;
  name: string;
  total: number;
  opened: boolean;
  removed: boolean;
};

export type Refusal = 'belowOpening' | 'overTarget';

/** What one action did. `total` is the acting player's total after it. */
export type Entry = {
  action: Action;
  total: number;
  refused?: Refusal;
  resets: PlayerId[];
  /** What a manual reset erased. */
  wiped?: number;
  /** Whose turn it was at a manual reset: they are the one who did it. */
  by?: PlayerId;
  ignored: boolean;
};

export type GameState = {
  order: PlayerId[];
  players: Record<PlayerId, PlayerState>;
  currentPlayerId: PlayerId;
  zombie: { holderId: PlayerId; pending: PlayerId[] } | null;
  winnerId: PlayerId | null;
  log: Entry[];
};
