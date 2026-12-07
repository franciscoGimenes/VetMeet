"use client";

import { useActionState, useId } from "react";
import { Alerta, BotaoEnviar, Field, Input, fieldProps } from "@/components/ui";
import { liberarAcesso, type EstadoAcesso } from "./actions";

export function FormAcesso({ destino }: { destino: string }) {
  const [estado, acao] = useActionState<EstadoAcesso, FormData>(liberarAcesso, {});
  const id = useId();
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Alerta>{estado.erro}</Alerta>}
      <input type="hidden" name="next" value={destino} />
      <Field id={`${id}-senha`} label="Senha de acesso">
        <Input
          {...fieldProps(`${id}-senha`, {})}
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
        />
      </Field>
      <BotaoEnviar block textoCarregando="Entrando…">
        Entrar
      </BotaoEnviar>
    </form>
  );
}
