import type { SyntaxEntry } from '../types/micropython';

export interface FuzzyMatchResult {
  entry: SyntaxEntry;
  score: number;
  headwordMatchIndices: number[];
  titleMatchIndices: number[];
}

function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[la][lb];
}

function subsequenceFuzzyMatch(
  query: string,
  target: string
): { score: number; indices: number[] } | null {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (!q) return { score: 0, indices: [] };

  // Prefer contiguous substring first for cleanest highlight indices
  const directIdx = t.indexOf(q);
  if (directIdx !== -1) {
    const indices: number[] = [];
    for (let k = 0; k < q.length; k++) indices.push(directIdx + k);
    const isStart = directIdx === 0 || /[^a-z0-9]/.test(t[directIdx - 1]);
    return {
      score: (directIdx === 0 ? 110 : isStart ? 92 : 76) - Math.min(20, t.length * 0.4),
      indices,
    };
  }

  // Ordered subsequence search (e.g. "mchpin" -> "machine.Pin", "tkms" -> "ticks_ms")
  const indices: number[] = [];
  let qi = 0;
  let score = 0;
  let prevMatch = -2;

  for (let ti = 0; ti < target.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      indices.push(ti);
      const isBoundary =
        ti === 0 ||
        /[^a-z0-9]/i.test(target[ti - 1]) ||
        (/[a-z]/.test(target[ti - 1]) && /[A-Z]/.test(target[ti]));
      if (ti === prevMatch + 1) {
        score += 14;
      } else if (isBoundary) {
        score += 11;
      } else {
        score += 4;
      }
      prevMatch = ti;
      qi++;
    }
  }

  if (qi < q.length) return null;

  const span = indices[indices.length - 1] - indices[0] + 1;
  const compactnessBonus = Math.max(0, 24 - (span - q.length) * 1.5);
  return {
    score: 36 + score + compactnessBonus - Math.min(14, target.length * 0.25),
    indices,
  };
}

function extractSymbolTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((tok) => tok.length > 0);
}

function scoreTokenAgainstText(
  token: string,
  text: string,
  baseWeight: number
): { score: number; indices: number[] } {
  const lowerText = text.toLowerCase();
  const sub = subsequenceFuzzyMatch(token, text);
  if (sub) {
    // Boost exact identifier match
    const symbols = extractSymbolTokens(text);
    const exactSymbol = symbols.some((s) => s === token);
    const prefixSymbol = symbols.some((s) => s.startsWith(token));
    const bonus = exactSymbol ? 45 : prefixSymbol ? 22 : 0;
    return {
      score: sub.score * baseWeight + bonus,
      indices: sub.indices,
    };
  }

  // Typo tolerance against individual symbol tokens (e.g. "pritn" -> "print", "machne" -> "machine")
  if (token.length >= 3) {
    const maxDist = token.length <= 5 ? 1 : 2;
    const symbols = extractSymbolTokens(text);
    let bestTypoScore = 0;
    let bestSym = '';

    for (const sym of symbols) {
      if (Math.abs(sym.length - token.length) > maxDist && !sym.startsWith(token.slice(0, 2))) {
        continue;
      }
      const candidate = sym.length > token.length + 1 ? sym.slice(0, token.length) : sym;
      const dist = Math.min(
        damerauLevenshtein(token, sym),
        damerauLevenshtein(token, candidate) + (sym.length > token.length ? 0.5 : 0)
      );
      if (dist <= maxDist) {
        const s = (44 - dist * 16) * baseWeight;
        if (s > bestTypoScore) {
          bestTypoScore = s;
          bestSym = sym;
        }
      }
    }

    if (bestTypoScore > 0 && bestSym) {
      const idx = lowerText.indexOf(bestSym);
      const indices =
        idx !== -1
          ? Array.from({ length: Math.min(bestSym.length, token.length) }, (_, k) => idx + k)
          : [];
      return { score: bestTypoScore, indices };
    }
  }

  return { score: 0, indices: [] };
}

export function fuzzySearchSyntaxLibrary(
  entries: SyntaxEntry[],
  rawQuery: string
): FuzzyMatchResult[] {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return entries.map((entry) => ({
      entry,
      score: 0,
      headwordMatchIndices: [],
      titleMatchIndices: [],
    }));
  }

  const results: FuzzyMatchResult[] = [];

  for (const entry of entries) {
    let totalScore = 0;
    let allTokensMatched = true;
    const headwordIndices = new Set<number>();
    const titleIndices = new Set<number>();

    const secondaryText = [
      entry.category,
      entry.partOfSpeech,
      entry.summary,
      entry.pythonDiff ?? '',
      entry.code,
      ...entry.notes,
      ...(entry.params?.map((p) => `${p.name} ${p.meaning}`) ?? []),
    ]
      .join(' ')
      .toLowerCase();

    for (const token of tokens) {
      const hwMatch = scoreTokenAgainstText(token, entry.headword, 1.35);
      const titleMatch = scoreTokenAgainstText(token, entry.title, 1.0);
      const sigMatch = scoreTokenAgainstText(token, entry.signature, 0.85);
      const bodySubIdx = secondaryText.indexOf(token);
      const bodyScore = bodySubIdx !== -1 ? 26 : 0;

      const bestForToken = Math.max(
        hwMatch.score,
        titleMatch.score,
        sigMatch.score,
        bodyScore
      );

      if (bestForToken <= 0) {
        allTokensMatched = false;
        break;
      }

      totalScore += bestForToken;
      hwMatch.indices.forEach((i) => headwordIndices.add(i));
      titleMatch.indices.forEach((i) => titleIndices.add(i));
    }

    if (allTokensMatched) {
      results.push({
        entry,
        score: totalScore,
        headwordMatchIndices: Array.from(headwordIndices).sort((a, b) => a - b),
        titleMatchIndices: Array.from(titleIndices).sort((a, b) => a - b),
      });
    }
  }

  return results.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.01) return b.score - a.score;
    return a.entry.headword.localeCompare(b.entry.headword);
  });
}
