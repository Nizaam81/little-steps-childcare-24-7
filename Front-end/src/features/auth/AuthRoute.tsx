import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import {
  authStorageKeys,
  validateAuthSession,
  type AuthRole,
} from "./authSession";

type AuthRouteProps = {
  children: ReactNode;
  requiredRole?: AuthRole;
  guestOnly?: boolean;
};

const sessionKeys: Record<AuthRole, { access: string; refresh: string }> = {
  parent: { access: "parentToken", refresh: "parentRefreshToken" },
  provider: { access: "providerToken", refresh: "providerRefreshToken" },
  admin: { access: "adminToken", refresh: "adminRefreshToken" },
};

const dashboardPaths: Record<AuthRole, string> = {
  parent: "/parent/dashboard",
  provider: "/provider/dashboard",
  admin: "/admin/dashboard",
};

const loginPaths: Record<AuthRole, string> = {
  parent: "/login",
  provider: "/provider/login",
  admin: "/admin/login",
};

type RouteState =
  | { status: "checking" }
  | { status: "ready"; role: AuthRole | null; userId: string | null }
  | { status: "error" };

export default function AuthRoute({
  children,
  requiredRole,
  guestOnly = false,
}: AuthRouteProps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RouteState>({ status: "checking" });

  useEffect(() => {
    let active = true;
    const keys = requiredRole ? sessionKeys[requiredRole] : sessionKeys.parent;
    const hadSession = Boolean(
      localStorage.getItem(keys.access) || localStorage.getItem(keys.refresh),
    );
    void validateAuthSession(keys)
      .then(async (role) => {
        if (active && requiredRole && hadSession && !role) {
          sessionStorage.setItem(`${requiredRole}SessionExpired`, "true");
        }
        if (guestOnly && !requiredRole && !role) {
          for (const candidate of ["provider", "admin"] as const) {
            const candidateHadSession = Boolean(
              localStorage.getItem(sessionKeys[candidate].access) ||
              localStorage.getItem(sessionKeys[candidate].refresh),
            );
            const candidateSession = await validateAuthSession(sessionKeys[candidate]);
            if (active && candidateHadSession && !candidateSession) {
              sessionStorage.setItem(`${candidate}SessionExpired`, "true");
            }
            if (candidateSession) {
              if (active) {
                setState({
                  status: "ready",
                  role: candidateSession.role,
                  userId: candidateSession.id,
                });
              }
              return;
            }
          }
        }
        if (active) {
          setState({
            status: "ready",
            role: role?.role ?? null,
            userId: role?.id ?? null,
          });
        }
      })
      .catch(() => {
        if (active) setState({ status: "error" });
      });

    const onStorageChange = (event: StorageEvent) => {
      if (event.key === null || authStorageKeys.includes(event.key as (typeof authStorageKeys)[number])) {
        setState({ status: "checking" });
        setAttempt((current) => current + 1);
      }
    };
    window.addEventListener("storage", onStorageChange);

    return () => {
      active = false;
      window.removeEventListener("storage", onStorageChange);
    };
  }, [attempt, guestOnly, requiredRole]);

  if (state.status === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f9f7] text-sm text-slate-600">
        Checking your session…
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f6f9f7] px-4 text-center text-sm text-slate-600">
        <p>We couldn’t verify your session. Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => {
            setState({ status: "checking" });
            setAttempt((current) => current + 1);
          }}
          className="rounded-lg bg-[#278a70] px-4 py-2 font-semibold text-white"
        >
          Try again
        </button>
      </main>
    );
  }

  if (guestOnly) {
    return state.role
      ? <Navigate to={dashboardPaths[state.role]} replace />
      : children;
  }

  if (!state.role) {
    return <Navigate to={loginPaths[requiredRole ?? "parent"]} replace />;
  }
  if (requiredRole && state.role !== requiredRole) {
    return <Navigate to={dashboardPaths[state.role]} replace />;
  }
  return (
    <Fragment key={`${state.role}:${state.userId}`}>
      {children}
    </Fragment>
  );
}
