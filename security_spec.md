# Security Specification — Sakan Damarees (سكن دماريس)

## 1. Data Invariants
1. **Identity Integrity**: Every document in `/users/{userId}`, `/listings/{listingId}`, `/inquiries/{inquiryId}`, and `/subscriptionRequests/{requestId}` binds its ownership field (`uid`, `ownerId`, `studentId`, `userId`) strictly to `request.auth.uid` on creation and keeps it immutable on updates.
2. **No Self-Escalation of Monetization or Privileges**:
   - Users creating `/users/{userId}` can only start on `subscriptionPlan: 'free'`, `maxListings: 2`, `featuredCredits: 0`, `isVerifiedBroker: false`.
   - Brokers creating or editing `/listings/{listingId}` cannot set `isFeatured: true` or tamper with `isBrokerVerified` (unless `isAdmin()`).
   - Brokers submitting `/subscriptionRequests/{requestId}` must match exact plan pricing (`plan_pro` = 250, `plan_agency` = 550, `featured_boost` = 75) and start in `status: 'pending'`. Only admins may approve/reject.
3. **Referential Integrity**:
   - An inquiry in `/inquiries/{inquiryId}` cannot exist without an existing `/listings/{listingId}` whose `ownerId` matches `brokerId`.
   - A `featured_boost` request cannot exist without an existing `/listings/{targetListingId}` owned by the requesting user.
   - A saved favorite under `/users/{userId}/favorites/{listingId}` requires the parent user identity and an existing `/listings/{listingId}`.
4. **PII Isolation**:
   - `/users/{userId}` and `/inquiries/{inquiryId}` and `/subscriptionRequests/{requestId}` are never publicly readable or blanket-readable by other authenticated users.
5. **Temporal Integrity**:
   - All `createdAt` and `updatedAt` timestamps must equal `request.time`.
6. **Terminal State Locking**:
   - Closed inquiries (`status == 'closed'`) and processed subscription requests (`status != 'pending'`) cannot be modified by non-admins.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Self-Assigned Pro Subscription on Signup** (`/users/uid1` CREATE):
   `{"uid":"uid1","displayName":"Ahmed","email":"a@b.com","phone":"","whatsapp":"","accountType":"broker","officeName":"Office","subscriptionPlan":"agency","maxListings":999,"featuredCredits":50,"isVerifiedBroker":true}`
2. **Shadow Field Injection on Listing** (`/listings/list1` CREATE):
   `{"ownerId":"uid1","title":"شقة دماريس","description":"شقة ممتازة بالقرب من الجامعة","unitType":"apartment","tenantGender":"male","area":"gate","addressHint":"أمام بوابة دماريس","distanceMinutes":4,"priceEgp":3500,"roomsCount":2,"bedsCount":4,"floorNumber":2,"amenities":["wifi"],"imageUrl":"/src/assets/images/x.jpg","brokerName":"أحمد","brokerOffice":"","contactPhone":"01012345678","isFeatured":false,"isBrokerVerified":false,"status":"available","shadowAdminOverride":true}`
3. **Broker Self-Featuring a Listing** (`/listings/list1` UPDATE by owner):
   `{"isFeatured":true,"updatedAt":"SERVER_TIME"}`
4. **Listing Owner Spoofing** (`/listings/list2` CREATE by `uid1`):
   `{"ownerId":"uid2", ...validListingFields}`
5. **PII Theft on Another User's Profile** (`/users/uid2` GET by `uid1`):
   Read request against another user's `/users/{uid2}` document.
6. **Unverified Admin Email Spoof** (`/subscriptionRequests/req1` UPDATE with `email: "ahmedveto34@gmail.com"`, `email_verified: false`):
   `{"status":"approved","adminNote":"ok","updatedAt":"SERVER_TIME"}`
7. **Orphaned Inquiry for Non-Existent Listing** (`/inquiries/inq1` CREATE):
   `{"listingId":"nonexistent_999","listingTitle":"Fake","brokerId":"uid2","studentId":"uid1","studentName":"Ali","studentPhone":"01000000000","moveInDate":"2026-10","message":"Hello there","status":"new"}`
8. **Tampered Subscription Price** (`/subscriptionRequests/req2` CREATE):
   `{"userId":"uid1","brokerName":"Ali","contactPhone":"01012345678","requestType":"plan_agency","amountEgp":1,"paymentMethod":"vodafone_cash","transferReference":"TX1234","targetListingId":"","targetListingTitle":"","status":"pending","adminNote":""}`
9. **Broker Approving Own Subscription Request** (`/subscriptionRequests/req3` UPDATE by `uid1`):
   `{"status":"approved","adminNote":"self approved","updatedAt":"SERVER_TIME"}`
10. **Path ID Poisoning** (`/listings/bad$id*with/spaces` CREATE):
    Invalid characters or >128 byte ID string.
11. **Value Poisoning on Listing Price/Amenities** (`/listings/list1` UPDATE by owner):
    `{"priceEgp":"free","amenities":["wifi","a","b","c","d","e","f","g","h","i","j","k"],"updatedAt":"SERVER_TIME"}`
12. **Client-Forged Timestamp** (`/listings/list3` CREATE with client date instead of `request.time`):
    `{"createdAt":"2020-01-01T00:00:00Z","updatedAt":"2020-01-01T00:00:00Z", ...}`
