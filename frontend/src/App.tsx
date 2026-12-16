import { useState } from "react";
import { HubInicio } from "@/pages/HubInicio";
import { ArvorePage, type MundoCatalogo } from "@/pages/ArvorePage";
import { IdiomaProvider } from "@/lib/i18n";

export default function App() {
  const [mundo, setMundo] = useState<MundoCatalogo | null>(null);
  return (
    <IdiomaProvider>
      <div className="h-dvh">
        {mundo == null ? (
          <HubInicio onEscolher={setMundo} />
        ) : (
          <ArvorePage mundo={mundo} onInicio={() => setMundo(null)} />
        )}
      </div>
    </IdiomaProvider>
  );
}
