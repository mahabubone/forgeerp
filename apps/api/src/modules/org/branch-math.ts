export function normalizeBranchCode(code: string): string {
  return code.trim().toUpperCase();
}

export function canAccessBranch(scopeBranchId: string | null, branchId: string | null): boolean {
  if (scopeBranchId === null) return true;
  if (branchId === null) return true;
  return scopeBranchId === branchId;
}