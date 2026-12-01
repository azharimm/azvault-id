import { Link, createRootRoute, Outlet } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return <Outlet />;
}

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="mono-tabular text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Tautan yang kamu buka tidak ada. Kembali ke beranda atau langsung buka
        brankas kamu.
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link to="/">Ke Beranda</Link>
        </Button>
        <Button asChild>
          <Link to="/vault">Buka Vault</Link>
        </Button>
      </div>
    </div>
  );
}
