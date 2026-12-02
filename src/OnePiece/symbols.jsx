// Small line-art symbols from the series, used instead of emoji. 16×16, drawn in currentColor so
// they take the text colour. Shapes marked className="f" are filled.
const GLYPHS = {
  roger: <><circle cx="8" cy="6.2" r="4" /><path d="M6 9.6v1.9h4V9.6" /><circle className="f" cx="6.5" cy="6" r="1" /><circle className="f" cx="9.5" cy="6" r="1" /><path d="M2.5 11.5l11 3.5M13.5 11.5l-11 3.5" /></>,
  swords: <><path d="M3 13L13 3M13 13L3 3" /><path d="M4 10l2 2M12 10l-2 2" /></>,
  fruit: <><circle cx="8" cy="9.3" r="5" /><path d="M8 9.3a1 1 0 0 1 1 1 2 2 0 0 1-2 2 3 3 0 0 1-3-3 4 4 0 0 1 4-4" /><path d="M8 4.3q.8-2.6 3.4-2.6" /></>,
  snail: <><path d="M9.5 8a1 1 0 0 1 1 1 2 2 0 0 1-2 2 3 3 0 0 1-3-3 4 4 0 0 1 4-4 4 4 0 0 1 4 4.4" /><path d="M1.5 12.5H14M2.8 12.5L2.2 8M4.4 12.5L4.8 8.6" /></>,
  logpose: <><circle cx="8" cy="7" r="4.6" /><path className="f" d="M8 3.6L9 7l-1 3.4L7 7z" /><path d="M3.5 13.5h9" /></>,
  crown: <path d="M2.5 12.5L3.3 5l2.9 3L8 3.5 9.8 8l2.9-3 .8 7.5z" />,
  scroll: <><path d="M4.5 3h8v9.5a1.5 1.5 0 0 1-1.5 1.5H4M4.5 3a1.5 1.5 0 0 0-1.5 1.5V6h1.5" /><path d="M6.5 6.5h4M6.5 9h4M6.5 11.5h2.5" /></>,
  anchor: <><circle cx="8" cy="3.2" r="1.5" /><path d="M8 4.7V14M5 7h6M2.8 9.8Q4 14 8 14t5.2-4.2" /></>,
  wheel: <><circle cx="8" cy="8" r="4" /><circle cx="8" cy="8" r="1" /><path d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" /></>,
  haki: <path className="f" d="M9.4 1.5L3.8 9.2h3.6l-1 5.3 5.8-7.7H8.5z" />,
  gull: <><path d="M1.5 8.5q3.2-4 6.5 0 3.3-4 6.5 0" /><path d="M8 8.5v2.5" /></>,
  shell: <path d="M8 8.5a1 1 0 0 1 1 1 2 2 0 0 1-2 2 3 3 0 0 1-3-3 4 4 0 0 1 4-4 5 5 0 0 1 5 5 6 6 0 0 1-.6 2.6" />,
  chain: <><rect x="1.5" y="5.5" width="7.5" height="5" rx="2.5" /><rect x="7" y="5.5" width="7.5" height="5" rx="2.5" /></>,
  meat: <><path d="M10.2 6.2C9.4 3.6 6.8 3 4.6 3.8 2 4.8 1.2 8 2.3 10.4c1.1 2.4 4.3 3.2 6.6 2 1-.5 1.6-1.4 1.6-2.2z" /><path d="M10.4 7.2h2.4M10.4 9.2h2.4" /><circle cx="13.6" cy="6.9" r="1.2" /><circle cx="13.6" cy="9.5" r="1.2" /></>,
  bottle: <path d="M6.5 1.8h3v3l1.6 2.2V14H4.9V7l1.6-2.2z" />,
  berry: <><path d="M6 4v8M6 4h3a2 2 0 0 1 0 4H6h3.5a2 2 0 0 1 0 4H6" /><path d="M7.5 2.5v11" /></>,
  cross: <path d="M6.5 2.5h3v4h4v3h-4v4h-3v-4h-4v-3h4z" />,
  smoke: <path d="M4 12.5a2.5 2.5 0 0 1 0-5 3.2 3.2 0 0 1 6-1.4 2.5 2.5 0 0 1 2.6 6.4z" />,
  // A music note with a chevron: next song.
  nextsong: <><path d="M4.5 12V3.8l5.5-1.3V10" /><circle className="f" cx="3.2" cy="12.2" r="1.5" /><circle className="f" cx="8.7" cy="10.4" r="1.5" /><path d="M12 5.5l2.3 2.5-2.3 2.5" /></>,
};

export function Sym({ name, title }) {
  const g = GLYPHS[name];
  if (!g) return null;
  return (
    <svg className="op-sym" viewBox="0 0 16 16" aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title && <title>{title}</title>}
      {g}
    </svg>
  );
}
