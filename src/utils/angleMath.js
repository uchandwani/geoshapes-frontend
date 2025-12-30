export const round1 = (x) => Math.round(x * 10) / 10;
export const clamp180 = (x) => ((x % 360) + 360) % 360;          // 0..360
export const toInterior = (x) => (x > 180 ? 360 - x : x);        // 0..180
export const near = (a, b, tol = 1.0) => Math.abs(a - b) <= tol; // degrees
export const sum180ok = (a, b, tol = 1.0) => near(round1(a + b), 180, tol);
