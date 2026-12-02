import type { ReactNode } from "react";
import AuthRoute from "./AuthRoute";
import type { AuthRole } from "./authSession";

export default function GuestRoute({
  children,
  role,
}: {
  children: ReactNode;
  role: AuthRole;
}) {
  return <AuthRoute requiredRole={role} guestOnly>{children}</AuthRoute>;
}
