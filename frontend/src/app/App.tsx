import { HealthStatusCard } from "@/features/health";

export function App() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12 text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,oklch(0.92_0.04_250/0.35),transparent_55%)]" />
      <HealthStatusCard />
    </main>
  );
}

export default App;
