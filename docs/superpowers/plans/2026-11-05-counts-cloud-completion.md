# Counts cloud completion implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Complete profile storage, voluntary requests and authorized Admin consultation.

**Architecture:** Keep the existing IndexedDB gateway/outbox and three authenticated Edge Functions. Install the additive schema and activate the existing contracts; only fix defects reproduced by tests.

**Tech Stack:** JavaScript modules, Supabase Auth/PostgreSQL/Edge Functions, IndexedDB, Node tests, Chromium.

**Spec:** ../specs/2026-11-05-counts-cloud-completion.md

## Global constraints

- Preserve all existing drawings, local Counts records, account scoping and offline work.
- Profile sync never creates or sends a commercial request.
- Current server Auth role authorizes Admin; browser flags do not grant access.
- No real email in acceptance tests; clean up synthetic LIVE fixtures.
- Deliver one complete 1.3.13 ZIP and accurate activation/test notes.

## Review focus

- Old queued readings without fields must sync after activation.
- Retried mutations/submissions keep stable IDs and cannot duplicate data.
- Guest/other-owner/role-revoked sessions cannot read Admin data.
- Autosync cannot erase Admin filters/results or trigger mail.
- Provider uncertainty stays visible and retry uses the frozen snapshot.

## Tasks

- [x] Confirm live absence and compare current published configuration.
- [x] Apply the four additive migrations atomically in the existing LIVE project; record exact versions/names and verify all six tables have RLS with no anon SELECT or client DML. LIVE rollback SQL verifier passed.
- [x] Reproduce client/Admin defects, add failing regressions and apply minimal fixes.
- [x] Complete real-token acceptance: 14 real HTTP checks passed with two anonymous Auth sessions, including isolation, CAS/new-client reread and voluntary submission deduplication/frozen snapshot. DB postcheck found one submission and one pending delivery, zero attempts and null provider fields. Counts fixture cleanup left zero rows; two ordinary anonymous Auth visitors remain. Normal bundles restored and exact remote source matches verified: API v2, Admin v2, submit v3, all ACTIVE with JWT verification. Final capabilities: sync/submit/emailReady true, current notice and LIVE environment. No real email; registered/Admin JWT HTTP remains untested and is distinguished from SQL/unit/browser-fixture coverage.
- [x] Run browser acceptance desktop/mobile and complete regression/syntax checks; known terrain failures documented.
- [x] Package the final normal bundles and HTTP receipt with the updated release/docs/cache/manifest, verify the complete ZIP and replace the delivered artifact. Activation and test notes are complete. Backend deployment is distinct from the manual static 1.3.13 upload; no remote static publication.
