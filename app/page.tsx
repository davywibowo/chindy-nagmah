import { redirect } from "next/navigation";

// Middleware already redirects "/" to /login or the user's dashboard.
// This is a safety net in case middleware is ever bypassed.
export default function RootPage() {
  redirect("/login");
}
