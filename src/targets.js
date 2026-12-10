'use strict';
// The live Amer Karim study tools this checker watches.
//
// `marker` is text the page must contain for the check to pass: it is how the
// check tells a real page from an error page that still answers 200.
// `budgetMs` is the slowest acceptable response for that tool.

const targets = [
  { name: 'Study Planner', url: 'https://amer-karim-study-planner.vercel.app', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Team Streak', url: 'https://amer-karim-team-streak.vercel.app', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Timed Quiz', url: 'https://amer-karim-timed-quiz.vercel.app', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Circuit Solver', url: 'https://amerkarim114-hab.github.io/Amer-Karim-Circuit-Solver/', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Sig-Fig Rounder', url: 'https://amerkarim114-hab.github.io/Amer-Karim-Sig-Fig-Rounder/', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Linear System Solver', url: 'https://amerkarim114-hab.github.io/Amer-Karim-Linear-System-Solver/', marker: 'Amer Karim', budgetMs: 3000 },
  { name: 'Circuit Solver (HF)', url: 'https://amerkarim114-amer-karim-circuit-solver.static.hf.space/', marker: 'Amer Karim', budgetMs: 5000 },
  { name: 'Sig-Fig Rounder (HF)', url: 'https://amerkarim114-amer-karim-sig-fig-rounder.static.hf.space/', marker: 'Amer Karim', budgetMs: 5000 },
  { name: 'Linear System Solver (HF)', url: 'https://amerkarim114-amer-karim-linear-system-solver.static.hf.space/', marker: 'Amer Karim', budgetMs: 5000 },
];

module.exports = { targets };
