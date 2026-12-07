"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getCatalogos } from "@/lib/catalogos";
import { excluirUsuario } from "@/lib/exclusao";
import { BUCKET_FOTOS, etapaDaConta, exigirSessao, getMeuPerfil, veioDoLinkDeSenha } from "@/lib/conta";
import { TAG_REDE } from "@/lib/posts";
import { CONTATO_EMAIL } from "@/lib/site";
import { lerFormularioPerfil, validarPerfil, type DadosPerfil, type ErrosPerfil } from "@/lib/perfil";
import { SENHA_MIN } from "@/lib/senha";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRIVACIDADE_VERSAO, TERMOS_VERSAO } from "@/lib/termos";
import { TAG_VETERINARIOS } from "@/lib/veterinarios";
import { urlCallback } from "@/lib/auth";

const FALHA = "Não foi possível salvar agora. Tente novamente em alguns minutos.";

export type EstadoAceite = { erros?: Partial<Record<"declaracao" | "termos", string>>; erro?: string };

export async function registrarAceite(_anterior: EstadoAceite, form: FormData): Promise<EstadoAceite> {
  const erros: EstadoAceite["erros"] = {};
  if (form.get("declaracao") !== "sim") erros.declaracao = "Confirme a declaração para continuar.";
  if (form.get("termos") !== "sim") erros.termos = "Aceite os Termos de Uso e a Política de Privacidade.";
  if (Object.keys(erros).length) return { erros };

  const sessao = await exigirSessao();
  const { supabase, user } = sessao;
  const { error } = await supabase.from("vet_consents").insert({
    user_id: user.id,
    termos_versao: TERMOS_VERSAO,
    privacidade_versao: PRIVACIDADE_VERSAO,
    declaracao_crmv: true,
  });
  if (error) {
    console.error("aceite:", error.message);
    return { erro: FALHA };
  }
  // Direto para a próxima etapa: voltar para /conta reaproveitaria, no
  // navegador, a renderização anterior (que mandava para cá).
  const etapa = await etapaDaConta(sessao);
  redirect(typeof etapa === "string" ? etapa : "/conta");
}

export type EstadoPerfil = { erros?: ErrosPerfil; erro?: string; valores?: DadosPerfil };

export async function salvarPerfil(_anterior: EstadoPerfil, form: FormData): Promise<EstadoPerfil> {
  const dados = lerFormularioPerfil(form);
  const validacao = validarPerfil(dados, await getCatalogos());
  if (!validacao.ok) return { erros: validacao.erros, valores: dados };

  const sessao = await exigirSessao();
  const novo = !(await getMeuPerfil(sessao));
  const { error } = await sessao.supabase.rpc("salvar_meu_perfil", { p: validacao.payload });
  if (error) {
    // CRMV único entre perfis reais
    if (error.code === "23505" && error.message.includes("crmv")) {
      return {
        erros: {
          crmv_numero: `Este CRMV já está em outro perfil do VetMeet. Confira o número e a UF${
            CONTATO_EMAIL ? `; se o CRMV é seu, escreva para ${CONTATO_EMAIL}` : ""
          }.`,
        },
        valores: dados,
      };
    }
    console.error("salvar perfil:", error.code, error.message);
    return { erro: FALHA, valores: dados };
  }

  updateTag(TAG_VETERINARIOS);
  updateTag(TAG_REDE);
  redirect(novo ? "/conta?publicado=1" : "/conta?salvo=1");
}

export async function alternarPausa() {
  const sessao = await exigirSessao();
  const perfil = await getMeuPerfil(sessao);
  if (!perfil || (perfil.status !== "ativo" && perfil.status !== "pausado")) redirect("/conta");
  const { error } = await sessao.supabase
    .from("veterinarians")
    .update({ status: perfil.status === "ativo" ? "pausado" : "ativo" })
    .eq("id", perfil.id);
  if (error) {
    console.error("pausar:", error.message);
    redirect("/conta?erro=pausa");
  }
  updateTag(TAG_VETERINARIOS);
  updateTag(TAG_REDE);
  redirect("/conta");
}

// A foto já foi enviada pelo navegador direto ao Storage (pasta do usuário,
// garantida pela policy); aqui só gravamos o endereço e apagamos as antigas.
export async function salvarFoto(caminho: string | null) {
  const { supabase, user } = await exigirSessao();
  if (caminho !== null && !new RegExp(`^${user.id}/[\\w-]+\\.(webp|jpg)$`).test(caminho)) {
    return { erro: "Arquivo inválido." };
  }
  const url = caminho ? supabase.storage.from(BUCKET_FOTOS).getPublicUrl(caminho).data.publicUrl : null;
  const { error } = await supabase.from("veterinarians").update({ foto_url: url }).eq("user_id", user.id);
  if (error) {
    console.error("foto:", error.message);
    return { erro: FALHA };
  }

  const { data: arquivos } = await supabase.storage.from(BUCKET_FOTOS).list(user.id);
  const antigos = (arquivos ?? []).map((a) => `${user.id}/${a.name}`).filter((c) => c !== caminho);
  if (antigos.length) await supabase.storage.from(BUCKET_FOTOS).remove(antigos);

  updateTag(TAG_VETERINARIOS);
  updateTag(TAG_REDE);
  return { ok: true };
}

export type EstadoLinkSenha = { enviado?: boolean; erro?: string };

// Troca de senha sempre pelo e-mail: manda o link para o endereço da própria
// conta (nunca um digitado) e volta para /conta/nova-senha.
export async function enviarLinkSenha(): Promise<EstadoLinkSenha> {
  const { supabase, user } = await exigirSessao();
  if (!user.email) return { erro: "Sua conta não tem e-mail cadastrado." };

  const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
    redirectTo: await urlCallback("/conta/nova-senha"),
  });
  if (error) {
    if (error.code === "over_email_send_rate_limit") {
      return { erro: "Pedimos muitos e-mails em pouco tempo. Tente de novo daqui a alguns minutos." };
    }
    console.error("link de senha:", error.code, error.message);
    return { erro: "Não foi possível enviar o link agora. Tente novamente em alguns minutos." };
  }
  return { enviado: true };
}

export type EstadoSenha = { erro?: string };

export async function definirSenha(_anterior: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const sessao = await exigirSessao();
  if (!(await veioDoLinkDeSenha(sessao))) {
    return { erro: "O link expirou. Peça um novo para trocar a senha." };
  }

  const senha = String(form.get("senha") ?? "");
  if (senha.length < SENHA_MIN) return { erro: `Use pelo menos ${SENHA_MIN} caracteres.` };
  if (senha !== form.get("confirmacao")) return { erro: "As duas senhas não são iguais." };
  const { error } = await sessao.supabase.auth.updateUser({ password: senha });
  if (error) {
    if (error.code === "same_password") return { erro: "A nova senha precisa ser diferente da atual." };
    if (error.code === "weak_password") return { erro: "Senha fraca ou já vazada. Escolha outra." };
    console.error("nova senha:", error.code, error.message);
    return { erro: FALHA };
  }
  redirect("/conta?senha=1");
}

export type EstadoExclusao = { erro?: string };

export async function excluirConta(_anterior: EstadoExclusao, form: FormData): Promise<EstadoExclusao> {
  if (String(form.get("confirmacao") ?? "").trim().toUpperCase() !== "EXCLUIR") {
    return { erro: "Digite EXCLUIR para confirmar." };
  }
  const { supabase, user } = await exigirSessao();
  const admin = createAdminClient();

  // Pré-cadastro com o mesmo e-mail, arquivos e a conta (com tudo em cascata).
  if (user.email) await admin.from("vet_waitlist").delete().eq("email", user.email.toLowerCase());
  const { error } = await excluirUsuario(admin, user.id);
  if (error) {
    console.error("excluir conta:", error.message);
    return { erro: "Não foi possível excluir agora. Tente novamente ou fale com a gente pelo e-mail de contato." };
  }

  // A sessão já não vale no servidor; só limpa os cookies.
  await supabase.auth.signOut({ scope: "local" });
  updateTag(TAG_VETERINARIOS);
  updateTag(TAG_REDE);
  redirect("/entrar?conta=excluida");
}

export async function sairDaConta() {
  const { supabase } = await exigirSessao();
  await supabase.auth.signOut();
  redirect("/entrar");
}
