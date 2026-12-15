/** Shared subtle movement only while the header has something to report. */
export function headerAttentionClass(count: number): string | undefined {
  return count > 0 ? "header-bell-motion" : undefined;
}