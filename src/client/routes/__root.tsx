import { Link, createRootRoute, Outlet } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return <Outlet />;
}

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="mono-tabular text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold">{t("notFound.title")}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {t("notFound.body")}
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link to="/">{t("notFound.goHome")}</Link>
        </Button>
        <Button asChild>
          <Link to="/vault">{t("notFound.openVault")}</Link>
        </Button>
      </div>
    </div>
  );
}
