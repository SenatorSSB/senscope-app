import { useId } from "react";
import { glyphButtonScale, glyphMk6Geometry as geometry } from "../builder/glyphMk6Geometry";

type Plate = keyof typeof geometry.plates;

/** A non-interactive illustration using the same button centers as the input editor. */
export function PlateIllustration({plate = "Everything", highlighted}: {plate?: Plate; highlighted?: ReadonlySet<string>}) {
  const id = useId();
  const paint = (part: string) => `url(#${id}-${part})`;
  return <div className="plate-illustration" aria-hidden="true">
    <svg viewBox="-185 -280 2440 1470" fill="none" focusable="false">
      <defs>
        <linearGradient id={id + "-face"} x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#57605c" /><stop offset=".34" stopColor="#343c3d" /><stop offset=".77" stopColor="#252c2e" /><stop offset="1" stopColor="#1c2325" />
        </linearGradient>
        <linearGradient id={id + "-edge"} x2="1" y2="1">
          <stop stopColor="#a1aba0"/><stop offset=".55" stopColor="#59625e"/><stop offset="1" stopColor="#353f3f"/>
        </linearGradient>
        <linearGradient id={id + "-key"} x2=".3" y2="1">
          <stop stopColor="#434e4c"/><stop offset="1" stopColor="#242b2c"/>
        </linearGradient>
        <pattern id={id + "-grain"} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 1h8" stroke="#d7e4d7" opacity=".045" strokeWidth="1.25"/>
        </pattern>
      </defs>
      <g transform="translate(40 14) rotate(-8 1032 452) skewX(5)">
        <rect x="-32" y="-22" width="2112" height="987" rx="96" fill="#090d0d" stroke="#4c5753" strokeWidth="5"/>
        <rect x="-32" y="-60" width="2112" height="975" rx="96" fill={paint("face")} stroke={paint("edge")} strokeWidth="7"/>
        <rect x="-32" y="-60" width="2112" height="975" rx="96" fill={paint("grain")}/>
        <rect x="780" y="-5" width="235" height="95" rx="13" fill="#131b1d" stroke="#66726c" strokeWidth="4"/>
        <path d="M812 48h33l10-17 18 32 19-38 17 23h72" stroke="var(--accent)" strokeWidth="5"/>
        {[...geometry.menu, ...geometry.plates[plate]].map(input => {
          const [x,y] = geometry.centers[input];
          const menu = input.startsWith("MB");
          const radius = menu ? 34 : 50 * glyphButtonScale(input);
          const lit = highlighted?.has(input) ?? ["LF1","LF2","LF3","LT1","RT1","RF1","RF2","RF3"].includes(input);
          return <g key={input} transform={`translate(${x} ${y})`}>
            <circle cy="3" r={radius + 6} fill="#111718"/>
            <circle r={radius + 2} stroke={lit ? "var(--accent)" : "#7c8981"} strokeWidth={lit ? 7 : 3}/>
            <circle cy="-3" r={radius - 5} fill={paint("key")} stroke="#56615b" strokeWidth="3"/>
            <path d={`M${-radius + 10} -8a${radius - 9} ${radius - 9} 0 0 1 ${radius - 13} ${-radius + 18}`} stroke="#a9b5a7" strokeWidth="2" opacity=".6"/>
          </g>;
        })}
      </g>
    </svg>
  </div>;
}
