export type PublicEntry = {
  keyword: string;
  number: number;
  drawnAt: string;
};

export type DrawSummary = {
  code: string;
  size: number;
  remaining: number;
  complete: boolean;
  isHost: boolean;
  entries: PublicEntry[];
};
