# Autonomous AI Employee Task Tracker

## 1. Database Additions
- [ ] Add `Mission`, `MissionStep`, `MissionArtifact`, `ArtifactVersion`, `MissionLog`, and `ApprovalRequest` to `schema.prisma`
- [ ] Update `User` relation in `schema.prisma`
- [ ] Run `npx prisma db push` to synchronize database schemas

## 2. Artifact Exporter Service
- [ ] Create `artifacts.service.ts` to output PDF, PPTX, DOCX, XLSX, MD, CSV, SQL, JSON
- [ ] Implement directories initializer and clean structured formatting builders

## 3. Mission Planner Service
- [ ] Create `planner.service.ts` decomposing goals into sequential steps (Research, Analysis, Writing)
- [ ] Support inserting human-check step types requiring approval confirmations

## 4. Mission Executor Engine
- [ ] Create `executor.service.ts` processing sequential queues
- [ ] Support status updates, background execution, error retries, and approval locks
- [ ] Integrate SSE event streaming broadcasters for logs and progress telemetry

## 5. API Controllers & Routes
- [ ] Create Zod validator file `missions.schema.ts`
- [ ] Create `missions.controller.ts` with list, details, creation, approval, and download endpoints
- [ ] Create `missions.routes.ts` mapping routers
- [ ] Mount route prefixes under `/missions` in the main `api.routes.ts`

## 6. Frontend Mission Dashboard
- [ ] Create `MissionDashboard.tsx` displaying timeline steps, running logs, approvals, and artifacts downloads
- [ ] Register path `/missions` inside `App.tsx`
- [ ] Mount sidebar navigation links in `Sidebar.tsx`

## 7. E2E Verification
- [ ] Check compiler builds on backend/frontend
- [ ] Verify execution loops, approval locks, and artifact downloads via browser subagent
