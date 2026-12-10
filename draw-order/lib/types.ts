export type Participant = {
  id: string;
  name: string;
  avatar: string;
};

export type AppMode = "demo" | "wecom";

export type SessionUser = {
  id: string;
  name: string;
  avatar: string;
};

export type BootstrapResponse = {
  mode: AppMode;
  configured: boolean;
  user: SessionUser | null;
  members: Participant[];
  authUrl: string | null;
  error?: string;
};
