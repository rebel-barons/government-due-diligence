// Build-time only (used from server components during static export).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { Comparison, DocumentRecord, Finding, GovernmentProgram } from "./types";

const ROOT = process.cwd();
const read = <T,>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf-8")) as T;
const list = (dir: string) =>
  fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".json")).sort();

let _programs: GovernmentProgram[] | null = null;
export function getPrograms(): GovernmentProgram[] {
  if (!_programs) {
    _programs = list("data/programs")
      .map((f) => read<GovernmentProgram>(`data/programs/${f}`))
      .sort((a, b) => Number(a.id) - Number(b.id));
  }
  return _programs;
}

export function getProgram(id: string): GovernmentProgram {
  return read<GovernmentProgram>(`data/programs/${id}.json`);
}

export function getComparison(id: string): Comparison {
  return read<Comparison>(`data/normalized/comparisons/${id}.json`);
}

let _findings: Finding[] | null = null;
export function getFindings(): Finding[] {
  if (!_findings) {
    _findings = list("data/findings")
      .map((f) => read<Finding>(`data/findings/${f}`))
      .sort((a, b) => (a.category + a.id).localeCompare(b.category + b.id));
  }
  return _findings;
}

export function getDocuments(): DocumentRecord[] {
  return read<DocumentRecord[]>("data/manifests/documents.json");
}

export function getSelection(): { rule: string; universeSize: number; perMinistry: number; metric: string } {
  return read("data/manifests/selection.json");
}

export function latestYear(p: GovernmentProgram): string {
  return String(Math.max(...p.reviewYears));
}

export interface GitEntry { hash: string; date: string; subject: string }

/** Commit history of a file. Empty when git history is unavailable (e.g. shallow clone). */
export function gitLog(file: string): GitEntry[] {
  try {
    const out = execFileSync("git", ["log", "--format=%H%x09%cI%x09%s", "--", file], {
      cwd: ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"],
    });
    return out.trim().split("\n").filter(Boolean).map((l) => {
      const [hash, date, subject] = l.split("\t");
      return { hash, date, subject };
    });
  } catch {
    return [];
  }
}

export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? "";
