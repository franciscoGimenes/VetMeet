// Senha de acesso da homologação (testadores entram sem conta na Vercel).
// Liga só com NEXT_PUBLIC_AMBIENTE=homologacao e HOMOLOG_SENHA definida na Vercel.
// O cookie guarda um HMAC da senha, nunca a senha: trocar a senha derruba todos
// os acessos. Web Crypto, para rodar igual no proxy e nas Server Actions.

import { HOMOLOGACAO } from "@/lib/site";

export const COOKIE_HOMOLOG = "vetmeet_homolog";
export const ROTA_ACESSO = "/acesso-homologacao";
export const DURACAO_ACESSO = 60 * 60 * 24 * 30; // 30 dias

export function senhaHomologacao() {
  return HOMOLOGACAO ? process.env.HOMOLOG_SENHA || undefined : undefined;
}

export async function tokenAcesso(senha: string) {
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(senha),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode("vetmeet-homologacao"));
  return Array.from(new Uint8Array(assinatura), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Comparação em tempo constante (mesmo tamanho: os dois são HMAC em hex).
export function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}
