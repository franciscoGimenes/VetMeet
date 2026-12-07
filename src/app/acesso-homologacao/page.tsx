import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@/components/ui";
import { destinoSeguro } from "@/lib/auth";
import { FormAcesso } from "./FormAcesso";

export const metadata: Metadata = { title: "Acesso ao ambiente de testes", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Tela de senha da homologação (o proxy manda para cá quem não tem o cookie).
export default function AcessoHomologacao({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <h1 className="text-h1 text-text">Ambiente de testes</h1>
      <p className="mt-2 text-body text-text-muted">Digite a senha que você recebeu da equipe do VetMeet.</p>
      <Card padding="lg" className="mt-6 md:mt-8">
        <Suspense fallback={<FormAcesso destino="/" />}>
          <ComDestino searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}

async function ComDestino({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  return <FormAcesso destino={destinoSeguro(typeof next === "string" ? next : null, "/")} />;
}
