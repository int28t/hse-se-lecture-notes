// Orthographic projection, with each strip hiding the grid behind it.
function surface() {
  const point = (x: number, y: number) => {
    const z = 100 * Math.exp(-0.027 * (x * x + y * y));
    return (
      (150 + 6 * (x - y)).toFixed(2) +
      "," +
      (117 + 1.65 * (x + y) - z).toFixed(2)
    );
  };
  const lines = [];
  for (let a = -12; a < 12; a++)
    for (let b = -12; b < 12; b++)
      lines.push(
        <polygon
          fill="var(--paper)"
          stroke-width=".85"
          points={[
            point(a, b),
            point(a + 1, b),
            point(a + 1, b + 1),
            point(a, b + 1),
          ].join(" ")}
        />,
      );
  return lines;
}
function network(tree: boolean) {
  const nodes = tree
    ? [
        [150, 18],
        [82, 73],
        [218, 73],
        [46, 132],
        [118, 132],
        [182, 132],
        [254, 132],
      ]
    : [
        [75, 24],
        [215, 24],
        [264, 91],
        [150, 144],
        [36, 91],
        [145, 65],
      ];
  return (
    <>
      {nodes.map(([x, y], i) =>
        nodes.map(
          ([u, v], j) =>
            (tree
              ? j === 2 * i + 1 || j === 2 * i + 2
              : j > i && (i + j) % 3 !== 0) && (
              <line x1={x} y1={y} x2={u} y2={v} />
            ),
        ),
      )}
      {nodes.map(([x, y]) => (
        <circle cx={x} cy={y} r={tree ? 13 : 7} fill="var(--paper)" />
      ))}
    </>
  );
}
const art: Record<string, any> = {
  tv: surface(),
  algo: network(true),
  dm: network(false),
  algebra: Array.from({ length: 11 }, (_, n) => (
    <path
      d={`M${35 + n * 19} ${151 - n * 4}l40 -100M${35 + n * 4} ${151 - n * 10}l190 -40`}
    />
  )),
  calc: (
    <path d="M22 133H285M50 150V10M30 16Q140 252 265 13M110 152L268 52M193 100v33" />
  ),
  finance: (
    <path d="M20 140H284M28 148V12M28 121l20-10 14 4 25-26 13 10 18-21 17 10 16-20 23 14 18-15 17 4 26-35 12 9 23-26M28 120Q160 104 270 19" />
  ),
  econ: (
    <path d="M20 140H284M28 148V12M35 18Q82 110 265 121M35 121Q196 109 265 18M28 92H150V140" />
  ),
  cpp: (
    <path d="M92 25L32 80 92 135M208 25l60 55-60 55M174 12l-48 136M102 25L42 80 102 135M198 25l60 55-60 55" />
  ),
  kpo: (
    <path d="M110 8h80v36h-80zM150 44v34M50 108V78H250v30M150 78v30M12 108h76v36H12zM112 108h76v36h-76zM212 108h76v36h-76z" />
  ),
};
export function Art({ id }: { id: string }) {
  if (!Object.hasOwn(art, id)) return null;
  return (
    <svg
      aria-hidden="true"
      class="art"
      viewBox="0 0 300 164"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linejoin="round"
    >
      {art[id]}
    </svg>
  );
}
