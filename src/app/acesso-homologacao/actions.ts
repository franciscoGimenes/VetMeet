"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destinoSeguro } from "@/lib/auth";
import { COOKIE_HOMOLOG, DURACAO_ACESSO, iguais, senhaHomologacao, tokenAcesso } from "@/lib/homologacao";

export type EstadoAcesso = { erro?: string };

export async function liberarAcesso(_anterior: EstadoAcesso, form: FormData): Promise<EstadoAcesso> {
  const destino = destinoSeguro(String(form.get("next") ?? ""), "/");
  const senha = senhaHomologacao();
  if (!senha) redirect(destino);

  const digitada = String(form.get("senha") ?? "");
  const certo = await tokenAcesso(senha);
  if (!digitada || !iguais(await tokenAcesso(digitada), certo)) {
    // Freio contra tentativas em sequência.
    await new Promise((r) => setTimeout(r, 800));
    return { erro: "Senha incorreta." };
  }

  (await cookies()).set(COOKIE_HOMOLOG, certo, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_ACESSO,
  });
  redirect(destino);
}
