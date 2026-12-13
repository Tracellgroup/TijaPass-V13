// V13: a permission list per role replaces ranked roles (review B4). System Admin runs IT only: it proposes
// settings, prices, switches and staff accounts, and never touches business records or approvals.
// Officers decide Level 1 changes for their own businesses, Data Admin Level 2, the Super user Level 3.
export const PERMS = {
  officer: ["unlockPin", "recheck", "level1"],
  dataAdmin: ["unlockPin", "verifyIdentity", "assignOfficer", "decideOpening", "editOpening", "decideChange", "reviewPosted", "decideHeld", "reverseEntry", "stockAdjust", "resolveSuspense", "correctBaseline", "decideDispute", "recheck", "reviewExternalLoan", "answerQuery", "checkOrg", "level1", "level2", "freeze", "viewRecords"],
  systemAdmin: ["proposeConfig", "proposeStaff", "proposeRoleChange", "system"],
  super: ["assignOfficer", "decideOrg", "approveConfig", "approveStaff", "proposeConfig", "proposeStaff", "proposeRoleChange", "decideChange", "level3", "answerQuery", "freeze", "switches", "ads", "viewRecords"]
};
export const can = (actor, perm) => Boolean(actor && PERMS[actor.role]?.includes(perm));
export const STAFF_ROLES = Object.keys(PERMS);
