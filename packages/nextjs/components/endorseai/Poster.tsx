import type { ReactNode } from "react";
import styles from "./Endorse.module.css";

type PosterProps = {
  label: string;
  title: [string, string];
  description: string;
  children: ReactNode;
  variant?: "company" | "home" | "athlete";
};

export const Poster = ({ label, title, description, children, variant = "athlete" }: PosterProps) => (
  <section className={styles.poster} data-variant={variant}>
    <svg aria-hidden="true" viewBox="0 0 640 640" className={styles.track}>
      <g transform="rotate(32 320 320)">
        {Array.from({ length: 10 }, (_, i) => {
          const radius = 108 + i * 34;
          return (
            <path
              key={i}
              d={`M ${350 - radius} 940 V 334 a ${radius} ${radius} 0 0 1 ${2 * radius} 0 V 940`}
              fill="none"
              stroke={i === 5 ? "var(--lane)" : "currentColor"}
              strokeWidth={i === 5 ? 32 : 2}
            />
          );
        })}
        <path d="M -64 430 H242" stroke="currentColor" strokeWidth="5" />
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
          <text
            key={n}
            x={259 - n * 34}
            y="469"
            textAnchor="middle"
            fill="currentColor"
            fontWeight="bold"
            fontSize="26"
          >
            {n}
          </text>
        ))}
      </g>
    </svg>
    <div className={styles.copy}>
      <small>EndorseAI &nbsp; / &nbsp; {label}</small>
      <h1>
        {title[0]}
        <br />
        {title[1]}
        <span>.</span>
      </h1>
      <p>{description}</p>
      <div className={styles.actions}>{children}</div>
    </div>
  </section>
);
