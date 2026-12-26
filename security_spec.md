# Security Specification — 169th Public School Robotics Club Feedback Box

## 1. Data Invariants
- Collection: `/feedback/{feedbackId}`
- Document ID must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- Exact schema keys required and allowed on create: `authorName`, `message`, `pageUrl`, `status`, `createdAt` (no shadow fields).
- `authorName` is a string (`0 <= size <= 80`).
- `message` is a non-empty string (`1 <= size <= 2000`).
- `pageUrl` is a relative site URL starting with `/` (`1 <= size <= 300`).
- `status` must be `'new'` on creation; only `'new'` or `'read'` are valid values.
- `createdAt` must equal `request.time` on creation and is immutable on update.
- `authorName`, `message`, and `pageUrl` are immutable on update.
- Only the verified administrator (`sophio1986@gmail.com` with `email_verified == true`) can `get`, `list`, `update`, or `delete` documents.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)
1. **Shadow/Ghost field on create**: `{ authorName: "A", message: "Hi", pageUrl: "/", status: "new", createdAt: "<serverTime>", isAdmin: true }`
2. **Oversized message (>2000 chars)**: `{ authorName: "A", message: "x".repeat(2001), pageUrl: "/", status: "new", createdAt: "<serverTime>" }`
3. **Empty message**: `{ authorName: "A", message: "", pageUrl: "/", status: "new", createdAt: "<serverTime>" }`
4. **Oversized authorName (>80 chars)**: `{ authorName: "n".repeat(81), message: "Hi", pageUrl: "/", status: "new", createdAt: "<serverTime>" }`
5. **External phishing pageUrl**: `{ authorName: "A", message: "Hi", pageUrl: "https://evil.example", status: "new", createdAt: "<serverTime>" }`
6. **Spoofed status on create**: `{ authorName: "A", message: "Hi", pageUrl: "/", status: "read", createdAt: "<serverTime>" }`
7. **Forged past/future createdAt**: `{ authorName: "A", message: "Hi", pageUrl: "/", status: "new", createdAt: "2020-01-01T00:00:00Z" }`
8. **Invalid document ID**: `/feedback/bad$id.with.chars`
9. **Anonymous read/list attempt**: `list /feedback` or `get /feedback/abc` without auth
10. **Non-admin authenticated read/list attempt**: `list /feedback` as `other@example.com`
11. **Unverified admin email spoof**: `list /feedback` with `email: "sophio1986@gmail.com", email_verified: false`
12. **Admin mutating message body or createdAt**: `update` changing `message` or `createdAt` instead of only `status`
