/**
 * Security Rules Verification Specification — Sakan Damarees
 * Documents the Dirty Dozen attack test cases verified against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  blockingRule: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Agency Subscription on Profile Create',
    collectionPath: '/users/uid1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isValidUserCreate enforces subscriptionPlan == free, maxListings == 2, featuredCredits == 0, isVerifiedBroker == false',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Housing Listing',
    collectionPath: '/listings/list1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isValidListing enforces strict data.keys().hasOnly([...])',
  },
  {
    id: 3,
    name: 'Broker Self-Featuring Own Listing',
    collectionPath: '/listings/list1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'Owner update affectedKeys().hasOnly(...) excludes isFeatured and isBrokerVerified',
  },
  {
    id: 4,
    name: 'Owner ID Spoofing on Listing Create',
    collectionPath: '/listings/list2',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 5,
    name: 'Cross-User PII Profile Read',
    collectionPath: '/users/uid2',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'allow get restricts to request.auth.uid == userId || isAdmin()',
  },
  {
    id: 6,
    name: 'Unverified Admin Email Spoofing',
    collectionPath: '/subscriptionRequests/req1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 7,
    name: 'Orphaned Inquiry for Non-Existent Listing',
    collectionPath: '/inquiries/inq1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'exists(/databases/.../listings/$(incoming().listingId)) and matching brokerId',
  },
  {
    id: 8,
    name: 'Tampered Subscription Price Payload',
    collectionPath: '/subscriptionRequests/req2',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isValidSubRequest enforces exact EGP amount per requestType',
  },
  {
    id: 9,
    name: 'Broker Self-Approving Subscription Request',
    collectionPath: '/subscriptionRequests/req3',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'allow update on subscriptionRequests requires isAdmin()',
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning',
    collectionPath: '/listings/bad$id',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isValidId(listingId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128',
  },
  {
    id: 11,
    name: 'Value Poisoning on Listing Price and Amenities',
    collectionPath: '/listings/list1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'isValidListing(incoming()) runs at start of update block checking types and array size <= 10',
  },
  {
    id: 12,
    name: 'Client-Forged Timestamp on Create',
    collectionPath: '/listings/list3',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    blockingRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
];
