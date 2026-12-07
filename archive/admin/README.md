# Archived admin pages

Removed from the live site on 07/12/26. To restore, move the files back and
re-add the `/admin/login` and `/admin` routes in `client/src/App.tsx`:

- `Login.tsx`, `Dashboard.tsx` -> `client/src/pages/admin/`
- `RequireAdminAuth.tsx` -> `client/src/components/admin/`
- `AdminLayout.tsx` -> `client/src/components/layout/`
