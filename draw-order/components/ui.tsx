"use client";

export function AvatarMark({ label }: { label: string }) {
  const initial = label.trim().slice(0, 1) || "#";
  return (
    <div className="avatar" aria-hidden>
      {initial}
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}
