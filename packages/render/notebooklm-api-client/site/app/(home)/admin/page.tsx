import { redirect } from 'next/navigation';

/** Admin UI lives on the Worker; this route sends people to the guide + live panel. */
export default function AdminRedirect() {
  redirect('/docs/admin-login');
}
