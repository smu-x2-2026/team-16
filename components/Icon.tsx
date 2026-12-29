const PATHS = {
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7",
  edit: "M4 20l1-4L16.5 4.5l3 3L8 19l-4 1zM14 7l3 3",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5",
  next: "M5 6l6 6-6 6M12 6l6 6-6 6",
  todo: "M4 6l2 2 3-4M4 14l2 2 3-4M12 7h8M12 15h8",
  schedule: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  memo: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  dday: "M6 21V4M6 5h12l-3 4 3 4H6",
  calc: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01",
  brush: "M4 20c3 0 5-1 5-4a2.500 2.500 0 00-5 0c0 2-1 3-2 3 0 0 0 1 2 1zM9 14L19 4l1 1-9 11",
  window: "M3 5h18v14H3zM12 12h7v5h-7z",
  save: "M12 4v11M8 11l4 4 4-4M4 19h16",
  move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
  resize: "M20 9v11H9M20 20L10 10",
  pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  expand: "M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7",
  size: "M4 4h16v16H4zM4 14h6v6",
} as const;
export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
