import { Database, RefreshCw, Server, Sparkles } from "lucide-react";
import { motion } from "motion/react";

import {
  RippleButton,
  RippleButtonRipples,
} from "@/components/animate-ui/components/buttons/ripple";
import { Fade } from "@/components/animate-ui/primitives/effects/fade";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { useHealthStatus } from "@/features/health/hooks";

export function HealthStatusCard() {
  const { health, isLoading, isBackendUp, isDbConnected, errorMessage, refresh } =
    useHealthStatus();

  return (
    <Fade className="relative z-10 w-full max-w-xl" delay={80}>
      <Card className="shadow-lg">
        <CardHeader className="border-b">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <motion.div
                initial={{ rotate: -10, scale: 0.9 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"
              >
                <Icon icon={Sparkles} size="md" />
              </motion.div>
              <div>
                <CardTitle className="text-lg">Dubbing V2 Workspace</CardTitle>
                <CardDescription>
                  FastAPI + asyncpg + Pydantic &middot; Vite + Axios + React Query
                </CardDescription>
              </div>
            </div>
            <Badge variant={isBackendUp ? "default" : "destructive"}>
              {isLoading ? "Checking..." : isBackendUp ? "Online" : "Offline"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3.5">
            <div className="flex items-center gap-3">
              <Icon icon={Server} size="md" tone="muted" />
              <div>
                <p className="text-sm font-medium">Backend API (FastAPI + Uvicorn)</p>
                <p className="text-xs text-muted-foreground">
                  {health
                    ? `${health.service} (${health.environment})`
                    : errorMessage
                      ? `Connection error: ${errorMessage}`
                      : "Querying /api/health..."}
                </p>
              </div>
            </div>
            <Badge variant={isBackendUp ? "secondary" : "destructive"}>
              {isBackendUp ? "ok" : "error"}
            </Badge>
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3.5">
            <div className="flex items-center gap-3">
              <Icon icon={Database} size="md" tone="muted" />
              <div>
                <p className="text-sm font-medium">PostgreSQL Pool (asyncpg)</p>
                <p className="text-xs text-muted-foreground">
                  {health?.detail
                    ? health.detail
                    : isDbConnected
                      ? "Connection pool active (SELECT 1 ok)"
                      : "Waiting for health response"}
                </p>
              </div>
            </div>
            <Badge variant={isDbConnected ? "default" : "outline"}>
              {health?.database ?? "unknown"}
            </Badge>
          </div>
        </CardContent>

        <CardFooter className="justify-between gap-4">
          <span className="text-xs text-muted-foreground">
            Proxied via <code className="font-mono">/api/health</code>
          </span>
          <RippleButton onClick={() => void refresh()} disabled={isLoading} size="sm">
            <Icon icon={RefreshCw} size="sm" spin={isLoading} />
            Refresh Status
            <RippleButtonRipples />
          </RippleButton>
        </CardFooter>
      </Card>
    </Fade>
  );
}
