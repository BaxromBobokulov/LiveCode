import type { Difficulty, Problem, ProblemTopic } from '../../data/problems/types'

const difficultyOrder: Difficulty[] = ['easy', 'medium', 'hard']

/**
 * Problems in the order the Problems screen lists them: by topic (in `topics` order), then easiest first
 * within a topic. A problem whose topic isn't in `topics` is left out, like a topic the screen doesn't show.
 */
export function inListOrder(problems: Problem[], topics: ProblemTopic[]): Problem[] {
  return topics.flatMap((topic) =>
    problems
      .filter((problem) => problem.topic === topic)
      .sort((a, b) => difficultyOrder.indexOf(a.difficulty) - difficultyOrder.indexOf(b.difficulty)),
  )
}

/** The problem after `id` in the list's order, or undefined for the last one (or an unknown id). */
export function nextProblem(problems: Problem[], topics: ProblemTopic[], id: string): Problem | undefined {
  const ordered = inListOrder(problems, topics)
  const index = ordered.findIndex((problem) => problem.id === id)
  return index === -1 ? undefined : ordered[index + 1]
}

/**
 * Text as the Problems search compares it: without case, and with the spellings a student can type for the
 * same letter made equal, so "yig‘indi" finds "yig'indi" and "отсчет" finds "отсчёт" in any UI language.
 */
export function normalizeForSearch(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[ʻʼ‘’`´]/g, "'")
    .replace(/ё/g, 'е')
}

/**
 * A random problem the student hasn't passed yet. With every problem passed it picks from all of them,
 * and `allSolved` says so, so the screen can tell the student why they got a solved one.
 */
export function pickRandomProblem(
  problems: Problem[],
  passedProblems: string[],
  random = Math.random,
): { problem: Problem; allSolved: boolean } {
  const unsolved = problems.filter((problem) => !passedProblems.includes(problem.id))
  const pool = unsolved.length > 0 ? unsolved : problems
  return { problem: pool[Math.floor(random() * pool.length)], allSolved: unsolved.length === 0 }
}
