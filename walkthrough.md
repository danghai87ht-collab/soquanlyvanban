# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unverified Cross-Year Override Flag | `server/createApiApp.ts` | 1041 | The document creation handler accepted a cross-year override flag from request input without consistently verifying the caller's role in both Node and Apps Script. | Medium | Fixed | Restricted `allowCrossYearOverride` to authenticated `ADMIN` users in `server/createApiApp.ts` (lines 1041, 1062, 1129-1130) and enforced `data.allowCrossYearOverride && data.isAdmin` inside `apps-script/Code.gs` (lines 1093, 1282). |
| Missing Date & Year Validation on Document Mutations | `server/createApiApp.ts` | 1027 | Invalid or non-numeric dates/years on document saves, updates, and numbering requests could bypass year-boundary checks or fall back loosely. | High | Fixed | Enforced strict ISO date parsing and `2000–2100` year range validation across `/api/numbering/suggest` (lines 614-617), `/api/numbering/issue` (lines 641-654), `/api/documents` POST/PUT (lines 1027-1039, 1081-1112), and `apps-script/Code.gs` (`parsePositiveIntStrict_`, `handleSaveDocument_`, `handleUpdateDocument_`). |
| Unvalidated Book Code & Silent Number Loss on Edit | `apps-script/Code.gs` | 643 | Numbering endpoints did not validate `loaiSo` against active `DANH_MUC` entries, and admin number edits could overwrite old `KHO_SO` records instead of locking the previous number. | High | Fixed | Added `validateActiveBookCode_` (lines 643-661) to reject unknown or inactive register codes, and updated `handleUpdateDocument_` (lines 1303-1450) to cross-check `VAN_BAN`, `CAP_SO`, and `KHO_SO` before preserving the superseded number as `DA_HUY`. |
| Client-Side Tab Role Guard | `src/App.tsx` | 247 | Navigation items hid unauthorized views in the sidebar, but `activeTab` rendering lacked an explicit role check against `visibleNav` if state transitioned programmatically. | Low | Fixed | Added `isTabAllowed` verification in `handleSelectTab` (lines 251-258) and `<main>` view rendering (lines 361-372), alongside explicit role gates on `nhap-van-ban` and `danh-muc`. |
| Response Caching on Authenticated APIs | `server/createApiApp.ts` | 203 | Search and register list responses could be cached by intermediate proxies or browser caches, returning stale document state. | Low | Fixed | Added `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache`, and `Expires: 0` headers on all `/api/*` routes and `cache: 'no-store'` in `src/lib/api.ts`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & Environment Variables | `server/appsScriptClient.ts` & `server/createApiApp.ts` | `APPS_SCRIPT_SECRET` and `APPS_SCRIPT_URL` remain strictly server-side (`process.env`); diagnostic and status endpoints return boolean presence flags (`envVars`) only and never expose secret values or tokens. |
| Authentication & Role Enforcement | `server/auth.ts` & `server/createApiApp.ts` | Every `/api/*` route except `/api/health` passes through `verifyRequestAuth` to validate Firebase ID tokens; privileged endpoints enforce `requireRole('ADMIN', 'VAN_THU')` or `requireRole('ADMIN')`. |
| Numbering Concurrency & Idempotency | `server/createApiApp.ts` & `apps-script/Code.gs` | `withScopeLock` in Node plus `LockService.getScriptLock()` and `CacheService.getScriptCache()` idempotency keys in Apps Script prevent duplicate number allocation across concurrent requests and cold serverless retries. |
| Output & Export Safety | `server/pdfGenerator.ts` & `src/components/SearchView.tsx` | React bindings safely escape all rendered document fields, and server-side PDF/Excel generation writes plain text values from validated records without HTML injection sinks. |

## PoC Verification

### Unprivileged Cross-Year Date Override & Direct Number Edit
| Field | Value |
|---|---|
| Issue Type | Missing Role Authorization on Privileged Document Overrides |
| Impact | Medium |
| Affected File | `server/createApiApp.ts:1041` & `apps-script/Code.gs:1093` |
| Test Scenario | A signed-in `VAN_THU` user submits `POST /api/documents` with `allowCrossYearOverride: true` and `ngayVb: "15/01/2027"` against a 2026 issued number, or `PUT /api/documents/:id` attempting to alter `soVb`. |

#### How It Was Fixed
The backend strips any client-supplied `allowCrossYearOverride` flag unless `user.role === 'ADMIN'` and passes an authenticated `isAdmin` boolean derived from the verified server session rather than the request body. Apps Script also independently checks both `data.allowCrossYearOverride && data.isAdmin` before allowing cross-year entries or direct `soVb` edits.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/documents` enters `verifyRequestAuth` in `server/createApiApp.ts:217` and `requireRole('ADMIN', 'VAN_THU')` at line 1011. | Verified user (`VAN_THU`) enters handler |
| 2 | Line 1041 evaluates `Boolean(body.allowCrossYearOverride) && user.role === 'ADMIN'`, yielding `false`, and sets `isAdmin: false` at line 1062. | Client override flag stripped |
| 3 | Inside `apps-script/Code.gs:1093`, `docYear (2027) !== namBanHanh (2026)` fails the `!(data.allowCrossYearOverride && data.isAdmin)` guard. | **Handled Safely** — request rejected with HTTP 400 |

#### Conclusion
**Fix Verified** - Only a server-verified `ADMIN` user can enable cross-year overrides or modify an already issued document number.

---

### Unauthenticated Access & Client Tab Bypass
| Field | Value |
|---|---|
| Issue Type | Missing Authentication / Access Control |
| Impact | High |
| Affected File | `server/createApiApp.ts:217` & `src/App.tsx:251` |
| Test Scenario | Unauthenticated `GET /api/documents`, `GET /api/users`, or `POST /api/system/diagnose`, and programmatic navigation by a `NGUOI_DUNG` user to `nhap-van-ban` or `cai-dat`. |

#### How It Was Fixed
All API routes other than `/api/health` require a valid Firebase ID token verified by `verifyRequestAuth` and role checks via `requireRole(...)`. On the frontend, `handleSelectTab` and the `<main>` switch check `visibleNav.some((item) => item.key === activeTab)` alongside explicit role checks.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `GET /api/documents` or `POST /api/system/diagnose` hits `app.use('/api', verifyRequestAuth)` at `server/createApiApp.ts:217`. | Blocked with HTTP 401 before reaching any route handler |
| 2 | Authenticated `NGUOI_DUNG` calling `POST /api/numbering/issue` hits `requireRole('ADMIN', 'VAN_THU')` at `server/createApiApp.ts:630`. | Blocked with HTTP 403 |
| 3 | Programmatic `handleSelectTab('cai-dat')` for `NGUOI_DUNG` hits `src/App.tsx:252` (`!visibleNav.some(...)`). | **Handled Safely** — resets to `trang-chu` and refuses render |

#### Conclusion
**Fix Verified** - Unauthenticated callers receive HTTP 401 and low-privilege users are blocked at both UI navigation and backend API boundaries.
