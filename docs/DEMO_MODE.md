# Demo Mode Guide

LeadPilot ships with a complete synthetic **Demo Mode** (`LEADPILOT_DEMO_MODE=true`, `LEADPILOT_ALLOW_EXTERNAL_OUTBOUND=false`).

## Seeded Workspaces
1. **Northstar Realty Demo** (`real-estate`):
   - Real Estate Buyer, Seller, Investor, Commercial Buyer, Tenant, and Suppressed/Opted-Out leads
   - Dual Buyer Acquisition & Seller Listing pipelines + 3 Property listings + 3 Deals
   - Pre-seeded Pending & Approved requests in the Human Approval Center
   - Simulated Inbox thread + Simulated Call transcript + Active Workflows + Tasks & Meetings
2. **Apex Advisory Demo** (`b2b-consulting`):
   - Proves multi-industry portability and strict cross-tenant isolation (`alex@apex-demo.example` cannot view or switch into Northstar Realty Demo).

## Demo Guarantee
- All simulated emails go to `demo_outbox` with status `SIMULATED`.
- All simulated calls record `isSimulated: true` without placing phone calls.
- Analytics displays separate counters for `DEMO` vs `LIVE` events.
