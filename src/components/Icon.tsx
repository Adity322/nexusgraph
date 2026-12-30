const shapes = {
  search: "M17 17l4 4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  focus: "M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  left: "M20 12H4m7-7-7 7 7 7",
  right: "M4 12h16m-7-7 7 7-7 7",
  upRight: "M6 18 18 6M7 6h11v11",
  book: "M12 6c-3-2-6-2-10-2v14c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v14",
  sheets: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  file: "M6 2h8l5 5v15H5V2zm8 0v6h5m-10 5h6m-6 4h4",
  branch: "M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 1 0 0-6zm0 0q12 0 12-6m0 0a3 3 0 1 0 0-6 3 3 0 1 0 0 6",
  sun: "M12 2v2M2 12h2m8 8v2m8-10h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0",
  moon: "M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M3 5h1M8 5h13M3 12h1m4 0h13M3 19h1m4 0h13",
  star: "m12 2 3.1 6.4 7 1-5.1 5 1.3 7-6.3-3.3-6.3 3.3 1.3-7-5.1-5 7-1Z",
  close: "M5 5l14 14M19 5 5 19",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  undo: "M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2",
  history: "M3 4v6h6m-6 0a9 9 0 1 1 2 8M12 7v5l3 2",
  plus: "M12 4v16M4 12h16",
};

export default function Icon({
  name,
  size = 17,
  filled = false,
}: {
  name: keyof typeof shapes;
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={name === "more" ? 3.5 : 1.7}
      className="shrink-0"
    >
      <path d={shapes[name]} />
    </svg>
  );
}
