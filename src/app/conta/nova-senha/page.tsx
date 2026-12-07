import { Suspense } from "react";
import { FormNovaSenha, PedirLinkSenha } from "@/components/conta/Conta";
import { Card } from "@/components/ui";
import { exigirSessao, veioDoLinkDeSenha } from "@/lib/conta";

export const metadata = { title: "Nova senha" };

export default function NovaSenha() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-h1 text-text">Nova senha</h1>
      <Suspense fallback={<Card padding="lg" className="mt-6 min-h-48 md:mt-8" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const sessao = await exigirSessao();
  if (await veioDoLinkDeSenha(sessao)) {
    return (
      <Card padding="lg" className="mt-6 md:mt-8">
        <FormNovaSenha />
      </Card>
    );
  }
  return (
    <Card padding="lg" className="mt-6 md:mt-8">
      <p className="mb-4 text-body text-text">
        Por segurança, a senha só pode ser trocada pelo link enviado ao seu e-mail. O link vale por 15 minutos
        depois de aberto.
      </p>
      <PedirLinkSenha email={sessao.user.email ?? ""} />
    </Card>
  );
}