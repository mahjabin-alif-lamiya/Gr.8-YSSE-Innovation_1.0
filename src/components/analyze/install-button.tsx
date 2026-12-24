"use client";

import { Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

/** Shown only when the browser offers installation (Chrome on Android and desktop). */
export function InstallButton() {
  const { t } = useLanguage();
  const [offer, setOffer] = useState<InstallEvent>();

  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallEvent);
    };
    const done = () => setOffer(undefined);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (!offer) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4">
      <p className="min-w-0 flex-1 basis-64">
        {t("ফোনে বসালে এসএমএস থেকে Share চেপেই যাচাই করতে পারবেন।", "Install it and check a message straight from the Share menu.")}
      </p>
      <Button variant="outline" onClick={() => { void offer.prompt(); setOffer(undefined); }}>
        <Smartphone aria-hidden /> {t("ফোনে বসান", "Install")}
      </Button>
    </div>
  );
}
