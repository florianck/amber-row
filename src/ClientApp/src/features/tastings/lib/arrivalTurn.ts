import type { CSSProperties } from "react";

export const arrivalTurn = (turn: number): CSSProperties & { "--arrive": number } => ({ "--arrive": turn });
