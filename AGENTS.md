# Bazaarilla Admin Web Console instructions

Before implementation, start with [PROJECT_STATUS.md](https://github.com/amitbappa/Order-Backend/blob/master/docs/project/PROJECT_STATUS.md) in **Order-Backend**. Use the shared `docs/project/` directory in the Order-Backend checkout, normally `../BE/docs/project/` on the desktop. If the checkout is absent or on an older branch, use upstream `master` or the local `origin/master` ref. The Backend [AGENTS.md](https://github.com/amitbappa/Order-Backend/blob/master/AGENTS.md) defines the cross-repository maintenance workflow.

Read `PROJECT_STATUS.md`, `BUSINESS_RULES.md`, and `ARCHITECTURE.md` first. Read `COMMERCIAL_COMPLIANCE.md` for onboarding, product approval or pickup, `FINANCIAL_RULES.md` for payment, refund, payout, billing or statutory work, and `DEPLOYMENT_RUNBOOK.md` for operator ingress or deployment. Check `DECISION_LOG.md` and `NEXT_TASKS.md` for approval and completion scope.

Follow [BAZ-DEV-GOVERNANCE-V1.0](https://github.com/amitbappa/Order-Backend/blob/master/docs/project/DEVELOPMENT_WORKFLOW.md) and **Git pull → Open project → Build → Run → Test**. Use the canonical Admin Web repository and the standard bundle and Vite workflow. Choose the approved local Backend using the ignored local proxy configuration.

- Keep Platform Admin, Seller, Store Operator, and Rider portal authorization distinct. Use the Backend contract and blocker codes to drive UI actions. Preserve Admin cookie and CSRF handling, role-scoped views, and protected evidence access.
- The CI gate uses `npm test`, `npm run lint`, and `npm run build`. Cover affected portal roles and HTTP response contracts. Read the local [README](README.md).
- After an approved implementation, merge, or deployment, update the owning document and `PROJECT_STATUS.md` in Order-Backend, with the corresponding PR, revision, verification scope, or deployment evidence. Use a companion Backend documentation change when needed. Keep this file limited to repository guidance and keep credentials and protected evidence out of docs.
