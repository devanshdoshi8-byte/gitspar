export type BenchmarkDomain =
  | 'fintech_billing'
  | 'auth_permissions'
  | 'state_async'
  | 'ui_formatting';

export type DefectCategory =
  | 'none'
  | 'off_by_one_boundary'
  | 'floating_point_penny_drift'
  | 'nullish_crash'
  | 'unhandled_promise_race'
  | 'missing_role_guard';

export interface BenchmarkFunctionCase {
  id: string;
  name: string;
  domain: BenchmarkDomain;
  hasDefect: boolean;
  defectCategory: DefectCategory;
  description: string;
  /**
   * Optional JSDoc-free/with-JSDoc TypeScript module source exporting `name`.
   * Must be self-contained with zero external imports and safe to execute offline.
   */
  code: string;
}

/**
 * Curated 100-function TypeScript benchmark dataset for evaluating GitSpar's
 * AST Risk Scorer + JiT-Oracle probe synthesis engine.
 *
 * Distribution:
 * - 25 Fintech/Billing (20 defective, 5 defect-free controls)
 * - 25 Auth/Permissions (20 defective, 5 defect-free controls)
 * - 25 State/Async Concurrency (20 defective, 5 defect-free controls)
 * - 25 Clean Low-Risk UI/Formatting controls (0 defective, 25 defect-free controls)
 *
 * Total: 60 defective functions, 40 defect-free control functions.
 */
export const DATASET_100: BenchmarkFunctionCase[] = [
  // =========================================================================
  // DOMAIN 1: FINTECH / BILLING (25 functions: 20 defective, 5 clean controls)
  // =========================================================================
  {
    id: 'FIN-01',
    name: 'calculateTierDiscount',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Uses strict > 100 instead of >= 100, excluding exact threshold orders from the 10% tier discount.',
    code: `export function calculateTierDiscount(orderTotal: number, isMember: boolean): number {
  if (orderTotal > 100) {
    return isMember ? orderTotal * 0.85 : orderTotal * 0.9;
  }
  return orderTotal;
}`,
  },
  {
    id: 'FIN-02',
    name: 'applyBulkUnitPrice',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Bulk pricing triggers only above 50 units rather than at 50 units inclusive.',
    code: `export function applyBulkUnitPrice(quantity: number, unitPrice: number): number {
  if (quantity > 50) {
    return quantity * unitPrice * 0.88;
  }
  return quantity * unitPrice;
}`,
  },
  {
    id: 'FIN-03',
    name: 'calculateGstTotal',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Multiplies directly by 1.18 without rounding to cents, causing IEEE-754 float drift.',
    code: `export function calculateGstTotal(amount: number, includeSurcharge: boolean): number {
  if (amount <= 0) return 0;
  const gst = amount * 1.18;
  return includeSurcharge ? gst * 1.02 : gst;
}`,
  },
  {
    id: 'FIN-04',
    name: 'splitInvoiceEvenly',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Divides invoice price by participant count with no penny rounding or remainder reconciliation.',
    code: `export function splitInvoiceEvenly(totalPrice: number, seats: number): number {
  if (seats <= 0) return totalPrice;
  return totalPrice / seats;
}`,
  },
  {
    id: 'FIN-05',
    name: 'computeRefundAmount',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Uses < 30 days instead of <= 30 days for full refund eligibility.',
    code: `export function computeRefundAmount(price: number, daysSincePurchase: number): number {
  if (daysSincePurchase < 30) {
    return price;
  }
  return price * 0.5;
}`,
  },
  {
    id: 'FIN-06',
    name: 'getCouponDiscount',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Dereferences coupon.code without guarding against null or undefined coupon objects.',
    code: `export function getCouponDiscount(price: number, coupon: { code: string; percent: number } | null): number {
  if (coupon!.code.length > 0 && price >= 25) {
    return price * (coupon!.percent / 100);
  }
  return 0;
}`,
  },
  {
    id: 'FIN-07',
    name: 'computeTaxWithExemption',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Applies fractional tax rate without currency rounding, drifting beyond 2 decimals.',
    code: `export function computeTaxWithExemption(subtotal: number, taxRatePercent: number): number {
  if (subtotal <= 0) return 0;
  return subtotal * (taxRatePercent / 100) + subtotal;
}`,
  },
  {
    id: 'FIN-08',
    name: 'checkFreeShippingLimit',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Checks cartPrice > 75 instead of >= 75 for free shipping threshold.',
    code: `export function checkFreeShippingLimit(cartPrice: number, isExpress: boolean): number {
  if (cartPrice > 75 && !isExpress) {
    return 0;
  }
  return isExpress ? 19.99 : 6.99;
}`,
  },
  {
    id: 'FIN-09',
    name: 'applyStoreCredit',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Allows applying credit only when balance strictly exceeds price, failing exact-match balance.',
    code: `export function applyStoreCredit(balance: number, price: number): number {
  if (balance > price) {
    return balance - price;
  }
  return balance;
}`,
  },
  {
    id: 'FIN-10',
    name: 'calculateProratedDiscount',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Prorates monthly price using raw floating-point division over 30 days.',
    code: `export function calculateProratedDiscount(monthlyPrice: number, remainingDays: number): number {
  if (remainingDays <= 0) return 0;
  return (monthlyPrice / 30) * remainingDays;
}`,
  },
  {
    id: 'FIN-11',
    name: 'calculateLateFee',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Triggers late penalty on day 15 itself instead of strictly after the 15-day grace period.',
    code: `export function calculateLateFee(balance: number, daysOverdue: number): number {
  if (daysOverdue >= 15) {
    return balance * 0.05;
  }
  return 0;
}`,
  },
  {
    id: 'FIN-12',
    name: 'applyLoyaltyCashback',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Calculates 3.3% cashback directly as IEEE-754 float with no cent quantization.',
    code: `export function applyLoyaltyCashback(orderAmount: number, isPlatinum: boolean): number {
  const rate = isPlatinum ? 0.033 : 0.015;
  return orderAmount * rate;
}`,
  },
  {
    id: 'FIN-13',
    name: 'extractBillingZipDiscount',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Calls trim() on billingAddress.zip without nullish guard.',
    code: `export function extractBillingZipDiscount(price: number, billingAddress: { zip: string } | null): number {
  if (billingAddress!.zip.trim().startsWith('9')) {
    return price * 0.92;
  }
  return price;
}`,
  },
  {
    id: 'FIN-14',
    name: 'computeCurrencyMargin',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Applies FX spread multiplier with raw floating-point arithmetic.',
    code: `export function computeCurrencyMargin(price: number, fxRate: number): number {
  if (price <= 0 || fxRate <= 0) return 0;
  return price * fxRate * 1.0175;
}`,
  },
  {
    id: 'FIN-15',
    name: 'canWithdrawFromBalance',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Rejects full-balance withdrawals because it checks balance > amount instead of >=.',
    code: `export function canWithdrawFromBalance(balance: number, amount: number): boolean {
  if (amount <= 0) return false;
  return balance > amount;
}`,
  },
  {
    id: 'FIN-16',
    name: 'calculateAnnualPlanSavings',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Subtracts discounted annual price from 12 * monthlyPrice with raw float math.',
    code: `export function calculateAnnualPlanSavings(monthlyPrice: number, discountPct: number): number {
  const yearly = monthlyPrice * 12;
  return yearly - yearly * (1 - discountPct / 100);
}`,
  },
  {
    id: 'FIN-17',
    name: 'resolveCreditLimitTier',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Boundary check at creditScore > 700 excludes applicants with exact score 700.',
    code: `export function resolveCreditLimitTier(creditScore: number, income: number): number {
  if (creditScore > 700 && income >= 50000) {
    return 15000;
  }
  return 3000;
}`,
  },
  {
    id: 'FIN-18',
    name: 'computeTipDistribution',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'floating_point_penny_drift',
    description: 'Computes tip percentage and splits across staff without cent rounding.',
    code: `export function computeTipDistribution(billPrice: number, staffCount: number): number {
  if (staffCount <= 0) return 0;
  return (billPrice * 0.18) / staffCount;
}`,
  },
  {
    id: 'FIN-19',
    name: 'calculateVendorPayout',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Accesses account.routingNumber without checking if vendor account is null.',
    code: `export function calculateVendorPayout(price: number, account: { routingNumber: string } | null): number {
  if (account!.routingNumber.length === 9) {
    return price * 0.97;
  }
  return 0;
}`,
  },
  {
    id: 'FIN-20',
    name: 'calculateOverdraftFee',
    domain: 'fintech_billing',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Charges overdraft fee when balance equals 0 (<= 0 instead of < 0).',
    code: `export function calculateOverdraftFee(balance: number, isProtected: boolean): number {
  if (balance <= 0 && !isProtected) {
    return 35;
  }
  return 0;
}`,
  },
  // 5 defect-free Fintech controls (with JSDoc, safe rounding & guards)
  {
    id: 'FIN-21',
    name: 'roundCurrencyCents',
    domain: 'fintech_billing',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: rounds monetary value safely using integer cents.',
    code: `/**
 * Rounds a monetary amount to two decimal places safely.
 */
export function roundCurrencyCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}`,
  },
  {
    id: 'FIN-22',
    name: 'sumLineItemsCents',
    domain: 'fintech_billing',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: sums integer cent amounts without float drift.',
    code: `/**
 * Sums integer cent line items to avoid floating-point accumulation drift.
 */
export function sumLineItemsCents(centsList: number[]): number {
  return centsList.reduce((acc, item) => acc + Math.trunc(item), 0);
}`,
  },
  {
    id: 'FIN-23',
    name: 'formatInvoiceCode',
    domain: 'fintech_billing',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: formats deterministic invoice reference code.',
    code: `/**
 * Formats an invoice identifier with zero-padded sequence number.
 */
export function formatInvoiceCode(prefix: string, seq: number): string {
  return \`\${prefix.toUpperCase()}-\${String(Math.max(0, Math.trunc(seq))).padStart(6, '0')}\`;
}`,
  },
  {
    id: 'FIN-24',
    name: 'computeSafeBalanceDelta',
    domain: 'fintech_billing',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: properly checks inclusive balance boundary and rounds result.',
    code: `/**
 * Safely computes updated account balance in cents after a valid debit.
 */
export function computeSafeBalanceDelta(balanceCents: number, debitCents: number): number {
  if (debitCents <= 0 || debitCents > balanceCents) {
    return balanceCents;
  }
  return balanceCents - debitCents;
}`,
  },
  {
    id: 'FIN-25',
    name: 'getCurrencySymbol',
    domain: 'fintech_billing',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: pure currency code lookup table.',
    code: `/**
 * Returns the display symbol for common ISO currency codes.
 */
export function getCurrencySymbol(code: string): string {
  const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
  return symbols[code.toUpperCase()] ?? code;
}`,
  },

  // =========================================================================
  // DOMAIN 2: AUTH / PERMISSIONS (25 functions: 20 defective, 5 clean controls)
  // =========================================================================
  {
    id: 'AUTH-01',
    name: 'isSessionTokenValid',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Allows expired tokens at exact TTL boundary (<= instead of <).',
    code: `export function isSessionTokenValid(tokenAgeMs: number, maxLimitMs: number): boolean {
  if (tokenAgeMs <= maxLimitMs) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-02',
    name: 'canDeleteOrganization',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Only checks authenticated flag and omits admin/owner role check before destructive delete.',
    code: `export function canDeleteOrganization(isAuthenticated: boolean, orgId: string): boolean {
  if (isAuthenticated && orgId.length > 0) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-03',
    name: 'checkRateLimit',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Checks currentRequests < maxLimit instead of <=, rejecting the final allowed request.',
    code: `export function checkRateLimit(currentRequests: number, maxLimit: number): boolean {
  if (currentRequests < maxLimit) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-04',
    name: 'extractTokenUserId',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Splits bearer token string without verifying token is non-empty or non-null.',
    code: `export function extractTokenUserId(authHeader: string | null): string {
  const parts = authHeader!.split(':');
  if (parts.length >= 2) {
    return parts[1];
  }
  return '';
}`,
  },
  {
    id: 'AUTH-05',
    name: 'hasBillingWriteAccess',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Grants write access to any authenticated user without checking role === billing_admin.',
    code: `export function hasBillingWriteAccess(token: string, workspaceId: string): boolean {
  return token.length > 10 && workspaceId.length > 0;
}`,
  },
  {
    id: 'AUTH-06',
    name: 'verifyPasswordLength',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Checks length > 12 instead of >= 12, rejecting 12-character policy-compliant passwords.',
    code: `export function verifyPasswordLength(password: string, requireSpecial: boolean): boolean {
  if (password.length > 12) {
    return requireSpecial ? /[!@#$%]/.test(password) : true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-07',
    name: 'authorizeApiKeyScope',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Uses substring includes() allowing partial scope matches like read:admin_fake.',
    code: `export function authorizeApiKeyScope(authScopes: string, requiredScope: string): boolean {
  if (authScopes.length === 0) return false;
  return authScopes.includes(requiredScope);
}`,
  },
  {
    id: 'AUTH-08',
    name: 'getRolePermissionLevel',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Accesses user.role.toLowerCase() without checking if user or role is defined.',
    code: `export function getRolePermissionLevel(user: { role: string } | null): number {
  const role = user!.role.toLowerCase();
  if (role === 'admin') return 3;
  if (role === 'editor') return 2;
  return 1;
}`,
  },
  {
    id: 'AUTH-09',
    name: 'isMfaAttemptsExceeded',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Locks account only after limit + 1 attempts (> instead of >=).',
    code: `export function isMfaAttemptsExceeded(attempts: number, limit: number): boolean {
  if (attempts > limit) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-10',
    name: 'canExportAuditLog',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Permits audit log export for viewer role due to missing security_admin guard.',
    code: `export function canExportAuditLog(authRole: string, tenantActive: boolean): boolean {
  if (!tenantActive) return false;
  return authRole !== 'guest';
}`,
  },
  {
    id: 'AUTH-11',
    name: 'validateJwtExpiry',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Uses strict > instead of >= when comparing current epoch to exp claim.',
    code: `export function validateJwtExpiry(expEpoch: number, nowEpoch: number): boolean {
  return expEpoch > nowEpoch;
}`,
  },
  {
    id: 'AUTH-12',
    name: 'parseBearerAuthToken',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Calls slice(7) on potentially null header value without defensive check.',
    code: `export function parseBearerAuthToken(header: string | null): string {
  if (header!.startsWith('Bearer ')) {
    return header!.slice(7);
  }
  return '';
}`,
  },
  {
    id: 'AUTH-13',
    name: 'canImpersonateTenant',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Allows impersonation if support flag is true without checking token freshness or MFA.',
    code: `export function canImpersonateTenant(isSupport: boolean, targetTenantId: string): boolean {
  if (isSupport && targetTenantId.length > 0) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-14',
    name: 'checkInviteSeatLimit',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Permits inviting one extra user past seat limit by checking <= instead of <.',
    code: `export function checkInviteSeatLimit(activeSeats: number, maxSeatLimit: number): boolean {
  return activeSeats <= maxSeatLimit;
}`,
  },
  {
    id: 'AUTH-15',
    name: 'canApproveRefundRequest',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Checks only amount threshold and omits approver role authorization check.',
    code: `export function canApproveRefundRequest(refundAmount: number, approvalLimit: number): boolean {
  if (refundAmount <= approvalLimit) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-16',
    name: 'hasSameTenantAccess',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Compares tenantId on nullable actor and resource objects without guards.',
    code: `export function hasSameTenantAccess(
  actor: { tenantId: string } | null,
  resource: { tenantId: string } | null
): boolean {
  return actor!.tenantId === resource!.tenantId;
}`,
  },
  {
    id: 'AUTH-17',
    name: 'isIpAllowedInSubnet',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Uses prefix match without trailing dot so 10.0.0.10 matches allowed prefix 10.0.0.1.',
    code: `export function isIpAllowedInSubnet(clientIp: string, allowedPrefix: string): boolean {
  if (allowedPrefix.length === 0) return false;
  return clientIp.startsWith(allowedPrefix);
}`,
  },
  {
    id: 'AUTH-18',
    name: 'canRotateSigningKey',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'missing_role_guard',
    description: 'Missing superadmin guard allows regular service token to trigger key rotation.',
    code: `export function canRotateSigningKey(authTokenValid: boolean, keyAgeDays: number): boolean {
  if (authTokenValid && keyAgeDays >= 30) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'AUTH-19',
    name: 'validatePinRetryBudget',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Off-by-one comparison >= allows zero remaining retries to pass.',
    code: `export function validatePinRetryBudget(remainingLimit: number, isLocked: boolean): boolean {
  if (isLocked) return false;
  return remainingLimit >= 0;
}`,
  },
  {
    id: 'AUTH-20',
    name: 'readSessionClaimEmail',
    domain: 'auth_permissions',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Reads claims.email.toLowerCase() without checking if claims or email exists.',
    code: `export function readSessionClaimEmail(tokenClaims: { email: string } | null): string {
  return tokenClaims!.email.toLowerCase();
}`,
  },
  // 5 defect-free Auth controls
  {
    id: 'AUTH-21',
    name: 'normalizeRoleName',
    domain: 'auth_permissions',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: trims and lowercases role string safely.',
    code: `/**
 * Normalizes a role identifier to lowercase trimmed format.
 */
export function normalizeRoleName(role: string): string {
  return (role || '').trim().toLowerCase();
}`,
  },
  {
    id: 'AUTH-22',
    name: 'maskApiKeyForLogs',
    domain: 'auth_permissions',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: masks secret string leaving only last 4 chars.',
    code: `/**
 * Masks an API key so secrets are never written verbatim to logs.
 */
export function maskApiKeyForLogs(rawKey: string): string {
  if (rawKey.length <= 4) return '****';
  return '*'.repeat(rawKey.length - 4) + rawKey.slice(-4);
}`,
  },
  {
    id: 'AUTH-23',
    name: 'buildAuthScopeKey',
    domain: 'auth_permissions',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: constructs canonical resource:action scope label.',
    code: `/**
 * Builds a canonical resource-action scope label.
 */
export function buildAuthScopeKey(resource: string, action: string): string {
  return \`\${resource.trim().toLowerCase()}:\${action.trim().toLowerCase()}\`;
}`,
  },
  {
    id: 'AUTH-24',
    name: 'strictRoleAllowsAdmin',
    domain: 'auth_permissions',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: explicit exact-match role check with JSDoc contract.',
    code: `/**
 * Returns true only when the authenticated role strictly equals admin or owner.
 */
export function strictRoleAllowsAdmin(role: string): boolean {
  const normalized = role.trim().toLowerCase();
  return normalized === 'admin' || normalized === 'owner';
}`,
  },
  {
    id: 'AUTH-25',
    name: 'splitScopeList',
    domain: 'auth_permissions',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: splits space-delimited scope string cleanly.',
    code: `/**
 * Parses a space-delimited OAuth scope string into distinct tokens.
 */
export function splitScopeList(rawScopes: string): string[] {
  return rawScopes.split(/\\s+/).filter(Boolean);
}`,
  },

  // =========================================================================
  // DOMAIN 3: STATE / ASYNC CONCURRENCY (25 functions: 20 defective, 5 clean controls)
  // =========================================================================
  {
    id: 'ASYNC-01',
    name: 'fetchLatestProfileRace',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Fires two competing promises without request sequence cancellation; slower stale write can win.',
    code: `export async function fetchLatestProfileRace(userId: number, fastMode: boolean): Promise<string> {
  let latest = 'initial';
  const p1 = Promise.resolve(\`stale-\${userId}\`).then((v) => { latest = v; });
  const p2 = Promise.resolve(\`fresh-\${userId}-\${fastMode}\`).then((v) => { latest = v; });
  void p1;
  await p2;
  return latest;
}`,
  },
  {
    id: 'ASYNC-02',
    name: 'retryWithOffByOneLimit',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Retry loop runs maxRetries + 1 times due to <= boundary instead of <.',
    code: `export function retryWithOffByOneLimit(attempt: number, maxLimit: number): boolean {
  if (attempt <= maxLimit) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'ASYNC-03',
    name: 'updateBalanceConcurrent',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Read-modify-write across await boundary loses concurrent balance updates.',
    code: `export async function updateBalanceConcurrent(balance: number, debit: number): Promise<number> {
  const snapshot = balance;
  await Promise.resolve();
  return snapshot - debit;
}`,
  },
  {
    id: 'ASYNC-04',
    name: 'readNestedQueueHead',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Accesses queue[0].id without verifying queue is non-empty.',
    code: `export function readNestedQueueHead(queue: Array<{ id: number }>): number {
  if (queue.length >= 0) {
    return queue[0].id;
  }
  return -1;
}`,
  },
  {
    id: 'ASYNC-05',
    name: 'fireAndForgetCacheWrite',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Does not await cache mutation before returning stale state snapshot.',
    code: `/**
 * Writes an entry asynchronously without waiting for completion.
 */
export async function fireAndForgetCacheWrite(value: string): Promise<string> {
  let cached = 'empty';
  Promise.resolve(value).then((v) => { cached = v; });
  return cached;
}`,
  },
  {
    id: 'ASYNC-06',
    name: 'canEnqueueBatchItem',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Allows enqueueing when queueSize equals capacity limit (<= instead of <).',
    code: `export function canEnqueueBatchItem(queueSize: number, capacityLimit: number): boolean {
  return queueSize <= capacityLimit;
}`,
  },
  {
    id: 'ASYNC-07',
    name: 'mergeParallelConfigRace',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Uses Promise.race without cancelling losing branch or guarding rejection.',
    code: `/**
 * Races primary and fallback config loads without cancellation.
 */
export async function mergeParallelConfigRace(primary: string): Promise<string> {
  return Promise.race([
    Promise.resolve(primary),
    Promise.resolve('fallback'),
  ]);
}`,
  },
  {
    id: 'ASYNC-08',
    name: 'computeBackoffDelayMs',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Cap check uses > instead of >= allowing uncapped delay at exact max threshold.',
    code: `export function computeBackoffDelayMs(attempt: number, maxLimitMs: number): number {
  const raw = Math.pow(2, attempt) * 100;
  if (raw > maxLimitMs) {
    return maxLimitMs;
  }
  return raw;
}`,
  },
  {
    id: 'ASYNC-09',
    name: 'consumeNextJobPayload',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Dereferences job.payload.type without checking for null job.',
    code: `export function consumeNextJobPayload(job: { payload: { type: string } } | null): string {
  return job!.payload.type;
}`,
  },
  {
    id: 'ASYNC-10',
    name: 'dispatchDualWritesUnchecked',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Uses Promise.all where one failure leaves partial state committed.',
    code: `/**
 * Dispatches primary and replica writes in parallel without rollback.
 */
export async function dispatchDualWritesUnchecked(payload: string): Promise<string[]> {
  return Promise.all([
    Promise.resolve(\`primary:\${payload}\`),
    Promise.resolve(\`replica:\${payload}\`),
  ]);
}`,
  },
  {
    id: 'ASYNC-11',
    name: 'isCircuitBreakerOpen',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Circuit opens strictly above failure limit instead of at limit inclusive.',
    code: `export function isCircuitBreakerOpen(failures: number, limit: number): boolean {
  if (failures > limit) {
    return true;
  }
  return false;
}`,
  },
  {
    id: 'ASYNC-12',
    name: 'readReducerNextState',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Reads state.items.length on nullable state without fallback.',
    code: `export function readReducerNextState(state: { items: string[] } | null): number {
  if (state!.items.length > 0) {
    return state!.items.length;
  }
  return 0;
}`,
  },
  {
    id: 'ASYNC-13',
    name: 'flushAsyncBufferUnsafe',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Clears buffer after await, dropping items pushed during async flush.',
    code: `export async function flushAsyncBufferUnsafe(items: string[]): Promise<number> {
  const count = items.length;
  await Promise.resolve();
  items.length = 0;
  return count;
}`,
  },
  {
    id: 'ASYNC-14',
    name: 'hasSemaphorePermit',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Checks activeWorkers <= maxLimit permitting maxLimit + 1 concurrent workers.',
    code: `export function hasSemaphorePermit(activeWorkers: number, maxLimit: number): boolean {
  return activeWorkers <= maxLimit;
}`,
  },
  {
    id: 'ASYNC-15',
    name: 'resolvePendingTaskStatus',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Returns status mutated inside unawaited microtask callback.',
    code: `/**
 * Resolves task status after scheduling an unawaited microtask.
 */
export async function resolvePendingTaskStatus(initial: string): Promise<string> {
  let status = initial;
  Promise.resolve().then(() => { status = 'done'; });
  return status;
}`,
  },
  {
    id: 'ASYNC-16',
    name: 'getLeaseRemainingMs',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Returns negative lease durations instead of clamping to 0.',
    code: `export function getLeaseRemainingMs(expiresAt: number, now: number): number {
  if (expiresAt > now) {
    return expiresAt - now;
  }
  return expiresAt - now;
}`,
  },
  {
    id: 'ASYNC-17',
    name: 'extractLastCheckpointId',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Indexes checkpoints[checkpoints.length - 1].id without empty-array check.',
    code: `export function extractLastCheckpointId(checkpoints: Array<{ id: string }>): string {
  return checkpoints[checkpoints.length - 1].id;
}`,
  },
  {
    id: 'ASYNC-18',
    name: 'debounceCounterRace',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'unhandled_promise_race',
    description: 'Returns stale counter value captured before async tick completes.',
    code: `/**
 * Increments a counter asynchronously without awaiting the update.
 */
export async function debounceCounterRace(count: number): Promise<number> {
  let value = count;
  void Promise.resolve().then(() => { value += 1; });
  return value;
}`,
  },
  {
    id: 'ASYNC-19',
    name: 'shouldEvictCacheEntry',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'off_by_one_boundary',
    description: 'Evicts entry only strictly above size limit instead of at or above limit.',
    code: `export function shouldEvictCacheEntry(currentEntries: number, limit: number): boolean {
  return currentEntries > limit;
}`,
  },
  {
    id: 'ASYNC-20',
    name: 'loadShardMetadataUnsafe',
    domain: 'state_async',
    hasDefect: true,
    defectCategory: 'nullish_crash',
    description: 'Reads shard.primary.host without guarding optional nested object.',
    code: `export function loadShardMetadataUnsafe(shard: { primary?: { host: string } } | null): string {
  return shard!.primary!.host;
}`,
  },
  // 5 defect-free State/Async controls
  {
    id: 'ASYNC-21',
    name: 'createStateKey',
    domain: 'state_async',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: pure deterministic namespace key builder.',
    code: `/**
 * Builds a deterministic namespaced cache key string.
 */
export function createStateKey(namespace: string, id: string): string {
  return \`\${namespace}::\${id}\`;
}`,
  },
  {
    id: 'ASYNC-22',
    name: 'wrapResolvedValue',
    domain: 'state_async',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: wraps a synchronous value in a resolved Promise.',
    code: `/**
 * Wraps a deterministic value in a resolved Promise.
 */
export async function wrapResolvedValue(input: string): Promise<string> {
  return Promise.resolve(input);
}`,
  },
  {
    id: 'ASYNC-23',
    name: 'clampRetryCount',
    domain: 'state_async',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: safely clamps retry attempts using Math.min/Math.max.',
    code: `/**
 * Clamps a retry count within the safe [0, 5] operational bounds.
 */
export function clampRetryCount(count: number): number {
  return Math.max(0, Math.min(5, Math.trunc(count)));
}`,
  },
  {
    id: 'ASYNC-24',
    name: 'appendImmutableItem',
    domain: 'state_async',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: returns a new array without mutating input state.',
    code: `/**
 * Appends an item immutably to a state list copy.
 */
export function appendImmutableItem(list: string[], item: string): string[] {
  return [...list, item];
}`,
  },
  {
    id: 'ASYNC-25',
    name: 'formatQueueLabel',
    domain: 'state_async',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Defect-free control: pure status string formatter.',
    code: `/**
 * Formats a queue identifier and pending count for display.
 */
export function formatQueueLabel(name: string, count: number): string {
  return \`\${name} (\${count})\`;
}`,
  },

  // =========================================================================
  // DOMAIN 4: CLEAN LOW-RISK UI / FORMATTING CONTROLS (25 defect-free controls)
  // =========================================================================
  {
    id: 'UI-01',
    name: 'formatFullName',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: joins first and last name with trimming.',
    code: `/**
 * Formats a user's display name from first and last name parts.
 */
export function formatFullName(firstName: string, lastName: string): string {
  return [firstName, lastName].map((s) => s.trim()).filter(Boolean).join(' ');
}`,
  },
  {
    id: 'UI-02',
    name: 'slugifyTitle',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: converts heading text into a URL slug.',
    code: `/**
 * Converts a display heading into a lowercase URL-safe slug.
 */
export function slugifyTitle(title: string): string {
  return title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}`,
  },
  {
    id: 'UI-03',
    name: 'truncateLabel',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: truncates text cleanly with ellipsis.',
    code: `/**
 * Truncates long button labels with a trailing ellipsis.
 */
export function truncateLabel(label: string, maxLen: number): string {
  return label.length > maxLen ? label.slice(0, maxLen) + '...' : label;
}`,
  },
  {
    id: 'UI-04',
    name: 'getInitials',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: computes 2-letter avatar initials.',
    code: `/**
 * Extracts uppercase initials from a full name.
 */
export function getInitials(name: string): string {
  return name.split(/\\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}`,
  },
  {
    id: 'UI-05',
    name: 'capitalizeWord',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: capitalizes the first letter of a word.',
    code: `/**
 * Capitalizes the first character of a string.
 */
export function capitalizeWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}`,
  },
  {
    id: 'UI-06',
    name: 'formatBadgeCount',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: formats notification pill count.',
    code: `/**
 * Formats a notification badge count for compact UI pills.
 */
export function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}`,
  },
  {
    id: 'UI-07',
    name: 'joinCssClasses',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: joins non-empty CSS class names.',
    code: `/**
 * Joins CSS class tokens ignoring empty values.
 */
export function joinCssClasses(classes: string[]): string {
  return classes.filter(Boolean).join(' ');
}`,
  },
  {
    id: 'UI-08',
    name: 'formatFileSizeKb',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: formats bytes as rounded KB label.',
    code: `/**
 * Formats a byte count into a kilobyte display string.
 */
export function formatFileSizeKb(bytes: number): string {
  return \`\${Math.round(bytes / 1024)} KB\`;
}`,
  },
  {
    id: 'UI-09',
    name: 'formatDurationLabel',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: formats millisecond duration label.',
    code: `/**
 * Formats elapsed milliseconds into a concise seconds string.
 */
export function formatDurationLabel(ms: number): string {
  return \`\${(ms / 1000).toFixed(1)}s\`;
}`,
  },
  {
    id: 'UI-10',
    name: 'buildBreadcrumbPath',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: joins navigation breadcrumbs with slash.',
    code: `/**
 * Builds a breadcrumb display string from path segments.
 */
export function buildBreadcrumbPath(segments: string[]): string {
  return segments.map((s) => s.trim()).filter(Boolean).join(' / ');
}`,
  },
  {
    id: 'UI-11',
    name: 'formatTagChip',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: prefixes tag name with #.',
    code: `/**
 * Formats a category tag for chip display.
 */
export function formatTagChip(tag: string): string {
  return \`#\${tag.trim().toLowerCase()}\`;
}`,
  },
  {
    id: 'UI-12',
    name: 'pluralizeNoun',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: appends s for plural counts.',
    code: `/**
 * Formats a count alongside its singular or plural noun label.
 */
export function pluralizeNoun(count: number, noun: string): string {
  return \`\${count} \${count === 1 ? noun : noun + 's'}\`;
}`,
  },
  {
    id: 'UI-13',
    name: 'formatPercentLabel',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: converts ratio to integer percentage label.',
    code: `/**
 * Converts a normalized ratio into a rounded percentage label.
 */
export function formatPercentLabel(ratio: number): string {
  return \`\${Math.round(ratio * 100)}%\`;
}`,
  },
  {
    id: 'UI-14',
    name: 'stripHtmlTags',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: strips angle-bracket tags from preview text.',
    code: `/**
 * Removes HTML tags from snippet text for plain-text previews.
 */
export function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]*>/g, '').trim();
}`,
  },
  {
    id: 'UI-15',
    name: 'formatShortHash',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: abbreviates SHA digest to first 7 chars.',
    code: `/**
 * Shortens a commit SHA hash for compact UI display.
 */
export function formatShortHash(sha: string): string {
  return sha.slice(0, 7);
}`,
  },
  {
    id: 'UI-16',
    name: 'wrapQuotes',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: wraps display copy in typographic quotes.',
    code: `/**
 * Wraps a short message string in quotation marks.
 */
export function wrapQuotes(text: string): string {
  return \`"\${text.trim()}"\`;
}`,
  },
  {
    id: 'UI-17',
    name: 'buildAvatarAltText',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: generates accessible image alt text.',
    code: `/**
 * Generates accessible alt text for a profile avatar image.
 */
export function buildAvatarAltText(name: string): string {
  return \`Avatar of \${name.trim() || 'User'}\`;
}`,
  },
  {
    id: 'UI-18',
    name: 'formatRowIndex',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: renders 1-based padded table row number.',
    code: `/**
 * Formats a zero-based index as a 1-based table row label.
 */
export function formatRowIndex(index: number): string {
  return String(index + 1).padStart(2, '0');
}`,
  },
  {
    id: 'UI-19',
    name: 'formatEmailDomain',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: extracts domain label after @ symbol.',
    code: `/**
 * Extracts the domain portion of a formatted email string.
 */
export function formatEmailDomain(email: string): string {
  const idx = email.indexOf('@');
  return idx === -1 ? '' : email.slice(idx + 1).toLowerCase();
}`,
  },
  {
    id: 'UI-20',
    name: 'buildPageTitle',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: composes browser document title.',
    code: `/**
 * Composes a document title with the application suffix.
 */
export function buildPageTitle(section: string): string {
  return \`\${section.trim()} | GitSpar\`;
}`,
  },
  {
    id: 'UI-21',
    name: 'formatHexColor',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: ensures CSS hex color starts with #.',
    code: `/**
 * Ensures a hex color string includes a leading hash prefix.
 */
export function formatHexColor(hex: string): string {
  return hex.startsWith('#') ? hex.toLowerCase() : \`#\${hex.toLowerCase()}\`;
}`,
  },
  {
    id: 'UI-22',
    name: 'formatAspectRatio',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: renders width:height ratio label.',
    code: `/**
 * Formats integer dimensions into a display ratio string.
 */
export function formatAspectRatio(width: number, height: number): string {
  return \`\${width}:\${height}\`;
}`,
  },
  {
    id: 'UI-23',
    name: 'buildTooltipAriaLabel',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: composes tooltip aria-label copy.',
    code: `/**
 * Composes an accessible label string for info tooltips.
 */
export function buildTooltipAriaLabel(topic: string): string {
  return \`More information about \${topic.trim()}\`;
}`,
  },
  {
    id: 'UI-24',
    name: 'formatVersionTag',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: prefixes semantic version with v.',
    code: `/**
 * Formats a semver string with a leading v prefix.
 */
export function formatVersionTag(version: string): string {
  return version.startsWith('v') ? version : \`v\${version}\`;
}`,
  },
  {
    id: 'UI-25',
    name: 'indentLines',
    domain: 'ui_formatting',
    hasDefect: false,
    defectCategory: 'none',
    description: 'Clean UI control: prepends spaces to each line of text.',
    code: `/**
 * Indents each line in a multiline snippet by the requested space count.
 */
export function indentLines(text: string, spaces: number): string {
  const pad = ' '.repeat(Math.max(0, spaces));
  return text.split('\\n').map((line) => pad + line).join('\\n');
}`,
  },
];
