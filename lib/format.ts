/** Display helpers. Missing values are always shown as "—" with a tooltip, never as 0. */

export const MISSING = "—";

/** Yen -> 百万円 with one decimal. */
export function m(v: number | null | undefined): string {
  if (v === null || v === undefined) return MISSING;
  return (v / 1_000_000).toLocaleString("ja-JP", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Yen -> compact 億円 / 百万円 label. */
export function yenShort(v: number | null | undefined): string {
  if (v === null || v === undefined) return "記載なし";
  const a = Math.abs(v);
  if (a >= 1e12) return `${(v / 1e12).toLocaleString("ja-JP", { maximumFractionDigits: 2 })}兆円`;
  if (a >= 1e8) return `${(v / 1e8).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}億円`;
  if (a >= 1e6) return `${(v / 1e6).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}百万円`;
  return `${v.toLocaleString("ja-JP")}円`;
}

export function yenExact(v: number | null | undefined): string {
  if (v === null || v === undefined) return "記載なし（空欄）";
  return `${v.toLocaleString("ja-JP")}円`;
}

export function pct(v: number | null | undefined, signed = false): string {
  if (v === null || v === undefined) return MISSING;
  const s = v.toFixed(1);
  return signed && v > 0 ? `+${s}%` : `${s}%`;
}

export const CATEGORY_LABEL: Record<string, string> = {
  financial: "財務 Financial DD",
  consistency: "整合性 Consistency DD",
  transparency: "透明性 Transparency DD",
};

export const STATUS_LABEL: Record<string, string> = {
  unreviewed: "未レビュー Unreviewed",
  verified: "確認済み Verified",
  clarification_required: "説明待ち Clarification required",
  resolved: "解消 Resolved",
  retracted: "取り下げ Retracted",
};

export function shortDate(iso: string): string {
  return iso.slice(0, 10);
}
