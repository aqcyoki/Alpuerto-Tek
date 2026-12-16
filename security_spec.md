# Pabili Po Security Specification (Phase 0)

## 1. Core Data Invariants
1. **Identity Integrity**: No user may create a profile, order, review, report, or support message claiming another user's `uid` or unverified email.
2. **Role & Approval Integrity**: Self-registration may only set `registeredRole` to `CUSTOMER`, `MERCHANT`, or `RIDER`. `CUSTOMER` starts `APPROVED`; `MERCHANT` and `RIDER` MUST start `PENDING` and can only be approved by Town Admin.
3. **PII Isolation**: User profiles (`email`, `phone`, `fullAddress`, `pinLat`, `pinLng`) and misconduct reports (`targetEmail`, `targetPhone`) are readable only by the owning user or Town Admin.
4. **Order Lifecycle & Terminal Locking**:
   - Customer may only cancel an order while `status == 'PLACED'` (before Merchant accepts).
   - Once `status` reaches `DELIVERED` or `CANCELLED`, order state is locked against further delivery/cancel mutations.
   - Rider cannot mark an order `DELIVERED` without providing a `deliveryProofImage`.
   - Deactivated/suspended stores (`approved == false`) cannot mutate products, orders, or review replies.
5. **Master Gate Subcollections**: Support messages under `/tickets/{ticketId}/messages/{messageId}` inherit authorization directly from parent `/tickets/{ticketId}` (`userId == auth.uid` or Admin).
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps MUST equal server `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/users/{uid}` with `registeredRole: "ADMIN"`.
2. **Self-Approve Merchant**: Creating `/users/{uid}` with `registeredRole: "MERCHANT", approvalStatus: "APPROVED"`.
3. **Ghost Field Shadow Update**: Updating `/users/{uid}` with `{ displayName: "Test", approvalStatus: "APPROVED" }`.
4. **Cross-User Profile Read (PII Leak)**: Signed-in customer calling `get(/users/otherUid)`.
5. **Unverified Email Write**: Signed-in user with `email_verified: false` attempting `create` on `/orders/{orderId}`.
6. **Customer Cancel After Accept**: Customer updating `/orders/{id}` from `PREPARING` to `CANCELLED`.
7. **Rider Deliver Without Proof**: Rider updating `/orders/{id}` to `DELIVERED` without `deliveryProofImage`.
8. **Suspended Merchant Menu Edit**: Merchant whose store has `approved: false` creating/updating `/products/{id}`.
9. **Spoofed Order Owner**: Customer creating `/orders/{id}` with `customerId: "victimUid"`.
10. **Forged Review Without Delivery**: Customer creating `/reviews/{id}` referencing an order with `status: "PLACED"`.
11. **Non-Owner Ticket Message Read**: Signed-in user reading `/tickets/otherTicketId/messages/msg1`.
12. **Client Timestamp Forgery / ID Poisoning**: Creating `/orders/invalid$id` or with client-supplied `createdAt` instead of `request.time`.
