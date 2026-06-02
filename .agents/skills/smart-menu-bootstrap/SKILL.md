---
name: smart-menu-bootstrap
description: Use this skill when initializing the Smart Menu MVP project scaffold, Next.js/Prisma setup, docs, and task structure. Do not use it for payment, POS, AI, or feature implementation beyond bootstrap. Key trigger scenarios include "搭建扫码点餐项目骨架" and "初始化 smart-menu".
---

# smart-menu-bootstrap

## Goal

Initialize the Smart Menu MVP project skeleton with clear docs, tasks, app scaffold, and safety boundaries.

## Trigger examples

- "搭建扫码点餐项目骨架"
- "初始化 smart-menu"
- "生成 Next.js Prisma 点餐 MVP"

## Do not use when

- The task asks to implement payment, POS integration, or AI.
- The task is about detailed schema design or order flow implementation.

## Workflow

1. Confirm the target project and strict profile.
2. Generate or inspect scaffold files, docs, tasks, and domain skills.
3. Verify no `.env` or real secret is created.
4. Confirm no dependency install or remote operation is executed.
5. Report generated files, tests, docs decision, and risks.

## Boundaries

- Do not modify unrelated files.
- Do not add production dependencies unless explicitly approved.
- Do not execute destructive git commands.
- Do not read, print, commit, or otherwise expose secrets.
- Do not push, create PRs, merge, release, or deploy unless explicitly approved.
- Do not implement payment, POS, or AI in the bootstrap task.

## Required output

- Summary.
- Files changed or planned.
- Verification.
- Docs decision.
- Risks and next action.
